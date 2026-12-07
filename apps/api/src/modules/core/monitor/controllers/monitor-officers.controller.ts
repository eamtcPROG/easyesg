import { Body, Controller, Get, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiListResponse, ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { RequiresRole } from '@api/modules/identity/membership/decorators/requires-role.decorator';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { OfficerLimitRequestDto } from '../dto/officer-limit.request.dto';
import { OfficerLimitResponseDto } from '../dto/officer-limit.response.dto';
import { MonitorService } from '../services/monitor.service';

const PROBLEM = { 'application/problem+json': {} };
const ACCOUNT_ID = 'accountId';

const NOT_A_MONITOR = {
  status: 403,
  description: 'The organization is not a monitoring organization (problem type insufficient-role).',
  content: PROBLEM,
} as const;

/**
 * `/api/v1/monitor/officers` — which clients each officer follows (task 245.2; FR-214; UC-217). Every client until the
 * Administrator limits one (§12.5.6's task-245 row (8)), the reverse of the advisor's staff scope.
 */
@ApiTags('core')
@Controller('monitor/officers')
export class MonitorOfficersController {
  constructor(private readonly monitor: MonitorService) {}

  @Get()
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Every officer’s limit',
    description: 'One entry per limited officer; an officer not listed follows every client.',
  })
  @ApiListResponse(OfficerLimitResponseDto, { status: 200, description: 'The monitor’s officer limits.' })
  @ApiResponse(NOT_A_MONITOR)
  async list(): Promise<OfficerLimitResponseDto[]> {
    return (await this.monitor.limits()).map((limit) => new OfficerLimitResponseDto(limit));
  }

  @Put(`:${ACCOUNT_ID}/clients`)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Limit an officer to assigned clients, or lift the limit',
    description: 'Replaces the officer’s clients with exactly these; null lifts the limit. Each must be an open client.',
  })
  @ApiParam({ name: ACCOUNT_ID, format: 'uuid' })
  @ApiObjectResponse(OfficerLimitResponseDto, { status: 200, description: 'The officer’s limit as now set.' })
  @ApiResponse({
    status: 400,
    description: 'A client the monitor has no waiting or granted relationship with (problem type validation-failed).',
    content: PROBLEM,
  })
  @ApiResponse(NOT_A_MONITOR)
  @ApiResponse({ status: 404, description: 'No active member has that account (problem type not-found).', content: PROBLEM })
  @ApiResponse({
    status: 409,
    description: 'The member is the monitor’s administrator, whom no limit binds (problem type conflict).',
    content: PROBLEM,
  })
  async replace(
    @Param(ACCOUNT_ID, ParseUUIDPipe) accountId: string,
    @Body() body: OfficerLimitRequestDto,
  ): Promise<OfficerLimitResponseDto> {
    return new OfficerLimitResponseDto({
      accountId,
      clientOrganizationIds: await this.monitor.limit({ accountId, clientOrganizationIds: body.clientOrganizationIds }),
    });
  }
}
