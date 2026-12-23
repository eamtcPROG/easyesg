import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { AUDIT_TARGET, AuditAction } from '@api/app/decorators/audit-action.decorator';
import { AUDIT_ACTION } from '@api/modules/platform/audit/models/audit-action.model';
import {
  DiscardRuleDraftQueryDto,
  DiscardedRuleDraftResponseDto,
  RevertRulesRequestDto,
  RuleDraftResponseDto,
  RuleRevisionRequestDto,
  RuleVersionResponseDto,
  RulesConsoleResponseDto,
} from '@api/modules/platform/configuration/dto/rules-console.dto';
import { RulesVocabularyResponseDto } from '@api/modules/platform/configuration/dto/rules-vocabulary.dto';
import { RulesFamilyUnknownError } from '@api/modules/platform/configuration/errors/rules-console.errors';
import { RULE_FAMILY, isRuleFamily, type RuleFamily } from '@api/modules/platform/configuration/models/rules-console.model';
import { RulesConsoleService } from '@api/modules/platform/configuration/services/rules-console.service';
import { RulesVocabularyService } from '@api/modules/platform/configuration/services/rules-vocabulary.service';
import { RequiresAdminPermission } from '../decorators/requires-admin-permission.decorator';
import { RequiresAdminRole } from '../decorators/requires-admin-role.decorator';
import { ADMIN_ROLE } from '../models/admin-session.model';
import { ADMIN_PERMISSION } from '../models/console-role.model';

const PROBLEM = { 'application/problem+json': {} };
const BY_RESULT = { from: AUDIT_TARGET.RESULT } as const;
const FAMILY_PARAM = { name: 'family', enum: Object.values(RULE_FAMILY) } as const;
const SCOPE_PARAM = { name: 'scope', example: 'md' } as const;
const SIGNED_OUT = { status: 401, description: 'No usable operator session (problem type authentication-required).', content: PROBLEM } as const;
const NOT_PERMITTED = {
  status: 403,
  description: 'The operator is not a Platform Administrator, or their roles do not hold the permission (problem type insufficient-role).',
  content: PROBLEM,
} as const;
const NO_FAMILY = { status: 404, description: 'No such rule family (problem type not-found).', content: PROBLEM } as const;

/**
 * The set's family, judged here rather than by `ParseEnumPipe`: beside an `@ApiParam` the pipe reorders the served
 * document's path parameters against the emitted contract, which `docs.e2e-spec.ts` refuses.
 */
const familyOf = (family: string): RuleFamily => {
  if (!isRuleFamily(family)) throw new RulesFamilyUnknownError();
  return family;
};

/** The body as the revision its author wrote — the two dates and the draft's moment absent on the wire where they are none. */
const revisionOf = (body: RuleRevisionRequestDto) => ({
  payload: body.payload,
  validFrom: body.validFrom ?? null,
  validTo: body.validTo ?? null,
  read: { revisions: body.read.revisions, draftedAt: body.read.draftedAt ?? null },
});

/**
 * `/api/v1/admin/rules` — A-05's factor sets, applicability thresholds and validation rule set (tasks 67.8, 295;
 * UC-80 … UC-82; FR-71 … FR-74; §12.5.6's rows of both). **The route is the realm's; the behaviour is
 * `platform/configuration`'s**, A-17's arrangement. All of it under `rules.manage` (task 67.13). Each set is prepared in
 * one draft and published from it, and a published revision may be gone back from; a publication and a revert set off
 * what the store announces — a replaced factor set's notice (37.3), a threshold change's (67.8) — and restate no
 * computed figure (FR-35, FR-71).
 */
@ApiTags('platform')
@Controller('admin/rules')
@RequiresAdminRole(ADMIN_ROLE.PLATFORM_ADMINISTRATOR)
export class AdminRulesController {
  constructor(
    private readonly rules: RulesConsoleService,
    private readonly rulesVocabulary: RulesVocabularyService,
  ) {}

  @Get()
  @RequiresAdminPermission(ADMIN_PERMISSION.RULES_MANAGE)
  @ApiOperation({
    summary: 'The factor sets, thresholds and validation rules in force, each with its draft',
    description: 'Tasks 67.8, 295. One set per family and scope: its revisions in force with their windows, and its open draft.',
  })
  @ApiObjectResponse(RulesConsoleResponseDto, { status: 200, description: 'A-05’s read.' })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  async sets(): Promise<RulesConsoleResponseDto> {
    return new RulesConsoleResponseDto(await this.rules.sets());
  }

  @Get('vocabulary')
  @RequiresAdminPermission(ADMIN_PERMISSION.RULES_MANAGE)
  @ApiOperation({
    summary: 'What a rule may name, in the operator’s language',
    description:
      'Task 295. The questions of every registered version of the standard, their choices, the sections of activity, the ' +
      'energy sources and units, and the messages a check may give — what the release can word, and nothing else.',
  })
  @ApiObjectResponse(RulesVocabularyResponseDto, { status: 200, description: 'The names A-05’s tables read.' })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  vocabulary(): RulesVocabularyResponseDto {
    return new RulesVocabularyResponseDto(this.rulesVocabulary.read());
  }

  @Put(':family/:scope/draft')
  @RequiresAdminPermission(ADMIN_PERMISSION.RULES_MANAGE)
  @AuditAction({ action: AUDIT_ACTION.ADMIN_RULES_DRAFT_SAVED, target: BY_RESULT })
  @ApiOperation({
    summary: 'Save a set’s draft',
    description:
      'Task 295 (FR-71 … FR-73). Creates the set’s one draft or edits it, against what was read. A draft applies to no ' +
      'report until it is published, and may be saved before it could be.',
  })
  @ApiParam(FAMILY_PARAM)
  @ApiParam(SCOPE_PARAM)
  @ApiObjectResponse(RuleDraftResponseDto, { status: 200, description: 'The draft as saved.' })
  @ApiResponse({ status: 400, description: 'A window the family cannot have (problem type validation-failed).', content: PROBLEM })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  @ApiResponse(NO_FAMILY)
  @ApiResponse({ status: 409, description: 'A colleague changed the set or its draft since it was read (problem type conflict).', content: PROBLEM })
  async saveDraft(
    @Param('family') family: string,
    @Param('scope') scope: string,
    @Body() body: RuleRevisionRequestDto,
  ): Promise<RuleDraftResponseDto> {
    return new RuleDraftResponseDto(await this.rules.saveDraft({ family: familyOf(family), scope, ...revisionOf(body) }));
  }

  @Delete(':family/:scope/draft')
  @RequiresAdminPermission(ADMIN_PERMISSION.RULES_MANAGE)
  @AuditAction({ action: AUDIT_ACTION.ADMIN_RULES_DRAFT_DISCARDED, target: BY_RESULT })
  @ApiOperation({ summary: 'Give up a set’s draft', description: 'Task 295. What is in force is untouched.' })
  @ApiParam(FAMILY_PARAM)
  @ApiParam(SCOPE_PARAM)
  @ApiObjectResponse(DiscardedRuleDraftResponseDto, { status: 200, description: 'The draft given up.' })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  @ApiResponse(NO_FAMILY)
  @ApiResponse({ status: 409, description: 'There is no such draft, or a colleague saved it since (problem type conflict).', content: PROBLEM })
  async discardDraft(
    @Param('family') family: string,
    @Param('scope') scope: string,
    @Query() query: DiscardRuleDraftQueryDto,
  ): Promise<DiscardedRuleDraftResponseDto> {
    return new DiscardedRuleDraftResponseDto(
      await this.rules.discardDraft({ family: familyOf(family), scope, draftedAt: query.draftedAt }),
    );
  }

  @Put(':family/:scope')
  @RequiresAdminPermission(ADMIN_PERMISSION.RULES_MANAGE)
  @AuditAction({ action: AUDIT_ACTION.ADMIN_RULES_PUBLISHED, target: BY_RESULT })
  @ApiOperation({
    summary: 'Publish a factor set, the thresholds or the validation rule set',
    description:
      'Tasks 67.8, 295 (UC-80 … UC-82; 182/50, 182/51). Put in force for its window as sent, the draft becoming the ' +
      'revision where there is one. A window that starts inside a published one with no end ends that one on the day; ' +
      'any other overlap is refused, as is a payload the family’s reader would refuse, and nothing is published.',
  })
  @ApiParam(FAMILY_PARAM)
  @ApiParam(SCOPE_PARAM)
  @ApiObjectResponse(RuleVersionResponseDto, { status: 200, description: 'Put in force.' })
  @ApiResponse({
    status: 400,
    description: 'A payload the family’s reader refuses, or a window it cannot have (problem type validation-failed).',
    content: PROBLEM,
  })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  @ApiResponse(NO_FAMILY)
  @ApiResponse({
    status: 409,
    description: 'A colleague changed it since it was read, or its window overlaps a published revision’s (problem type conflict).',
    content: PROBLEM,
  })
  async publish(
    @Param('family') family: string,
    @Param('scope') scope: string,
    @Body() body: RuleRevisionRequestDto,
  ): Promise<RuleVersionResponseDto> {
    return new RuleVersionResponseDto(await this.rules.publish({ family: familyOf(family), scope, ...revisionOf(body) }));
  }

  @Post(':family/:scope/reversion')
  @HttpCode(200)
  @RequiresAdminPermission(ADMIN_PERMISSION.RULES_MANAGE)
  @AuditAction({ action: AUDIT_ACTION.ADMIN_RULES_REVERTED, target: BY_RESULT })
  @ApiOperation({
    summary: 'Go back to the revision before the one in force',
    description:
      'Task 295 (NFR-85; UX-123). In the window the named revision is in force for; the later one is kept. The ' +
      'organizations a publication would tell are told.',
  })
  @ApiParam(FAMILY_PARAM)
  @ApiParam(SCOPE_PARAM)
  @ApiObjectResponse(RuleVersionResponseDto, { status: 200, description: 'The revision put back in force.' })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  @ApiResponse(NO_FAMILY)
  @ApiResponse({
    status: 409,
    description: 'The revision is no longer in force, or is the first of its window (problem type conflict).',
    content: PROBLEM,
  })
  async revert(
    @Param('family') family: string,
    @Param('scope') scope: string,
    @Body() body: RevertRulesRequestDto,
  ): Promise<RuleVersionResponseDto> {
    return new RuleVersionResponseDto(await this.rules.revert({ family: familyOf(family), scope, revision: body.revision }));
  }
}
