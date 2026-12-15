import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, Req, UseInterceptors } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { ApiListResponse } from '@api/app/decorators/api-envelope.decorator';
import { AUDIT_TARGET, AuditAction } from '@api/app/decorators/audit-action.decorator';
import { DEFAULT_ON_PAGE, MAX_ON_PAGE_ADMIN } from '@api/app/constants/pagination.constants';
import { RequestListDto } from '@api/app/dto/request-list.dto';
import { ResultListDto } from '@api/app/dto/result-list.dto';
import { ListQueryInterceptor } from '@api/app/interceptors/list-query.interceptor';
import { NO_CONTENT_RESPONSE } from '@api/app/interceptors/global-response.interceptor';
import { AUDIT_ACTION } from '@api/modules/platform/audit/models/audit-action.model';
import {
  ConsoleSupportRequestDto,
  MarkSupportRequestDto,
} from '@api/modules/platform/support/dto/support-request-console.dto';
import {
  SUPPORT_REQUEST_STATUS,
  isSupportRequestStatus,
} from '@api/modules/platform/support/models/support-request-status.model';
import { SupportRequestConsoleService } from '@api/modules/platform/support/services/support-request-console.service';
import { RequiresAdminPermission } from '../decorators/requires-admin-permission.decorator';
import { RequiresAdminRole } from '../decorators/requires-admin-role.decorator';
import { ADMIN_ROLE } from '../models/admin-session.model';
import { ADMIN_PERMISSION } from '../models/console-role.model';

const PROBLEM = { 'application/problem+json': {} };
const REQUEST_ID = 'requestId';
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
 * `/api/v1/admin/support-requests` — A-22, the requests readers sent to support and where each stands (task 239; FR-212;
 * `architecture.md` §12.5.6's task-239 row (1), (5)). The realm's, under `support_requests.manage`, the support role's:
 * the requests newest first, filtered by status, and a request marked open, answered or closed — **reaching the sender's
 * S-34 at once**, and the first answer S-34's median is measured to — each mark one row in the system audit log naming
 * the request. Read and written as `esg_app`: the table names no organization and has no row security, so no
 * cross-tenant read is made.
 *
 * **A status this route does not understand is dropped rather than refused**, as the audit log's filters are, so a
 * stale address shows every request rather than an error.
 */
@ApiTags('platform')
@Controller('admin/support-requests')
@RequiresAdminRole(ADMIN_ROLE.PLATFORM_ADMINISTRATOR)
export class AdminSupportRequestsController {
  constructor(private readonly requests: SupportRequestConsoleService) {}

  @Get()
  @RequiresAdminPermission(ADMIN_PERMISSION.SUPPORT_REQUESTS_MANAGE)
  @UseInterceptors(new ListQueryInterceptor(false, MAX_ON_PAGE_ADMIN))
  @ApiOperation({
    summary: 'The requests readers sent to support',
    description:
      'Every request kept — 24 months — newest sent first: its reference, the first line of its question, its topic, ' +
      'who sent it and for which organization, when, and where it stands. The question itself is in support’s mailbox.',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: Object.values(SUPPORT_REQUEST_STATUS),
    description: 'Only requests with this status.',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, description: '1-based.' })
  @ApiQuery({
    name: 'onpage',
    required: false,
    type: Number,
    description: `Requests per page, ${DEFAULT_ON_PAGE} unless given, at most ${MAX_ON_PAGE_ADMIN}. \`-1\` is refused.`,
  })
  @ApiListResponse(ConsoleSupportRequestDto, {
    status: 200,
    description:
      'One page. `total` counts the requests the filter admitted and is what pages are counted from; `unfiltered` ' +
      'counts every request kept.',
  })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  async list(@Req() request: Request, @Query('status') status?: unknown): Promise<ResultListDto<ConsoleSupportRequestDto>> {
    const list = request.requestList ?? new RequestListDto();
    const take = list.take ?? DEFAULT_ON_PAGE;
    const page = await this.requests.list({
      status: isSupportRequestStatus(status) ? status : null,
      skip: list.skip,
      take,
    });
    return new ResultListDto({
      objects: page.requests.map((row) => new ConsoleSupportRequestDto(row)),
      total: page.matched,
      totalpages: Math.max(1, Math.ceil(page.matched / take)),
      unfiltered: page.total,
    });
  }

  @Post(`:${REQUEST_ID}/status`)
  @RequiresAdminPermission(ADMIN_PERMISSION.SUPPORT_REQUESTS_MANAGE)
  @HttpCode(204)
  @AuditAction({ action: AUDIT_ACTION.ADMIN_SUPPORT_REQUEST_MARKED, target: { from: AUDIT_TARGET.PARAM, name: REQUEST_ID } })
  @ApiOperation({
    summary: 'Mark a request to support open, answered or closed',
    description:
      'Any status but the one it has. The sender sees it on their next visit to *Write to support*; the first time a ' +
      'request is marked answered is kept, and is what the median reply time is measured to. Recorded in the system ' +
      'audit log.',
  })
  @ApiParam({ name: REQUEST_ID, format: 'uuid', description: 'The request.' })
  @ApiResponse({ status: 204, description: 'Marked.' })
  @ApiResponse({
    status: 400,
    description: 'The status is not one of open, answered and closed (problem type validation-failed).',
    content: PROBLEM,
  })
  @ApiResponse({ status: 404, description: 'No request kept has that id (problem type not-found).', content: PROBLEM })
  @ApiResponse({
    status: 409,
    description: 'The request already has that status; nothing changed (problem type conflict).',
    content: PROBLEM,
  })
  @ApiResponse(SIGNED_OUT)
  @ApiResponse(NOT_PERMITTED)
  async mark(
    @Param(REQUEST_ID, ParseUUIDPipe) requestId: string,
    @Body() body: MarkSupportRequestDto,
  ): Promise<typeof NO_CONTENT_RESPONSE> {
    await this.requests.mark({ id: requestId, status: body.status });
    return NO_CONTENT_RESPONSE;
  }
}
