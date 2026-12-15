import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiListResponse, ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { RequiresRole } from '@api/modules/identity/membership/decorators/requires-role.decorator';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { AdvisorRelationshipResponseDto } from '../dto/advisor-relationship.response.dto';
import { RequestAdvisorAccessRequestDto } from '../dto/request-advisor-access.request.dto';
import { AdvisorFirmService } from '../services/advisor-firm.service';

const PROBLEM = { 'application/problem+json': {} };
const RELATIONSHIP_ID = 'relationshipId';

const NOT_AN_ADVISOR = {
  status: 403,
  description: 'The organization is not an advisor firm (problem type insufficient-role).',
  content: PROBLEM,
} as const;

/**
 * `/api/v1/advisor/clients` — the firm's clients (tasks 116.6 … 116.8; FR-192, FR-194; UC-198, UC-200). The Advisor
 * Administrator's alone — an Organization Administrator of an advisor organization (D-1, 182/144).
 */
@ApiTags('core')
@Controller('advisor/clients')
export class AdvisorClientsController {
  constructor(private readonly firm: AdvisorFirmService) {}

  @Get()
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'The firm’s open clients',
    description: 'Every client whose request waits or whose access is granted, oldest first — what a staff scope may name.',
  })
  @ApiListResponse(AdvisorRelationshipResponseDto, { status: 200, description: 'The firm’s open clients.' })
  @ApiResponse(NOT_AN_ADVISOR)
  async list(): Promise<AdvisorRelationshipResponseDto[]> {
    return (await this.firm.clients()).map((relationship) => new AdvisorRelationshipResponseDto(relationship));
  }

  @Post()
  @HttpCode(202)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Ask an organization to let the firm work for it',
    description:
      'Asks every organization the address’s account administers, or the one organization an access code names — the ' +
      'code is used up by the request it creates. The answer is the same whether or not either matched anything, so it ' +
      'cannot be used to learn which organizations exist; the organization answers the request.',
  })
  @ApiResponse({ status: 202, description: 'Accepted. Empty by design.' })
  @ApiResponse({
    status: 400,
    description:
      'The address or the code is malformed, or both or neither came (problem type validation-failed).',
    content: PROBLEM,
  })
  @ApiResponse(NOT_AN_ADVISOR)
  @ApiResponse({
    status: 409,
    description:
      'The firm already has a waiting or granted relationship with that organization (problem type conflict), or the ' +
      'plan’s client limit is reached (problem type entitlement-quota-exceeded, with limit and used).',
    content: PROBLEM,
  })
  @ApiResponse({
    status: 429,
    description: 'The firm asked that organization too recently (problem type rate-limited).',
    content: PROBLEM,
  })
  @ApiResponse({
    status: 503,
    description: 'Requests cannot be judged right now (problem type advisor-requests-unavailable).',
    content: PROBLEM,
  })
  async request(@Body() body: RequestAdvisorAccessRequestDto): Promise<void> {
    // The DTO admits exactly one of the two, so where no code came the address did.
    await this.firm.request(body.code === undefined ? { email: body.email ?? '' } : { code: body.code });
  }

  @Post(`:${RELATIONSHIP_ID}/end`)
  @HttpCode(200)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'End an engagement, or withdraw a waiting request',
    description: 'The firm stops working for the organization; what its people changed there stays in its history.',
  })
  @ApiParam({ name: RELATIONSHIP_ID, format: 'uuid' })
  @ApiObjectResponse(AdvisorRelationshipResponseDto, { status: 200, description: 'Ended.' })
  @ApiResponse({
    status: 403,
    description: 'The organization is the client in this relationship, not its firm (problem type insufficient-role).',
    content: PROBLEM,
  })
  @ApiResponse({
    status: 404,
    description: 'The organization is no side of such a relationship (problem type not-found).',
    content: PROBLEM,
  })
  @ApiResponse({ status: 409, description: 'The relationship has already closed (problem type conflict).', content: PROBLEM })
  async end(@Param(RELATIONSHIP_ID, ParseUUIDPipe) relationshipId: string): Promise<AdvisorRelationshipResponseDto> {
    return new AdvisorRelationshipResponseDto(await this.firm.end({ relationshipId }));
  }
}
