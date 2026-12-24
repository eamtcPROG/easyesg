import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, Req, UseInterceptors } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { DEFAULT_ON_PAGE } from '@api/app/constants/pagination.constants';
import { ApiListResponse, ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { RequestListDto } from '@api/app/dto/request-list.dto';
import { ResultListDto } from '@api/app/dto/result-list.dto';
import { ListQueryInterceptor } from '@api/app/interceptors/list-query.interceptor';
import { RequiresRole } from '@api/modules/identity/membership/decorators/requires-role.decorator';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { DeclineMonitoringRequestRequestDto } from '../dto/decline-monitoring-request.request.dto';
import { ReportRequestNamingDto } from '../dto/client-report-request.response.dto';
import { GrantMonitoringAccessRequestDto } from '../dto/grant-monitoring-access.request.dto';
import { MonitoringAccessEntryDto, MonitoringAccessResponseDto } from '../dto/monitoring-access.response.dto';
import { NameReportRequestDto } from '../dto/name-report.request.dto';
import { ReportOpeningDto } from '../dto/report-opening.response.dto';
import { MonitoringAccessService } from '../services/monitoring-access.service';

const PROBLEM = { 'application/problem+json': {} };
const RELATIONSHIP_ID = 'relationshipId';
const REQUEST_ID = 'requestId';
const NAMED_REPORT = `requests/:${REQUEST_ID}/named-report`;
const MONITOR_ORGANIZATION_ID = 'monitorOrganizationId';

const NOT_FOUND = {
  status: 404,
  description: 'The organization is no side of such a monitoring relationship (problem type not-found).',
  content: PROBLEM,
} as const;
const WRONG_SIDE = {
  status: 403,
  description: 'The organization is the monitoring organization in this relationship, not its client (problem type insufficient-role).',
  content: PROBLEM,
} as const;

/**
 * `/api/v1/monitoring-access` — the client's side of a monitoring relationship (task 246.1; FR-218 … FR-220; UC-221 …
 * UC-224; `architecture.md` §12.5.6's task-246 row): **the client reads, grants, declines and revokes, and nothing else
 * does**, and reads who has opened its report. Since task 247.1 it names the report that answers a request, and
 * un-names it (FR-222; UC-227). The Organization Administrator's alone; S-16 reads them.
 */
@ApiTags('core')
@Controller('monitoring-access')
@RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
export class MonitoringAccessController {
  constructor(private readonly access: MonitoringAccessService) {}

  @Get()
  @ApiOperation({
    summary: 'List the monitoring organizations that asked to follow the reporting or may follow it',
    description:
      'Waiting requests, then granted access, then declined requests — newest first within each — with the monitoring ' +
      'organization’s name, who asked, and for granted access the people able to open the report.',
  })
  @ApiListResponse(MonitoringAccessEntryDto, { status: 200, description: 'The organization’s monitoring access.' })
  async list(): Promise<MonitoringAccessEntryDto[]> {
    return (await this.access.list()).map((entry) => new MonitoringAccessEntryDto(entry));
  }

  @Get('openings')
  // An instance, not the class: see `AccessController` for what the class does to the application's boot.
  @UseInterceptors(new ListQueryInterceptor())
  @ApiOperation({
    summary: 'Who opened the organization’s report',
    description:
      'Each opening of the organization’s report by an officer of a monitoring organization, newest first: which ' +
      'officer, of which organization, which report and when. Openings by an organization no longer following stay. ' +
      'With `monitorOrganizationId`, that organization’s alone — one that never followed answers an empty page.',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, description: '1-based.' })
  @ApiQuery({
    name: 'onpage',
    required: false,
    type: Number,
    description: `Openings per page, ${DEFAULT_ON_PAGE} unless given. \`-1\` (every opening) is refused.`,
  })
  @ApiQuery({ name: MONITOR_ORGANIZATION_ID, required: false, format: 'uuid', description: 'One monitoring organization’s openings.' })
  @ApiListResponse(ReportOpeningDto, { status: 200, description: 'One page of openings.' })
  @ApiResponse({ status: 400, description: 'Not a well-formed id (problem type bad-request).', content: PROBLEM })
  async openings(
    @Req() request: Request,
    @Query(MONITOR_ORGANIZATION_ID, new ParseUUIDPipe({ optional: true })) monitorOrganizationId: string | undefined,
  ): Promise<ResultListDto<ReportOpeningDto>> {
    const list = request.requestList ?? new RequestListDto();
    const take = list.take ?? DEFAULT_ON_PAGE;
    const page = await this.access.openings({ skip: list.skip, take, monitorOrganizationId: monitorOrganizationId ?? null });
    return new ResultListDto({
      objects: page.openings.map((opening) => new ReportOpeningDto(opening)),
      total: page.total,
      totalpages: Math.max(1, Math.ceil(page.total / take)),
    });
  }

  @Post(`:${RELATIONSHIP_ID}/grant`)
  @HttpCode(200)
  @ApiOperation({
    summary: 'Grant a monitoring organization’s request',
    description:
      'Lets the organization follow the report the company names, read-only, until the last day given, included, or ' +
      'with no end. No report is readable until one is named.',
  })
  @ApiParam({ name: RELATIONSHIP_ID, format: 'uuid' })
  @ApiObjectResponse(MonitoringAccessResponseDto, { status: 200, description: 'Granted.' })
  @ApiResponse({
    status: 400,
    description: 'A last day that is not a real day, or before today in its zone (problem type validation-failed).',
    content: PROBLEM,
  })
  @ApiResponse(WRONG_SIDE)
  @ApiResponse(NOT_FOUND)
  @ApiResponse({ status: 409, description: 'The request is no longer pending (problem type conflict).', content: PROBLEM })
  async grant(
    @Param(RELATIONSHIP_ID, ParseUUIDPipe) relationshipId: string,
    @Body() body: GrantMonitoringAccessRequestDto,
  ): Promise<MonitoringAccessResponseDto> {
    return new MonitoringAccessResponseDto(await this.access.grant({ relationshipId, expiresOn: body.expiresOn }));
  }

  @Post(`:${RELATIONSHIP_ID}/decline`)
  @HttpCode(200)
  @ApiOperation({
    summary: 'Decline a monitoring organization’s request',
    description: 'Recorded with its reason, if one is given; the organization may ask again later.',
  })
  @ApiParam({ name: RELATIONSHIP_ID, format: 'uuid' })
  @ApiObjectResponse(MonitoringAccessResponseDto, { status: 200, description: 'Declined.' })
  @ApiResponse(WRONG_SIDE)
  @ApiResponse(NOT_FOUND)
  @ApiResponse({ status: 409, description: 'The request is no longer pending (problem type conflict).', content: PROBLEM })
  async decline(
    @Param(RELATIONSHIP_ID, ParseUUIDPipe) relationshipId: string,
    @Body() body: DeclineMonitoringRequestRequestDto,
  ): Promise<MonitoringAccessResponseDto> {
    return new MonitoringAccessResponseDto(await this.access.decline({ relationshipId, reason: body.reason ?? null }));
  }

  @Post(`:${RELATIONSHIP_ID}/revoke`)
  @HttpCode(200)
  @ApiOperation({
    summary: 'Revoke a monitoring organization’s access',
    description: 'The organization is refused from its next request.',
  })
  @ApiParam({ name: RELATIONSHIP_ID, format: 'uuid' })
  @ApiObjectResponse(MonitoringAccessResponseDto, { status: 200, description: 'Revoked.' })
  @ApiResponse(WRONG_SIDE)
  @ApiResponse(NOT_FOUND)
  @ApiResponse({ status: 409, description: 'The access is not active (problem type conflict).', content: PROBLEM })
  async revoke(@Param(RELATIONSHIP_ID, ParseUUIDPipe) relationshipId: string): Promise<MonitoringAccessResponseDto> {
    return new MonitoringAccessResponseDto(await this.access.revoke({ relationshipId }));
  }

  @Put(NAMED_REPORT)
  @ApiOperation({
    summary: 'Name the report that answers a request',
    description:
      'One of the company’s reports, of the year asked and the scope asked or wider, replacing any named before. The ' +
      'organization that asked may follow it as it is filled in, while its access lasts.',
  })
  @ApiParam({ name: REQUEST_ID, format: 'uuid' })
  @ApiObjectResponse(ReportRequestNamingDto, { status: 200, description: 'Named.' })
  @ApiResponse({
    status: 404,
    description: 'No open request to the company has that id, or it holds no such report (problem type not-found).',
    content: PROBLEM,
  })
  @ApiResponse({
    status: 409,
    description: 'The report is of another year, or narrower than the scope asked (problem type conflict).',
    content: PROBLEM,
  })
  async name(
    @Param(REQUEST_ID, ParseUUIDPipe) requestId: string,
    @Body() body: NameReportRequestDto,
  ): Promise<ReportRequestNamingDto> {
    return new ReportRequestNamingDto(await this.access.name({ requestId, reportId: body.reportId }));
  }

  @Delete(NAMED_REPORT)
  @HttpCode(200)
  @ApiOperation({
    summary: 'Stop sharing the report named in answer',
    description: 'The request stays open, awaiting an answer; the organization that asked no longer follows the report.',
  })
  @ApiParam({ name: REQUEST_ID, format: 'uuid' })
  @ApiObjectResponse(ReportRequestNamingDto, { status: 200, description: 'No report is named.' })
  @ApiResponse({ status: 404, description: 'No open request to the company has that id (problem type not-found).', content: PROBLEM })
  async unname(@Param(REQUEST_ID, ParseUUIDPipe) requestId: string): Promise<ReportRequestNamingDto> {
    return new ReportRequestNamingDto(await this.access.unname({ requestId }));
  }
}
