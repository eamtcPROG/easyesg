import { Body, Controller, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { RequiresRole } from '@api/modules/identity/membership/decorators/requires-role.decorator';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { AdvisorRelationshipResponseDto } from '../dto/advisor-relationship.response.dto';
import { DeclineAdvisorRequestRequestDto } from '../dto/decline-advisor-request.request.dto';
import { GrantAdvisorAccessRequestDto } from '../dto/grant-advisor-access.request.dto';
import { AdvisorAccessService } from '../services/advisor-access.service';

const PROBLEM = { 'application/problem+json': {} };
const RELATIONSHIP_ID = 'relationshipId';

const NOT_FOUND = {
  status: 404,
  description: 'The organization is no side of such a relationship (problem type not-found).',
  content: PROBLEM,
} as const;
const WRONG_SIDE = {
  status: 403,
  description: 'The organization is the firm in this relationship, not its client (problem type insufficient-role).',
  content: PROBLEM,
} as const;

/**
 * `/api/v1/advisor-access` — the client's side of an advisor relationship (task 116.3; FR-195 … FR-197; UC-201 …
 * UC-203): **the client grants, declines and revokes, and nothing else does**. The Organization Administrator's alone.
 * The screen reading them is 119's.
 */
@ApiTags('core')
@Controller('advisor-access')
export class AdvisorAccessController {
  constructor(private readonly access: AdvisorAccessService) {}

  @Post(`:${RELATIONSHIP_ID}/grant`)
  @HttpCode(200)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Grant an advisor firm’s request',
    description:
      'Lets the firm work in the chosen reporting entities — none, if none is chosen — until the last day given, ' +
      'included, or with no end.',
  })
  @ApiParam({ name: RELATIONSHIP_ID, format: 'uuid' })
  @ApiObjectResponse(AdvisorRelationshipResponseDto, { status: 200, description: 'Granted.' })
  @ApiResponse({
    status: 400,
    description:
      'An entity the organization does not hold, or a last day before today in its zone (problem type validation-failed).',
    content: PROBLEM,
  })
  @ApiResponse(WRONG_SIDE)
  @ApiResponse(NOT_FOUND)
  @ApiResponse({ status: 409, description: 'The request is no longer pending (problem type conflict).', content: PROBLEM })
  async grant(
    @Param(RELATIONSHIP_ID, ParseUUIDPipe) relationshipId: string,
    @Body() body: GrantAdvisorAccessRequestDto,
  ): Promise<AdvisorRelationshipResponseDto> {
    return new AdvisorRelationshipResponseDto(
      await this.access.grant({ relationshipId, entityIds: body.entityIds, expiresOn: body.expiresOn }),
    );
  }

  @Post(`:${RELATIONSHIP_ID}/decline`)
  @HttpCode(200)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Decline an advisor firm’s request',
    description: 'Recorded with its reason, if one is given; the firm may ask again later.',
  })
  @ApiParam({ name: RELATIONSHIP_ID, format: 'uuid' })
  @ApiObjectResponse(AdvisorRelationshipResponseDto, { status: 200, description: 'Declined.' })
  @ApiResponse(WRONG_SIDE)
  @ApiResponse(NOT_FOUND)
  @ApiResponse({ status: 409, description: 'The request is no longer pending (problem type conflict).', content: PROBLEM })
  async decline(
    @Param(RELATIONSHIP_ID, ParseUUIDPipe) relationshipId: string,
    @Body() body: DeclineAdvisorRequestRequestDto,
  ): Promise<AdvisorRelationshipResponseDto> {
    return new AdvisorRelationshipResponseDto(
      await this.access.decline({ relationshipId, reason: body.reason ?? null }),
    );
  }

  @Post(`:${RELATIONSHIP_ID}/revoke`)
  @HttpCode(200)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Revoke an advisor firm’s access',
    description: 'The firm is refused from its next request.',
  })
  @ApiParam({ name: RELATIONSHIP_ID, format: 'uuid' })
  @ApiObjectResponse(AdvisorRelationshipResponseDto, { status: 200, description: 'Revoked.' })
  @ApiResponse(WRONG_SIDE)
  @ApiResponse(NOT_FOUND)
  @ApiResponse({ status: 409, description: 'The access is not active (problem type conflict).', content: PROBLEM })
  async revoke(
    @Param(RELATIONSHIP_ID, ParseUUIDPipe) relationshipId: string,
  ): Promise<AdvisorRelationshipResponseDto> {
    return new AdvisorRelationshipResponseDto(await this.access.revoke({ relationshipId }));
  }
}
