import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiListResponse, ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { NO_CONTENT_RESPONSE } from '@api/app/interceptors/global-response.interceptor';
import { RequiresEntitlement } from '@api/app/decorators/requires-entitlement.decorator';
import { RequiresRole } from '@api/modules/identity/membership/decorators/requires-role.decorator';
import { REPORTS_ENTITLEMENT_KEY } from '../constants/entitlement.constants';
import { ACTING_ROLE, MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import {
  CreateReportRequestDto,
  reportPeriodOf,
  ListedReportDto,
  ReportResponseDto,
  UpdateReportRequestDto,
} from '../dto/report.dto';
import { SendReportReminderRequestDto } from '../dto/report-reminder.dto';
import { NO_SUCH_REPORT } from '../errors/report.errors';
import { ReportService } from '../services/report.service';

/**
 * `/api/v1/reports` — S-06's index and the report record (UC-17, UC-18; FR-24 … FR-32, FR-66,
 * FR-177).
 *
 * **The writes admit the editor, which is the opposite of the split `PeriodsController` carries**
 * (§12.5.6's task-31.3 row). A period and an entity are master data, which D-2 makes Organization
 * Administrator-owned; the report is the Contributor's own workspace — UC-18's actor is the RC and
 * FR-26 grants the editable session on *edit rights* rather than on a role. A create route the
 * Contributor could not reach would mean the person who authors the report cannot start it.
 *
 * **Reads are open to every member**, because FR-25 requires a view-only member to see "the same
 * entries without edit affordances", which needs the entries.
 *
 * **The reminder is the administrator's alone** (task 50.3): UC-175's actor is the OA, and S-16, where it is sent
 * from, is the administrator's screen. It writes nothing on the report — it raises a notice about it.
 *
 * **`DELETE` is the administrator's alone, and soft** (task 192; UC-213): a report whose period is locked or which
 * has left the platform as a file is refused, since FR-22 and FR-53 make it the record of a filing.
 *
 * **No route names a version, on any method.** DR-4 pins at creation from the period, and FR-69
 * moves a pin by an explicit migration run — so a field for one would make "never moves silently" a
 * convention. The database agrees: `esg_app` holds no `UPDATE` privilege on either column.
 *
 * **Creating a report consumes `org.reports.max`** (task 54.2; §12.5.6's task-54.2 row (3)), reports in total, and
 * nothing else here takes a key: the reminder consumes nothing a plan sells, and `basic_and_comprehensive` as a sold
 * scope is task 81.1's `module.comprehensive`.
 */
@ApiTags('report')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportService) {}

  @Get()
  @RequiresRole(
    MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
    MEMBERSHIP_ROLE.EDITOR,
    MEMBERSHIP_ROLE.VIEWER,
    ACTING_ROLE.MONITOR,
  )
  @ApiOperation({
    summary: 'List the reports in the active organization, newest reporting period first (UC-17)',
    description:
      'Organization-wide by default, which is what FR-23’s overview reads. Narrowed to one entity ' +
      'by query parameter — the active organization comes from the session, never from a parameter. ' +
      'Each row names the module its report opens at.',
  })
  @ApiQuery({ name: 'reportingEntityId', required: false, format: 'uuid' })
  @ApiListResponse(ListedReportDto, { status: 200, description: 'The reports.' })
  async list(
    @Query('reportingEntityId', new ParseUUIDPipe({ optional: true }))
    reportingEntityId?: string,
  ): Promise<ListedReportDto[]> {
    const listed = await this.reports.listed({ reportingEntityId });
    const adopted = this.reports.adopted();
    return listed.map((entry) => new ListedReportDto(entry, adopted));
  }

  @Get(':id')
  @RequiresRole(
    MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
    MEMBERSHIP_ROLE.EDITOR,
    MEMBERSHIP_ROLE.VIEWER,
    ACTING_ROLE.MONITOR,
  )
  @ApiOperation({ summary: 'One report, with its pinned versions' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiObjectResponse(ReportResponseDto, { status: 200, description: 'The report.' })
  @ApiResponse({ status: 404, description: NO_SUCH_REPORT })
  async view(@Param('id', ParseUUIDPipe) id: string): Promise<ReportResponseDto> {
    return new ReportResponseDto(await this.reports.view(id), this.reports.adopted());
  }

  @Post()
  // Above the role gate, so that gate runs first: a member refused by role is never told about the plan.
  @RequiresEntitlement(REPORTS_ENTITLEMENT_KEY)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR, MEMBERSHIP_ROLE.EDITOR)
  @ApiOperation({
    summary: 'Create the report for a reporting period, or for a year opened with it (UC-18, UC-56)',
    description:
      'Exactly one of a period already open and the year to open. A year is opened by the rules of POST /periods and ' +
      'in the same transaction, so a refusal of either half stores neither. ' +
      'What the entity’s record lacks may come with it, saved in that transaction too (FR-17). ' +
      'The template and taxonomy versions are copied from the period, which pinned them when it ' +
      'was opened (FR-66, DR-4) — neither is a field on this request, deliberately. A period ' +
      'carries at most one report.',
  })
  @ApiObjectResponse(ReportResponseDto, { status: 201, description: 'The report created.' })
  @ApiResponse({
    status: 400,
    description:
      'Both a period and a year to open came, or neither (problem type validation-failed), or the year’s dates do ' +
      'not describe a period, or a detail given for the entity is not one its record takes (identifier-malformed, ' +
      'identifier-check-digits, legal-form-unknown, nace-code-unknown).',
  })
  @ApiResponse({ status: 404, description: 'No such reporting period, or entity, in the active organization.' })
  @ApiResponse({
    status: 403,
    description:
      'A year to open was named, or the entity’s details given, by a member who is not an Organization Administrator ' +
      '(problem type insufficient-role). ' +
      'Or the organization’s plan does not include reports (problem type entitlement-not-granted).',
    content: { 'application/problem+json': {} },
  })
  @ApiResponse({
    status: 409,
    description:
      'The period already has a report, its entity is archived, or the period is locked. ' +
      'Or the year to open is one the entity already holds, its dates overlap another period’s, or no taxonomy ' +
      'version is registered to pin. ' +
      'Or the organization’s plan allows no more (problem type entitlement-quota-exceeded, with limit and used ' +
      'members).',
  })
  async create(@Body() body: CreateReportRequestDto): Promise<ReportResponseDto> {
    // Passed through as it arrived, absent field included: the default is a statement about the
    // scope vocabulary and is applied where that vocabulary's rules live, not at the transport edge.
    const report = await this.reports.create({
      period: reportPeriodOf(body),
      scope: body.scope,
      entityDetails: body.entityDetails,
    });
    return new ReportResponseDto(report, this.reports.adopted());
  }

  @Patch(':id')
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR, MEMBERSHIP_ROLE.EDITOR)
  @ApiOperation({
    summary: 'Change the report’s module scope (FR-177)',
    description:
      'Comprehensive may be added to a report already in progress, or taken off it: no answer is removed either way, ' +
      'C answers being kept and not shown while the scope is Basic. B1’s basis for preparation follows the scope, ' +
      'rewritten in the same transaction where B1 holds one (FR-27). The pinned versions are not ' +
      'editable: DR-4 moves them only by an explicit migration run (FR-69), so no field on this ' +
      'request can name one and the application role holds no privilege to write one.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiObjectResponse(ReportResponseDto, { status: 200, description: 'The report as it now stands.' })
  @ApiResponse({ status: 404, description: NO_SUCH_REPORT })
  @ApiResponse({ status: 409, description: 'The reporting period is locked, or the report’s entity is archived.' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateReportRequestDto,
  ): Promise<ReportResponseDto> {
    return new ReportResponseDto(await this.reports.update({ reportId: id, patch: body }), this.reports.adopted());
  }

  @Delete(':id')
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Delete a report made in error (UC-213, FR-210)',
    description:
      'The Organization Administrator alone, while the report’s period is open and only if no export of it was ' +
      'requested or completed. Soft: the report leaves every list and route, and its values, runs, trail and export ' +
      'records stay stored until the organization’s retention ends. The period stays open, and a new report may be ' +
      'opened for it.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'The report is deleted.' })
  @ApiResponse({ status: 404, description: `${NO_SUCH_REPORT} Or it was deleted already.` })
  @ApiResponse({
    status: 409,
    description:
      'The reporting period is locked (problem type report-not-editable), or a file of the report was exported or is ' +
      'being made (problem type report-exported).',
  })
  async delete(@Param('id', ParseUUIDPipe) id: string): Promise<typeof NO_CONTENT_RESPONSE> {
    await this.reports.delete({ reportId: id });
    return NO_CONTENT_RESPONSE;
  }

  @Post(':id/reminders')
  @HttpCode(202)
  @RequiresRole(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Remind a member about an open report (UC-175)',
    description:
      'Raises a reminder to one active member of the organization, the sender excepted, naming the report, the ' +
      'sender and an optional note. Accepted rather than delivered: the notice is written on this request and ' +
      'delivered by the worker, and each reminder is a notice of its own. Only an Organization Administrator ' +
      'sends one.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 202, description: 'The reminder is raised, and will reach the member’s centre.' })
  @ApiResponse({ status: 404, description: `${NO_SUCH_REPORT} Or no active member holds that membership.` })
  @ApiResponse({
    status: 409,
    description: 'The report is no longer open, or the membership is the sender’s own.',
  })
  async remind(@Param('id', ParseUUIDPipe) id: string, @Body() body: SendReportReminderRequestDto): Promise<void> {
    await this.reports.remind({ reportId: id, membershipId: body.membershipId, note: body.note });
  }
}
