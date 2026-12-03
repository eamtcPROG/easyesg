import { Body, Controller, Get, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiListResponse, ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { RequiresRole } from '@api/modules/identity/membership/decorators/requires-role.decorator';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { StaffScopeRequestDto } from '../dto/staff-scope.request.dto';
import { StaffScopeResponseDto } from '../dto/staff-scope.response.dto';
import { AdvisorFirmService } from '../services/advisor-firm.service';

const PROBLEM = { 'application/problem+json': {} };
const ACCOUNT_ID = 'accountId';

const NOT_AN_ADVISOR = {
  status: 403,
  description: 'The organization is not an advisor firm (problem type insufficient-role).',
  content: PROBLEM,
} as const;
const NO_SUCH_MEMBER = {
  status: 404,
  description: 'No active member of the firm has that account (problem type not-found).',
  content: PROBLEM,
} as const;

/**
 * `/api/v1/advisor/staff` — which clients each of the firm's people may enter (task 116.6; FR-191; UC-197). None until
 * the Advisor Administrator sets it (182/144); entry enforces it with 117.1.
 */
@ApiTags('core')
@Controller('advisor/staff')
export class AdvisorStaffController {
  constructor(private readonly firm: AdvisorFirmService) {}

  @Get()
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Every staff member’s clients',
    description: 'One entry per member whose clients name any; a member not listed may enter no client.',
  })
  @ApiListResponse(StaffScopeResponseDto, { status: 200, description: 'The firm’s staff scopes.' })
  @ApiResponse(NOT_AN_ADVISOR)
  async list(): Promise<StaffScopeResponseDto[]> {
    return (await this.firm.staffScopes()).map((scope) => new StaffScopeResponseDto(scope));
  }

  @Get(`:${ACCOUNT_ID}/clients`)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({ summary: 'The clients a member of the firm may enter' })
  @ApiParam({ name: ACCOUNT_ID, format: 'uuid' })
  @ApiObjectResponse(StaffScopeResponseDto, { status: 200, description: 'The member’s clients — none until set.' })
  @ApiResponse(NOT_AN_ADVISOR)
  @ApiResponse(NO_SUCH_MEMBER)
  async read(@Param(ACCOUNT_ID, ParseUUIDPipe) accountId: string): Promise<StaffScopeResponseDto> {
    return new StaffScopeResponseDto({ accountId, clientOrganizationIds: await this.firm.staffScope({ accountId }) });
  }

  @Put(`:${ACCOUNT_ID}/clients`)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Set the clients a member of the firm may enter',
    description: 'Replaces the member’s clients with exactly these. Each must have a waiting or granted relationship.',
  })
  @ApiParam({ name: ACCOUNT_ID, format: 'uuid' })
  @ApiObjectResponse(StaffScopeResponseDto, { status: 200, description: 'The member’s clients as now set.' })
  @ApiResponse({
    status: 400,
    description: 'A client the firm has no waiting or granted relationship with (problem type validation-failed).',
    content: PROBLEM,
  })
  @ApiResponse(NOT_AN_ADVISOR)
  @ApiResponse(NO_SUCH_MEMBER)
  @ApiResponse({
    status: 409,
    description: 'The member is the firm’s administrator, whom no client list limits (problem type conflict).',
    content: PROBLEM,
  })
  async replace(
    @Param(ACCOUNT_ID, ParseUUIDPipe) accountId: string,
    @Body() body: StaffScopeRequestDto,
  ): Promise<StaffScopeResponseDto> {
    return new StaffScopeResponseDto({
      accountId,
      clientOrganizationIds: await this.firm.setStaffScope({ accountId, clientOrganizationIds: body.clientOrganizationIds }),
    });
  }
}
