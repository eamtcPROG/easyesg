import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiListResponse, ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { RequiresRole } from '@api/modules/identity/membership/decorators/requires-role.decorator';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { AskForReportRequestDto } from '../dto/ask-for-report.request.dto';
import { ReportRequestResponseDto } from '../dto/report-request.response.dto';
import { ReportTermsRequestDto } from '../dto/report-terms.request.dto';
import { ReportRequestService } from '../services/report-request.service';

const PROBLEM = { 'application/problem+json': {} };
const REQUEST_ID = 'requestId';

const NOT_A_MONITOR = {
  status: 403,
  description: 'The organization is not a monitoring organization (problem type insufficient-role).',
  content: PROBLEM,
} as const;
const NO_SUCH_REQUEST = {
  status: 404,
  description:
    'No open request of the organization’s has that id, or the officer is not assigned its company (problem type not-found).',
  content: PROBLEM,
} as const;
const BAD_DUE_DATE = {
  status: 400,
  description: 'A due date that is not a real day, or before today in Chișinău (problem type validation-failed).',
  content: PROBLEM,
} as const;

/**
 * `/api/v1/monitor/requests` — the monitor's report requests (task 247.1; FR-221; UC-225, UC-226; `architecture.md`
 * §12.5.6's task-247 row). **The Administrator acts on every client's, an officer on their assigned clients' alone**
 * (row (d)), the limit read inside the use case; S-46 reads them.
 */
@ApiTags('core')
@Controller('monitor/requests')
@RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR, MEMBERSHIP_ROLE.EDITOR, MEMBERSHIP_ROLE.VIEWER)
export class MonitorRequestsController {
  constructor(private readonly requests: ReportRequestService) {}

  @Get()
  @ApiOperation({
    summary: 'The organization’s open report requests',
    description:
      'Each request not withdrawn, of a company whose access is active today, soonest due first — an officer reads ' +
      'those of their assigned companies. Whether the company has named a report in answer, and when; nothing of the report.',
  })
  @ApiListResponse(ReportRequestResponseDto, { status: 200, description: 'The open requests.' })
  @ApiResponse(NOT_A_MONITOR)
  async list(): Promise<ReportRequestResponseDto[]> {
    return (await this.requests.list()).map((request) => new ReportRequestResponseDto(request));
  }

  @Post()
  @ApiOperation({
    summary: 'Ask companies for their report',
    description:
      'One request per company named, each for the year, the scope and the due date given, all recorded or none. A ' +
      'company is asked only while its access is active.',
  })
  @ApiListResponse(ReportRequestResponseDto, { status: 201, description: 'The requests recorded, soonest due first.' })
  @ApiResponse(BAD_DUE_DATE)
  @ApiResponse(NOT_A_MONITOR)
  @ApiResponse({
    status: 404,
    description: 'A company the organization follows under no such relationship, or one the officer is not assigned (problem type not-found).',
    content: PROBLEM,
  })
  @ApiResponse({
    status: 409,
    description: 'A company’s access is not active, or it already has an open request for that year (problem type conflict).',
    content: PROBLEM,
  })
  async ask(@Body() body: AskForReportRequestDto): Promise<ReportRequestResponseDto[]> {
    const asked = await this.requests.ask({ relationshipIds: body.relationshipIds, terms: body });
    return asked.map((request) => new ReportRequestResponseDto(request));
  }

  @Post(`:${REQUEST_ID}/change`)
  @HttpCode(200)
  @ApiOperation({
    summary: 'Change what a request asks',
    description:
      'Replaces the year, the scope and the due date. A report named in answer that no longer answers — another year, or ' +
      'a narrower scope — stops being named; a new due date alone never does.',
  })
  @ApiParam({ name: REQUEST_ID, format: 'uuid' })
  @ApiObjectResponse(ReportRequestResponseDto, { status: 200, description: 'The request as now set.' })
  @ApiResponse(BAD_DUE_DATE)
  @ApiResponse(NOT_A_MONITOR)
  @ApiResponse(NO_SUCH_REQUEST)
  @ApiResponse({
    status: 409,
    description: 'The company already has an open request for the new year (problem type conflict).',
    content: PROBLEM,
  })
  async change(
    @Param(REQUEST_ID, ParseUUIDPipe) requestId: string,
    @Body() body: ReportTermsRequestDto,
  ): Promise<ReportRequestResponseDto> {
    return new ReportRequestResponseDto(await this.requests.change({ requestId, terms: body }));
  }

  @Post(`:${REQUEST_ID}/withdraw`)
  @HttpCode(200)
  @ApiOperation({
    summary: 'Withdraw a request',
    description: 'The request closes, and a report named in answer stops being named. The company may be asked again.',
  })
  @ApiParam({ name: REQUEST_ID, format: 'uuid' })
  @ApiObjectResponse(ReportRequestResponseDto, { status: 200, description: 'Withdrawn.' })
  @ApiResponse(NOT_A_MONITOR)
  @ApiResponse(NO_SUCH_REQUEST)
  async withdraw(@Param(REQUEST_ID, ParseUUIDPipe) requestId: string): Promise<ReportRequestResponseDto> {
    return new ReportRequestResponseDto(await this.requests.withdraw({ requestId }));
  }
}
