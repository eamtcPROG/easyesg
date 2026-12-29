import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiListResponse, ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { RequiresRole } from '@api/modules/identity/membership/decorators/requires-role.decorator';
import { ACTING_ROLE, MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import {
  ListedReportingPeriodDto,
  newPeriodOf,
  OpenReportingPeriodRequestDto,
  PeriodReopeningResponseDto,
  PeriodVersionsQueryDto,
  PeriodVersionsResponseDto,
  ReopenPeriodRequestDto,
  ReportingPeriodResponseDto,
  UpdateReportingPeriodRequestDto,
} from '../dto/reporting-period.dto';
import { PeriodService } from '../services/period.service';

/**
 * Five routes answer the same 404 for the same reason: RLS makes "not yours" and "not there" one
 * answer, so no route on this controller can tell a caller which it was.
 */
const NO_SUCH_PERIOD = 'No such period in the active organization.';

/**
 * `/api/v1/periods` — S-14's Index and Record (UC-56; FR-21, FR-45, FR-66), and since task 32.4
 * S-05's organization-wide overview (UC-67, FR-23).
 *
 * **The list answers the organization by default and one entity on request**, which is the
 * widening FR-23 required: its overview is asked of the organization, and a route that could only
 * answer one entity at a time made the screen an N+1 (§12.5.6). Every row carries its entity's
 * name and the report opened against it, so *not started* — the state task 31.3 made real — is a
 * row rather than an absence.
 *
 * **Reads are open to every member; writes are Organization Administrator only.** UC-56 names the
 * OA as its primary actor, and the reason the reads are wider is `EntitiesController`'s: a
 * Contributor works *inside* a period and the wizard has to name which one, so refusing them the
 * read would make their own workspace unreachable. The gate is declared per method rather than at
 * the class so the split is visible where somebody would otherwise add a role without thinking.
 *
 * **Locking and reopening are action-noun routes, not fields on the patch.** UX-71 makes both
 * irreversible-class actions that must be distinguished from ordinary editing, and a `locked` flag
 * on `PATCH` would make locking indistinguishable from changing a due date — to the API, to the
 * audit trail, and to whoever writes the client. `POST /invitations/{preview,acceptance}` is the
 * same shape for the same reason.
 *
 * **No `DELETE`.** Nothing in UC-56 … UC-58 removes a period, and a period that has been reported
 * against is the record of a filing — FR-22 locks it, and 31.2's reopen is a recorded correction.
 * The route does not exist rather than existing and refusing.
 *
 * **Recorded deferral: no entitlement gate until task 54.** How many periods a plan admits is
 * unanswered; `apps/api/CLAUDE.md` requires the key or the reason, and this is the reason.
 */
@ApiTags('period')
@Controller('periods')
export class PeriodsController {
  constructor(private readonly periods: PeriodService) {}

  @Get()
  @RequiresRole(
    MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
    MEMBERSHIP_ROLE.EDITOR,
    MEMBERSHIP_ROLE.VIEWER,
    ACTING_ROLE.MONITOR,
  )
  @ApiOperation({
    summary: 'List reporting periods, newest first — the organization’s, or one entity’s',
    description:
      'Organization-wide by default, which is what FR-23’s overview reads: it lists every entity ' +
      'AND period, including the periods no report has been opened against. Narrowed to one ' +
      'entity by query parameter, which is S-14’s question. The active organization comes from ' +
      'the session, never from a parameter. Each row names the module its report opens at.',
  })
  @ApiQuery({ name: 'reportingEntityId', required: false, format: 'uuid' })
  @ApiListResponse(ListedReportingPeriodDto, { status: 200, description: 'The periods.' })
  async list(
    @Query('reportingEntityId', new ParseUUIDPipe({ optional: true }))
    reportingEntityId?: string,
  ): Promise<ListedReportingPeriodDto[]> {
    const listed = await this.periods.listed({ reportingEntityId });
    return listed.map((entry) => new ListedReportingPeriodDto(entry));
  }

  // Above `:id`, which would otherwise answer this path with `versions` read as an identifier.
  @Get('versions')
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR, MEMBERSHIP_ROLE.EDITOR, MEMBERSHIP_ROLE.VIEWER)
  @ApiOperation({
    summary: 'The versions a period starting on a day would be pinned to (FR-66)',
    description:
      'Read before anything is opened, so they can be shown before they are fixed. A reading and not a promise: ' +
      'opening the period resolves its own.',
  })
  @ApiObjectResponse(PeriodVersionsResponseDto, { status: 200, description: 'The versions.' })
  @ApiResponse({ status: 400, description: 'The day is not a calendar date (problem type validation-failed).' })
  @ApiResponse({ status: 409, description: 'No taxonomy version is registered to pin for that day.' })
  versions(@Query() query: PeriodVersionsQueryDto): PeriodVersionsResponseDto {
    return new PeriodVersionsResponseDto(this.periods.versions({ startsOn: query.startsOn }));
  }

  @Get(':id')
  @RequiresRole(
    MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
    MEMBERSHIP_ROLE.EDITOR,
    MEMBERSHIP_ROLE.VIEWER,
    ACTING_ROLE.MONITOR,
  )
  @ApiOperation({ summary: 'One reporting period, with its pinned versions' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiObjectResponse(ReportingPeriodResponseDto, { status: 200, description: 'The period.' })
  @ApiResponse({ status: 404, description: NO_SUCH_PERIOD })
  async view(@Param('id', ParseUUIDPipe) id: string): Promise<ReportingPeriodResponseDto> {
    return new ReportingPeriodResponseDto(await this.periods.view(id));
  }

  @Post()
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Open a reporting period (UC-56)',
    description:
      'A period may also be opened by the report that needs it, on POST /reports. ' +
      'The template and taxonomy versions are pinned by the system from the registered adoption ' +
      '(FR-66, DR-4) and the preceding period is linked automatically (FR-45) — neither is a ' +
      'field on this request, deliberately.',
  })
  @ApiObjectResponse(ReportingPeriodResponseDto, { status: 201, description: 'The period opened.' })
  @ApiResponse({ status: 400, description: 'The dates do not describe a period.' })
  @ApiResponse({ status: 404, description: 'No such entity in the active organization.' })
  @ApiResponse({
    status: 409,
    description:
      'The entity is archived, already holds a period for this fiscal year, has another period ' +
      'overlapping these dates, or no taxonomy version is registered to pin.',
  })
  async open(
    @Body() body: OpenReportingPeriodRequestDto,
  ): Promise<ReportingPeriodResponseDto> {
    return new ReportingPeriodResponseDto(await this.periods.open({ period: newPeriodOf(body) }));
  }

  @Get(':id/reopenings')
  @RequiresRole(
    MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
    MEMBERSHIP_ROLE.EDITOR,
    MEMBERSHIP_ROLE.VIEWER,
    ACTING_ROLE.MONITOR,
  )
  @ApiOperation({
    summary: 'Every reopening of this period, most recent first (UC-58)',
    description:
      'UX-72 requires an amendment to look like an amendment, so this is a read every member has ' +
      '— a Contributor working in a reopened period must be able to see that it was reopened and ' +
      'why, not only the administrator who reopened it.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiListResponse(PeriodReopeningResponseDto, { status: 200, description: 'The reopenings.' })
  @ApiResponse({ status: 404, description: NO_SUCH_PERIOD })
  async reopenings(@Param('id', ParseUUIDPipe) id: string): Promise<PeriodReopeningResponseDto[]> {
    const reopenings = await this.periods.reopenings(id);
    return reopenings.map((reopening) => new PeriodReopeningResponseDto(reopening));
  }

  @Post(':id/lock')
  // 200, not `@Post`'s default 201: this creates nothing. It returns the period in its new state,
  // which is what S-14 re-renders — 204 would make the screen fetch again to show the lock it just
  // placed. The entity's archive route answers 204 because it has nothing useful to return.
  @HttpCode(200)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Lock the period (UC-57)',
    description:
      'A locked period takes no writes from anyone, the administrator included — reopening is the ' +
      'only route through it (FR-22). An irreversible-class action under UX-71, which is why it ' +
      'is a named route rather than a field on the patch above.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiObjectResponse(ReportingPeriodResponseDto, { status: 200, description: 'The period, locked.' })
  @ApiResponse({ status: 404, description: NO_SUCH_PERIOD })
  @ApiResponse({ status: 409, description: 'The period is already locked.' })
  async lock(@Param('id', ParseUUIDPipe) id: string): Promise<ReportingPeriodResponseDto> {
    return new ReportingPeriodResponseDto(await this.periods.lock({ periodId: id }));
  }

  @Post(':id/reopening')
  @HttpCode(200)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Reopen the period, recording who, when and why (UC-58)',
    description:
      'The reason is required and is displayed on the period thereafter (UX-72) — an amendment ' +
      'must look like an amendment. The acting user and the timestamp are recorded by the system ' +
      'and are not fields on this request.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiObjectResponse(ReportingPeriodResponseDto, {
    status: 200,
    description: 'The period, reopened.',
  })
  @ApiResponse({ status: 400, description: 'No reason was stated.' })
  @ApiResponse({ status: 404, description: NO_SUCH_PERIOD })
  @ApiResponse({ status: 409, description: 'The period is not locked.' })
  async reopen(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ReopenPeriodRequestDto,
  ): Promise<ReportingPeriodResponseDto> {
    return new ReportingPeriodResponseDto(
      await this.periods.reopen({ periodId: id, reason: body.reason }),
    );
  }

  @Patch(':id')
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Edit the period shell',
    description:
      'The pinned versions are not editable: DR-4 moves them only by an explicit migration run ' +
      '(FR-69), so no field on this request can name one.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiObjectResponse(ReportingPeriodResponseDto, { status: 200, description: 'The period as it now stands.' })
  @ApiResponse({ status: 400, description: 'The dates do not describe a period.' })
  @ApiResponse({ status: 404, description: NO_SUCH_PERIOD })
  @ApiResponse({
    status: 409,
    description:
      'The entity already holds another period for this fiscal year, another period overlaps these ' +
      'dates, or the period is locked.',
  })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateReportingPeriodRequestDto,
  ): Promise<ReportingPeriodResponseDto> {
    return new ReportingPeriodResponseDto(await this.periods.update({ periodId: id, patch: body }));
  }
}
