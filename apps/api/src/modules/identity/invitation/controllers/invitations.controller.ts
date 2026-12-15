import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Req, UseInterceptors } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { DEFAULT_ON_PAGE, MAX_ON_PAGE } from '@api/app/constants/pagination.constants';
import { RequestListDto } from '@api/app/dto/request-list.dto';
import { ResultListDto } from '@api/app/dto/result-list.dto';
import { listWindowOf, pageCountOf } from '@api/app/dto/list-window';
import { ListQueryInterceptor } from '@api/app/interceptors/list-query.interceptor';
import type { Request } from 'express';
import { ApiListResponse, ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { NO_CONTENT_RESPONSE } from '@api/app/interceptors/global-response.interceptor';
import { RequiresRole } from '@api/modules/identity/membership/decorators/requires-role.decorator';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { InvitationResponseDto } from '../dto/invitation.response.dto';
import { IssueInvitationRequestDto } from '../dto/issue-invitation.request.dto';
import { InvitationService } from '../services/invitation.service';

/**
 * `/api/v1/invitations` — S-16's invitation half (UC-60, UC-61; FR-11, FR-57).
 *
 * **The organization is not in the URL and must never be.** It comes from the session by way of
 * `AuthGuard`'s membership lookup, and an `{organizationId}` segment would be a second,
 * contradictory source of tenancy (AD-2, UX-2) — the kind a caller can edit. So the collection is
 * flatly `/invitations`, meaning "the active organization's", exactly as `/members` is.
 *
 * **Every route is Organization Administrator only**, declared once at the class. actors.md is
 * explicit for RC: *"explicitly no access to organization settings, the user list, or billing/plan
 * screens"* — and who else may be given access to the organization's data is the most
 * administrative question on that surface.
 *
 * **The resend is `POST .../email`, not `POST .../resend`.** It creates a delivery of an existing
 * invitation, which is the shape `/auth/verification-email` and `/auth/password-reset-email`
 * already use for the other two token kinds — and it is honest about what the request does: the
 * invitation is not re-sent unchanged, its link is reissued (§12.5.6's task-26.1 row).
 *
 * **Revocation is `DELETE`, and the row is not deleted.** The same reading `DELETE /members/{id}`
 * takes: the method names what the caller is removing — access, an outstanding link — and the
 * persistence answer is a status change, because FR-55 needs the record and no runtime role holds
 * `DELETE` on the table.
 *
 * **UC-60's seat precondition is the plan's `org.seats.max`, asked by the use case, not a guard.**
 * `IssueInvitation` counts the seats after its insert and under a per-organization lock, and asks
 * `ENTITLEMENT_PORT` with that count (`architecture.md` §12.5.6's task-54.2 row (2)); a guard could only
 * ask before the insert, with no count of its own.
 */
@ApiTags('identity')
@Controller('invitations')
@RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
export class InvitationsController {
  constructor(private readonly invitationService: InvitationService) {}

  @Get()
  // An instance, not the class: see `AccessController` for what the class does to the application's boot.
  @UseInterceptors(new ListQueryInterceptor())
  @ApiOperation({
    summary: 'List the active organization’s outstanding invitations',
    description:
      'The other half of "who can see our ESG data": people invited but not yet joined, in the ' +
      'order they were invited, one page at a time (task 54.2: no plan need bound the collection). ' +
      'An invitation whose link has lapsed still appears, because it is what holds the invited ' +
      'address; resending it restores a working link.',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, description: '1-based.' })
  @ApiQuery({
    name: 'onpage',
    required: false,
    type: Number,
    description: `Rows per page, ${DEFAULT_ON_PAGE} unless given, at most ${MAX_ON_PAGE}. \`-1\` (all rows) is refused on this route.`,
  })
  @ApiListResponse(InvitationResponseDto, {
    status: 200,
    description: 'One page of the outstanding invitations; `total` counts them all.',
  })
  @ApiResponse({
    status: 403,
    description:
      'The caller holds no membership in an active organization (problem type ' +
      'membership-required), or holds one in a role that is not organization_administrator ' +
      '(problem type insufficient-role).',
    content: { 'application/problem+json': {} },
  })
  async list(@Req() request: Request): Promise<ResultListDto<InvitationResponseDto>> {
    const window = listWindowOf(request.requestList ?? new RequestListDto());
    const page = await this.invitationService.list(window);
    return new ResultListDto({
      objects: page.rows.map((invitation) => new InvitationResponseDto(invitation)),
      total: page.total,
      totalpages: pageCountOf({ total: page.total, take: window.take }),
    });
  }

  @Post()
  @HttpCode(201)
  @ApiOperation({
    summary: 'Invite someone to the organization with an edit or view-only role',
    description:
      'Issues a single-use invitation bound to the address and emails it. The link lasts seven ' +
      'days and can be reissued or withdrawn at any time before it is accepted.',
  })
  @ApiObjectResponse(InvitationResponseDto, {
    status: 201,
    description: 'The invitation was issued and its email was queued.',
  })
  @ApiResponse({
    status: 400,
    description: 'The address is malformed, or the role is not one that can be invited.',
    content: { 'application/problem+json': {} },
  })
  @ApiResponse({
    status: 409,
    description:
      'The address already belongs to a member of this organization (problem type already-member), ' +
      'or an invitation to it is already outstanding (problem type invitation-outstanding) — ' +
      'resend or revoke that one instead. Two problem types rather than one, because the two have ' +
      'different resolutions and a client should not have to read the wording to tell them apart. ' +
      'Or every seat the organization’s plan allows is taken (problem type entitlement-quota-exceeded, ' +
      'with limit and used members): active members and pending invitations together, lapsed ' +
      'invitations included, have reached the plan’s ceiling — withdraw an invitation or remove ' +
      'someone’s access first. An address already outstanding is still reported as outstanding, even ' +
      'at the ceiling.',
    content: { 'application/problem+json': {} },
  })
  @ApiResponse({
    status: 403,
    description:
      'The organization’s plan holds no seats to invite into (problem type entitlement-not-granted).',
    content: { 'application/problem+json': {} },
  })
  @ApiResponse({
    status: 429,
    description:
      'Too much invitation mail to this address from this organization in the window (task 141). ' +
      'The budget is per (organization, address) rather than per caller, because what it rations ' +
      'is mail to one mailbox — so another organization inviting the same person is unaffected, ' +
      'and so is this organization inviting somebody else. **It is shared with the resend route**: ' +
      'issuing and resending to one address draw on one allowance, so a revoke-and-reinvite cycle ' +
      'buys no fresh budget. Only delivered mail spends it; a refusal costs nothing.',
    content: { 'application/problem+json': {} },
  })
  async issue(@Body() body: IssueInvitationRequestDto): Promise<InvitationResponseDto> {
    return new InvitationResponseDto(await this.invitationService.issue(body));
  }

  @Post(':invitationId/email')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Send the invitation again',
    description:
      'Reissues the link and restarts the seven days on the same invitation, so the person keeps ' +
      'their place in the list and their assigned role. The previously sent link stops working ' +
      'immediately — there is never more than one live link per invitation. An invitation whose ' +
      'link has already lapsed can be resent, which is what makes a forgotten one recoverable.',
  })
  @ApiParam({ name: 'invitationId', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'A fresh link was issued and its email was queued.' })
  @ApiResponse({
    status: 404,
    description:
      'No outstanding invitation of this organization has that id — it was accepted or revoked.',
    content: { 'application/problem+json': {} },
  })
  @ApiResponse({
    status: 429,
    description:
      'Too much invitation mail to this invitation’s address in the window (task 141). The budget ' +
      'is per (organization, address) and is **shared with the issue route**, because what it ' +
      'rations is mail to one mailbox rather than calls to one route — so a second invitation to ' +
      'the same person draws on the same allowance, and a different person’s is untouched. Only a ' +
      'delivered resend spends it; a refusal costs nothing, so the block drains rather than ' +
      'rolling forward while a client keeps trying.',
    content: { 'application/problem+json': {} },
  })
  async resend(
    @Param('invitationId', ParseUUIDPipe) invitationId: string,
  ): Promise<typeof NO_CONTENT_RESPONSE> {
    await this.invitationService.resend({ invitationId });
    return NO_CONTENT_RESPONSE;
  }

  @Delete(':invitationId')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Withdraw an outstanding invitation',
    description:
      'The link stops working immediately, and the invited address is free to be invited again — ' +
      'at a different role, which is the usual reason. The record of the invitation is kept, so ' +
      'the history of who was offered access to the organization stays complete.',
  })
  @ApiParam({ name: 'invitationId', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'The invitation was withdrawn.' })
  @ApiResponse({
    status: 404,
    description:
      'No outstanding invitation of this organization has that id. An invitation that has already ' +
      'been accepted is a membership; end that person’s access from the members collection.',
    content: { 'application/problem+json': {} },
  })
  async revoke(
    @Param('invitationId', ParseUUIDPipe) invitationId: string,
  ): Promise<typeof NO_CONTENT_RESPONSE> {
    await this.invitationService.revoke({ invitationId });
    return NO_CONTENT_RESPONSE;
  }
}
