import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiListResponse, ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { RequiresRole } from '@api/modules/identity/membership/decorators/requires-role.decorator';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { AdvisorRelationshipResponseDto } from '../dto/advisor-relationship.response.dto';
import { AccessCodeResponseDto, ClientAccessEntryDto } from '../dto/client-access.response.dto';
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
 * `/api/v1/advisor-access` — the client's side of an advisor relationship (tasks 116.3, 119; FR-192, FR-195 … FR-198;
 * UC-198, UC-201 … UC-204): **the client reads, grants, declines, changes and revokes, and nothing else does**, and
 * generates the code a firm may identify it by. The Organization Administrator's alone; S-16 reads them.
 */
@ApiTags('core')
@Controller('advisor-access')
export class AdvisorAccessController {
  constructor(private readonly access: AdvisorAccessService) {}

  @Get()
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'List the advisor firms that asked for access or hold it',
    description:
      'Waiting requests, then granted access, then declined requests — newest first within each — with the firm’s ' +
      'name, who asked, and for granted access the entities it covers and the people able to enter.',
  })
  @ApiListResponse(ClientAccessEntryDto, { status: 200, description: 'The organization’s advisor access.' })
  async list(): Promise<ClientAccessEntryDto[]> {
    return (await this.access.list()).map((entry) => new ClientAccessEntryDto(entry));
  }

  @Post('codes')
  @HttpCode(201)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Generate an access code for an advisor firm',
    description:
      'A single-use code a firm may identify the organization by instead of an administrator’s address. It replaces ' +
      'the organization’s unused code, works until the time answered, and is shown this once.',
  })
  @ApiObjectResponse(AccessCodeResponseDto, { status: 201, description: 'Generated.' })
  @ApiResponse({
    status: 409,
    description: 'The organization is an advisor firm, which is nobody’s client (problem type organization-holds-no-reports).',
    content: PROBLEM,
  })
  @ApiResponse({
    status: 503,
    description: 'Codes cannot be generated right now (problem type advisor-codes-unavailable).',
    content: PROBLEM,
  })
  async generateCode(): Promise<AccessCodeResponseDto> {
    return new AccessCodeResponseDto(await this.access.generateCode());
  }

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

  @Post(`:${RELATIONSHIP_ID}/change`)
  @HttpCode(200)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Change an advisor firm’s granted access',
    description:
      'Replaces the entities the firm may work in and its last day; the access stays granted and applies from the ' +
      'firm’s next request.',
  })
  @ApiParam({ name: RELATIONSHIP_ID, format: 'uuid' })
  @ApiObjectResponse(AdvisorRelationshipResponseDto, { status: 200, description: 'Changed.' })
  @ApiResponse({
    status: 400,
    description:
      'An entity the organization does not hold, or a last day before today in its zone (problem type validation-failed).',
    content: PROBLEM,
  })
  @ApiResponse(WRONG_SIDE)
  @ApiResponse(NOT_FOUND)
  @ApiResponse({ status: 409, description: 'The access is not active (problem type conflict).', content: PROBLEM })
  async change(
    @Param(RELATIONSHIP_ID, ParseUUIDPipe) relationshipId: string,
    @Body() body: GrantAdvisorAccessRequestDto,
  ): Promise<AdvisorRelationshipResponseDto> {
    return new AdvisorRelationshipResponseDto(
      await this.access.change({ relationshipId, entityIds: body.entityIds, expiresOn: body.expiresOn }),
    );
  }
}
