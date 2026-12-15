import { Body, Controller, Delete, Get, HttpCode, Param, ParseEnumPipe, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { LOCALES, type Locale } from '@easyesg/i18n';
import { LOCALE_ENUM } from '@api/app/constants/locale.constants';
import { ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { AUDIT_TARGET, AuditAction } from '@api/app/decorators/audit-action.decorator';
import { NO_CONTENT_RESPONSE } from '@api/app/interceptors/global-response.interceptor';
import { AUDIT_ACTION } from '@api/modules/platform/audit/models/audit-action.model';
import {
  ChooseHelpSearchChipRequestDto,
  HelpSearchChipDto,
  HelpSearchConsoleResponseDto,
} from '@api/modules/platform/content/dto/help-search-console.dto';
import { HelpSearchConsoleService } from '@api/modules/platform/content/services/help-search-console.service';
import { RequiresAdminPermission } from '../decorators/requires-admin-permission.decorator';
import { RequiresAdminRole } from '../decorators/requires-admin-role.decorator';
import { ADMIN_ROLE } from '../models/admin-session.model';
import { ADMIN_PERMISSION } from '../models/console-role.model';

const PROBLEM = { 'application/problem+json': {} };
const CHIP_ID = 'chipId';
const CHIP_PARAM = { name: CHIP_ID, format: 'uuid', description: 'The chip.' } as const;
const SIGNED_OUT = {
  status: 401,
  description: 'No usable operator session (problem type authentication-required).',
  content: PROBLEM,
} as const;
const NOT_PERMITTED = {
  status: 403,
  description:
    'The operator is not a Platform Administrator, or their roles do not hold the permission (problem type ' +
    'insufficient-role).',
  content: PROBLEM,
} as const;

/**
 * `/api/v1/admin/help-searches` — A-23, what readers of the help centre search for (task 232; `architecture.md`
 * §12.5.6's task-232 row (4)). The realm's: the frequent and the unanswered searches of one language over the last thirty
 * days, read under `content.edit`, and S-32's *Others searched for* chosen and removed under `content.publish` — **live at
 * once**, with no draft or review, each one row in the system audit log naming the chip.
 */
@ApiTags('platform')
@Controller('admin/help-searches')
@RequiresAdminRole(ADMIN_ROLE.PLATFORM_ADMINISTRATOR)
export class AdminHelpSearchesController {
  constructor(private readonly searches: HelpSearchConsoleService) {}

  @Get()
  @RequiresAdminPermission(ADMIN_PERMISSION.CONTENT_EDIT)
  @ApiOperation({
    summary: 'What readers of the help centre searched for',
    description:
      'The last 30 days in Chișinău, for one help language: the searches made most often, those that kept no article ' +
      'together with what readers sent as not answered, each grouped by its words, and the searches chosen for *Others ' +
      'searched for*. No reader is named: nothing recorded names one.',
  })
  @ApiQuery({ name: 'locale', enum: LOCALES, required: true, description: 'The help language to read.' })
  @ApiObjectResponse(HelpSearchConsoleResponseDto, { status: 200, description: 'A-23’s read.' })
  @ApiResponse({ status: 400, description: 'No language, or one the platform does not publish in, was asked for.' })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  async read(@Query('locale', new ParseEnumPipe(LOCALE_ENUM)) locale: Locale): Promise<HelpSearchConsoleResponseDto> {
    return new HelpSearchConsoleResponseDto(await this.searches.list({ locale }));
  }

  @Post('chips')
  @RequiresAdminPermission(ADMIN_PERMISSION.CONTENT_PUBLISH)
  @HttpCode(201)
  @AuditAction({ action: AUDIT_ACTION.ADMIN_HELP_SEARCH_CHIP_CHOSEN, target: { from: AUDIT_TARGET.RESULT } })
  @ApiOperation({
    summary: 'Show a search as one of *Others searched for*',
    description:
      'A search readers made in that language in the last 30 days, shown to signed-in readers of the help centre beneath ' +
      'its search as the operator writes it — at once, with no review. At most five a language. Recorded in the system ' +
      'audit log.',
  })
  @ApiObjectResponse(HelpSearchChipDto, { status: 201, description: 'The chip, now shown.' })
  @ApiResponse({
    status: 400,
    description: 'The words or the label are blank or longer than 200 characters, or the language is not one published in (problem type validation-failed).',
    content: PROBLEM,
  })
  @ApiResponse({
    status: 409,
    description:
      'Nobody searched those words in that language in the last 30 days, the language shows five already, or a chip ' +
      'shows those words already (problem type conflict).',
    content: PROBLEM,
  })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  async choose(@Body() body: ChooseHelpSearchChipRequestDto): Promise<HelpSearchChipDto> {
    return new HelpSearchChipDto(await this.searches.choose(body));
  }

  @Delete(`chips/:${CHIP_ID}`)
  @RequiresAdminPermission(ADMIN_PERMISSION.CONTENT_PUBLISH)
  @HttpCode(204)
  @AuditAction({ action: AUDIT_ACTION.ADMIN_HELP_SEARCH_CHIP_REMOVED, target: { from: AUDIT_TARGET.PARAM, name: CHIP_ID } })
  @ApiOperation({
    summary: 'Stop showing a search as one of *Others searched for*',
    description: 'Readers stop seeing it at once. Recorded in the system audit log.',
  })
  @ApiParam(CHIP_PARAM)
  @ApiResponse({ status: 204, description: 'Removed.' })
  @ApiResponse({ status: 404, description: 'No chip has that id — removed already (problem type not-found).', content: PROBLEM })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  async remove(@Param(CHIP_ID, ParseUUIDPipe) chipId: string): Promise<typeof NO_CONTENT_RESPONSE> {
    await this.searches.remove({ chipId });
    return NO_CONTENT_RESPONSE;
  }
}
