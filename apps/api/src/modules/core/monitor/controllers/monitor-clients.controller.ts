import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiListResponse, ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { RequiresRole } from '@api/modules/identity/membership/decorators/requires-role.decorator';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { MonitorRelationshipResponseDto } from '../dto/monitor-relationship.response.dto';
import { MonitorRequestResponseDto } from '../dto/monitor-request.response.dto';
import { RequestMonitorAccessRequestDto } from '../dto/request-monitor-access.request.dto';
import { MonitorService } from '../services/monitor.service';

const PROBLEM = { 'application/problem+json': {} };
const RELATIONSHIP_ID = 'relationshipId';

const NOT_A_MONITOR = {
  status: 403,
  description:
    'The organization is not a monitoring organization, or the member is not its administrator (problem type ' +
    'insufficient-role).',
  content: PROBLEM,
} as const;

/**
 * `/api/v1/monitor/clients` — the monitoring organization's clients (task 245.1; FR-215 … FR-217; UC-218 … UC-220):
 * adding one, the roster S-44 reads, and ending a relationship. Adding and ending are the Administrator's; every member
 * reads the roster, an officer as their limit has it (§12.5.6's task-245 row (7), (12)).
 */
@ApiTags('core')
@Controller('monitor/clients')
export class MonitorClientsController {
  constructor(private readonly monitor: MonitorService) {}

  @Get()
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR, MEMBERSHIP_ROLE.EDITOR, MEMBERSHIP_ROLE.VIEWER)
  @ApiOperation({
    summary: 'The monitor’s clients',
    description:
      'Every relationship the monitor created, in any state, by client name. An officer limited to assigned clients ' +
      'reads only those; a request waiting for a company to register names no organization.',
  })
  @ApiListResponse(MonitorRelationshipResponseDto, { status: 200, description: 'The roster.' })
  @ApiResponse(NOT_A_MONITOR)
  async roster(): Promise<MonitorRelationshipResponseDto[]> {
    return (await this.monitor.roster()).map((relationship) => new MonitorRelationshipResponseDto(relationship));
  }

  @Post()
  @HttpCode(201)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Add a client',
    description:
      'Asks the company whose organization name and administrator’s address both match. Where none matches, the ' +
      'request waits for the company to register, and the address is invited to. The answer says which happened.',
  })
  @ApiObjectResponse(MonitorRequestResponseDto, { status: 201, description: 'Requested, or waiting and invited.' })
  @ApiResponse({ status: 400, description: 'The name or the address is malformed (problem type validation-failed).', content: PROBLEM })
  @ApiResponse(NOT_A_MONITOR)
  @ApiResponse({
    status: 409,
    description:
      'The monitor already has a waiting or granted relationship with that company, or a request to that address ' +
      'waits (problem type conflict).',
    content: PROBLEM,
  })
  @ApiResponse({
    status: 429,
    description:
      'The monitor asked that company too recently, or has sent the day’s invitations (problem type rate-limited).',
    content: PROBLEM,
  })
  @ApiResponse({
    status: 503,
    description: 'Requests cannot be judged right now (problem type monitor-requests-unavailable).',
    content: PROBLEM,
  })
  async request(@Body() body: RequestMonitorAccessRequestDto): Promise<MonitorRequestResponseDto> {
    return new MonitorRequestResponseDto(await this.monitor.request({ name: body.name, email: body.email }));
  }

  @Post(`:${RELATIONSHIP_ID}/end`)
  @HttpCode(200)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'End a relationship, or withdraw a request',
    description: 'The monitor stops following the company; no action by the company is needed.',
  })
  @ApiParam({ name: RELATIONSHIP_ID, format: 'uuid' })
  @ApiObjectResponse(MonitorRelationshipResponseDto, { status: 200, description: 'Ended.' })
  @ApiResponse(NOT_A_MONITOR)
  @ApiResponse({ status: 404, description: 'No relationship of the monitor’s by that id (problem type not-found).', content: PROBLEM })
  @ApiResponse({ status: 409, description: 'The relationship has already closed (problem type conflict).', content: PROBLEM })
  async end(@Param(RELATIONSHIP_ID, ParseUUIDPipe) relationshipId: string): Promise<MonitorRelationshipResponseDto> {
    return new MonitorRelationshipResponseDto(await this.monitor.end({ relationshipId }));
  }
}
