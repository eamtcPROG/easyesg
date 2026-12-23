import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { RevertRulesRequestDto, RuleRevisionRequestDto } from '@api/modules/platform/configuration/dto/rules-console.dto';
import { RuleReachResponseDto } from '@api/modules/platform/configuration/dto/rules-reach.dto';
import { familyOf, revisionOf } from '@api/modules/platform/configuration/dto/rules-request';
import { RULE_FAMILY } from '@api/modules/platform/configuration/models/rules-console.model';
import { RulesReachService } from '@api/modules/platform/configuration/services/rules-reach.service';
import { RequiresAdminPermission } from '../decorators/requires-admin-permission.decorator';
import { RequiresAdminRole } from '../decorators/requires-admin-role.decorator';
import { ADMIN_ROLE } from '../models/admin-session.model';
import { ADMIN_PERMISSION } from '../models/console-role.model';

const PROBLEM = { 'application/problem+json': {} };
const FAMILY_PARAM = { name: 'family', enum: Object.values(RULE_FAMILY) } as const;
const SCOPE_PARAM = { name: 'scope', example: 'md' } as const;
const SIGNED_OUT = { status: 401, description: 'No usable operator session (problem type authentication-required).', content: PROBLEM } as const;
const NOT_PERMITTED = {
  status: 403,
  description: 'The operator is not a Platform Administrator, or their roles do not hold the permission (problem type insufficient-role).',
  content: PROBLEM,
} as const;
const NO_FAMILY = { status: 404, description: 'No such rule family (problem type not-found).', content: PROBLEM } as const;
const FOUND_OR_COUNTING =
  'The organizations and open reports reached — or, for the thresholds, the count to ask after while the worker makes it.';

/**
 * How many a change on A-05 reaches, said before it is confirmed (task 296; UX-123; §12.5.6's task-296 row (6), (7)) —
 * its own controller at `AdminRulesController`'s prefix, because nothing here changes a set. **The two previews are
 * POSTs that put nothing in force**, a body being what they judge, so they declare no audit action and are named in
 * `ADMIN_REALM_POST_READS`. Each refuses what its act refuses, in the same words.
 */
@ApiTags('platform')
@Controller('admin/rules')
@RequiresAdminRole(ADMIN_ROLE.PLATFORM_ADMINISTRATOR)
export class AdminRulesReachController {
  constructor(private readonly reach: RulesReachService) {}

  @Get('reach/:id')
  @RequiresAdminPermission(ADMIN_PERMISSION.RULES_MANAGE)
  @ApiOperation({
    summary: 'A count of how many a threshold change reaches',
    description: 'Task 296. Its reach is null until the worker has counted it. A count is kept for a day.',
  })
  @ApiObjectResponse(RuleReachResponseDto, { status: 200, description: 'The count as it stands.' })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  @ApiResponse({ status: 404, description: 'There is no such count (problem type not-found).', content: PROBLEM })
  async read(@Param('id', ParseUUIDPipe) id: string): Promise<RuleReachResponseDto> {
    return new RuleReachResponseDto(await this.reach.read({ id }));
  }

  @Post(':family/:scope/preview')
  @HttpCode(200)
  @RequiresAdminPermission(ADMIN_PERMISSION.RULES_MANAGE)
  @ApiOperation({
    summary: 'How many publishing a set would reach',
    description:
      'Task 296 (UX-123). Judged as the publication would be and refused where it would be; nothing is put in force. A ' +
      'factor set reaches the reports last calculated with the revision it replaces, the thresholds the reports whose ' +
      'questions they change, the validation rules every open report.',
  })
  @ApiParam(FAMILY_PARAM)
  @ApiParam(SCOPE_PARAM)
  @ApiObjectResponse(RuleReachResponseDto, { status: 200, description: FOUND_OR_COUNTING })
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
  async ofPublication(
    @Param('family') family: string,
    @Param('scope') scope: string,
    @Body() body: RuleRevisionRequestDto,
  ): Promise<RuleReachResponseDto> {
    return new RuleReachResponseDto(await this.reach.ofPublication({ family: familyOf(family), scope, ...revisionOf(body) }));
  }

  @Post(':family/:scope/reversion/preview')
  @HttpCode(200)
  @RequiresAdminPermission(ADMIN_PERMISSION.RULES_MANAGE)
  @ApiOperation({
    summary: 'How many going back a revision would reach',
    description: 'Task 296 (UX-123, NFR-85). Judged as the revert would be; nothing is put back.',
  })
  @ApiParam(FAMILY_PARAM)
  @ApiParam(SCOPE_PARAM)
  @ApiObjectResponse(RuleReachResponseDto, { status: 200, description: FOUND_OR_COUNTING })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  @ApiResponse(NO_FAMILY)
  @ApiResponse({
    status: 409,
    description: 'The revision is no longer in force, or is the first of its window (problem type conflict).',
    content: PROBLEM,
  })
  async ofReversion(
    @Param('family') family: string,
    @Param('scope') scope: string,
    @Body() body: RevertRulesRequestDto,
  ): Promise<RuleReachResponseDto> {
    return new RuleReachResponseDto(await this.reach.ofReversion({ family: familyOf(family), scope, revision: body.revision }));
  }
}
