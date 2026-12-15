import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Req, UseInterceptors } from '@nestjs/common';
import type { Request } from 'express';
import { ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiListResponse, ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { DEFAULT_ON_PAGE, MAX_ON_PAGE } from '@api/app/constants/pagination.constants';
import { RequestListDto } from '@api/app/dto/request-list.dto';
import { ResultListDto } from '@api/app/dto/result-list.dto';
import { ListQueryInterceptor } from '@api/app/interceptors/list-query.interceptor';
import { NO_CONTENT_RESPONSE } from '@api/app/interceptors/global-response.interceptor';
import { RequiresRole } from '@api/modules/identity/membership/decorators/requires-role.decorator';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { OrganizationSupportAccessEntryResponseDto } from '../dto/organization-support-access-entry.response.dto';
import { OrganizationSupportAccessResponseDto } from '../dto/organization-support-access.response.dto';
import { OrganizationSupportAccessService } from '../services/organization-support-access.service';

const PROBLEM = { 'application/problem+json': {} };
const REQUEST_ID = 'requestId';

const NO_SUCH_REQUEST = {
  status: 404,
  description: 'The organization has no such request (problem type not-found).',
  content: PROBLEM,
} as const;

/**
 * `/api/v1/support-access` — support access, the organization's side (task 67.9; UC-85, UX-124; FR-78 amended
 * 14 Sep 2026): **consent is the organization's**.
 *
 * **Every member reads whether EasyESG holds access right now**, because the banner is everyone's; **only an
 * Organization Administrator answers a request or ends running access**. The routes carry no audit action: they
 * are tenant writes, and their record is the support access log's own row, which names the member who wrote it.
 */
@ApiTags('platform')
@Controller('support-access')
export class OrganizationSupportAccessController {
  constructor(private readonly supportAccess: OrganizationSupportAccessService) {}

  @Get()
  @RequiresRole(
    MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
    MEMBERSHIP_ROLE.EDITOR,
    MEMBERSHIP_ROLE.VIEWER,
  )
  @ApiOperation({
    summary: 'Whether EasyESG support is reading the organization, or asking to',
    description:
      'Access running now, which every member is shown, and — for an Organization Administrator — the requests ' +
      'waiting for an answer.',
  })
  @ApiObjectResponse(OrganizationSupportAccessResponseDto, { status: 200, description: 'The organization’s support access.' })
  async current(): Promise<OrganizationSupportAccessResponseDto> {
    return new OrganizationSupportAccessResponseDto(await this.supportAccess.current());
  }

  @Get('history')
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @UseInterceptors(new ListQueryInterceptor(false, MAX_ON_PAGE))
  @ApiOperation({
    summary: 'Every support-access request and grant, with every read made under it',
    description:
      'S-16’s Support access (task 238). Newest first: a Platform Administrator’s requests and the grants an ' +
      'Organization Administrator gave with a request to support, each with its state, how it ended, and every read ' +
      'support made under it — the operator, what was opened and when.',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, description: '1-based.' })
  @ApiQuery({ name: 'onpage', required: false, type: Number, description: `Rows per page, default ${DEFAULT_ON_PAGE}.` })
  @ApiListResponse(OrganizationSupportAccessEntryResponseDto, { status: 200, description: 'One page of the organization’s support access.' })
  async history(@Req() request: Request): Promise<ResultListDto<OrganizationSupportAccessEntryResponseDto>> {
    const list = request.requestList ?? new RequestListDto();
    const take = list.take ?? DEFAULT_ON_PAGE;
    const page = await this.supportAccess.list({ take, skip: list.skip });
    return new ResultListDto({
      objects: page.entries.map((entry) => new OrganizationSupportAccessEntryResponseDto(entry)),
      total: page.total,
      totalpages: Math.max(1, Math.ceil(page.total / take)),
    });
  }

  @Post(`:${REQUEST_ID}/grant`)
  @HttpCode(204)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Grant a support-access request',
    description:
      'Lets the Platform Administrator who asked read the organization’s reports, read-only, for 60 minutes. ' +
      'Every member sees it while it runs, and any Organization Administrator can end it.',
  })
  @ApiParam({ name: REQUEST_ID, format: 'uuid' })
  @ApiResponse({ status: 204, description: 'Granted.' })
  @ApiResponse(NO_SUCH_REQUEST)
  @ApiResponse({
    status: 409,
    description: 'The request is no longer waiting — answered already, or lapsed (problem type conflict).',
    content: PROBLEM,
  })
  async grant(@Param(REQUEST_ID, ParseUUIDPipe) requestId: string): Promise<typeof NO_CONTENT_RESPONSE> {
    await this.supportAccess.grant({ requestId });
    return NO_CONTENT_RESPONSE;
  }

  @Post(`:${REQUEST_ID}/decline`)
  @HttpCode(204)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Decline a support-access request',
    description: 'Nothing is read. The operator sees the request declined.',
  })
  @ApiParam({ name: REQUEST_ID, format: 'uuid' })
  @ApiResponse({ status: 204, description: 'Declined.' })
  @ApiResponse(NO_SUCH_REQUEST)
  @ApiResponse({
    status: 409,
    description: 'The request is no longer waiting — answered already, or lapsed (problem type conflict).',
    content: PROBLEM,
  })
  async decline(@Param(REQUEST_ID, ParseUUIDPipe) requestId: string): Promise<typeof NO_CONTENT_RESPONSE> {
    await this.supportAccess.decline({ requestId });
    return NO_CONTENT_RESPONSE;
  }

  @Post(`:${REQUEST_ID}/end`)
  @HttpCode(204)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'End running support access',
    description:
      'The grant stops at once, before its 60 minutes — or its 24 hours, for one given with a request to support — and ' +
      'support can read nothing more under it.',
  })
  @ApiParam({ name: REQUEST_ID, format: 'uuid' })
  @ApiResponse({ status: 204, description: 'Ended.' })
  @ApiResponse(NO_SUCH_REQUEST)
  @ApiResponse({
    status: 409,
    description: 'The access is not running — never granted, ended already, or expired (problem type conflict).',
    content: PROBLEM,
  })
  async end(@Param(REQUEST_ID, ParseUUIDPipe) requestId: string): Promise<typeof NO_CONTENT_RESPONSE> {
    await this.supportAccess.end({ requestId });
    return NO_CONTENT_RESPONSE;
  }
}
