import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiListResponse, ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { RequiresRole } from '@api/modules/identity/membership/decorators/requires-role.decorator';
import { ACTING_ROLE, MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import {
  DisclosureModuleSummaryDto,
  DisclosureStepDto,
  WriteDerivationInputsRequestDto,
  WriteDisclosureValuesRequestDto,
} from '../dto/wizard-step.dto';
import { RemoveDisclosureRowRequestDto, RemoveDisclosureRowResponseDto } from '../dto/remove-row.dto';
import { FIELD_STANDINGS_LIMIT, FieldStandingDto } from '../dto/field-standing.dto';
import { WriteDerivationInputsResponseDto, WriteDisclosureValuesResponseDto } from '../dto/write-outcome.dto';
import { NO_SUCH_REPORT } from '../errors/report.errors';
import { WizardService } from '../services/wizard.service';

/**
 * `/api/v1/reports/:id/{modules,values}` — what S-07 reads and what its autosave writes (task 89) — and since task 235
 * `field-standings`, where S-33's *Apply this to your report* leads, read from the same steps.
 *
 * **Its own controller at the `reports` prefix**, on the precedent `InvitationsController` and
 * `InvitationBearerController` set (task 26.2) and `ComparativesController` followed: the URLs belong
 * to the report resource, and folding three wizard routes into `ReportsController` would put the
 * whole of FR-24 … FR-32's authoring surface beside four lines of report CRUD.
 *
 * **Two reads at different cadences, not one.** S-07's module list is persistent across every step
 * (UX-5) while a step's fields change with each; one route serving both would refetch 143 fields to
 * move the nav, and a wizard that refetches the whole taxonomy per step is the shape NFR-38's
 * autosave budget cannot afford.
 *
 * **Reads admit every member and the write admits the editor**, matching `ReportsController`'s own
 * split for its stated reason: FR-25 gives a view-only member the same entries, and FR-26 grants the
 * editable session on edit rights rather than on a role.
 *
 * **Recorded deferral: no entitlement gate until task 54**, like its neighbours.
 */
@ApiTags('report')
@Controller('reports')
export class WizardController {
  constructor(private readonly wizard: WizardService) {}

  @Get(':id/modules')
  @RequiresRole(
    MEMBERSHIP_ROLE.EDITOR,
    MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
    MEMBERSHIP_ROLE.VIEWER,
    ACTING_ROLE.MONITOR,
  )
  @ApiOperation({
    summary: "The report's modules, with how much of each is answered",
    description:
      "S-07's persistent module list (UX-5). Resolved from the report's OWN pinned taxonomy " +
      'version, never the newest registered (DR-4).',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiListResponse(DisclosureModuleSummaryDto, {
    status: 200,
    description: "The modules the pinned version carries, in the standard's order.",
  })
  @ApiResponse({ status: 404, description: NO_SUCH_REPORT })
  async modules(@Param('id', ParseUUIDPipe) reportId: string): Promise<DisclosureModuleSummaryDto[]> {
    const summaries = await this.wizard.modules({ reportId });
    return summaries.map((summary) => new DisclosureModuleSummaryDto(summary));
  }

  @Get(':id/field-standings')
  @RequiresRole(
    MEMBERSHIP_ROLE.EDITOR,
    MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
    MEMBERSHIP_ROLE.VIEWER,
    ACTING_ROLE.MONITOR,
  )
  @ApiOperation({
    summary: 'Where some fields stand in the report',
    description:
      'Task 235: for each element asked that the report presents, the module whose wizard step presents it, the first ' +
      'row the step draws for it and whether it is answered — read from the steps as S-07 reads them, in the ' +
      "report's own pinned taxonomy version (DR-4). An element that version lacks, the report's scope does not ask or " +
      'FR-28 rules out is not answered at all.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiQuery({
    name: 'elements',
    required: true,
    description: `Comma-separated element keys, answered in the order given; at most ${FIELD_STANDINGS_LIMIT}, the rest ignored.`,
  })
  @ApiListResponse(FieldStandingDto, { status: 200, description: 'The fields the report presents, in the order asked.' })
  @ApiResponse({ status: 404, description: NO_SUCH_REPORT })
  async fieldStandings(
    @Param('id', ParseUUIDPipe) reportId: string,
    @Query('elements') elements: unknown,
  ): Promise<FieldStandingDto[]> {
    const standings = await this.wizard.fieldStandings({ reportId, elements });
    return standings.map((standing) => new FieldStandingDto(standing));
  }

  @Get(':id/modules/:module')
  @RequiresRole(
    MEMBERSHIP_ROLE.EDITOR,
    MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
    MEMBERSHIP_ROLE.VIEWER,
    ACTING_ROLE.MONITOR,
  )
  @ApiOperation({
    summary: 'One wizard step: the module\'s fields, with their values',
    description:
      'Taxonomy shape, resolved label with its standing (NFR-24), and the stored value, joined ' +
      'server-side because only this tier holds all three.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'module', example: 'B8' })
  @ApiObjectResponse(DisclosureStepDto, { status: 200, description: 'The step.' })
  @ApiResponse({
    status: 404,
    description: `${NO_SUCH_REPORT} Also a module the report's pinned taxonomy version does not carry.`,
  })
  @ApiResponse({
    status: 409,
    description:
      'A Comprehensive module on a report whose scope is Basic (FR-177): it is not served until the scope asks it. ' +
      'Answers given before the scope was lowered are kept, and served again once it is raised.',
  })
  async step(
    @Param('id', ParseUUIDPipe) reportId: string,
    @Param('module') module: string,
  ): Promise<DisclosureStepDto> {
    return new DisclosureStepDto(await this.wizard.step({ reportId, module }));
  }

  @Put(':id/values')
  @RequiresRole(MEMBERSHIP_ROLE.EDITOR, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Persist one or more field values (autosave)',
    description:
      'FR-37 persists on blur or step change, so this takes one value or a queue flush. An upsert ' +
      'on the natural key, so FR-38\'s retry writes the same row rather than a second one. Refused ' +
      "while the report's period is locked (FR-22), by the database as well as by the use case.",
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiObjectResponse(WriteDisclosureValuesResponseDto, {
    status: 200,
    description:
      'What was durably committed — UX-36 acknowledges the commit, not local state — and each value refused for its ' +
      'own sake, the rest having been stored (task 218).',
  })
  @ApiResponse({
    status: 400,
    description:
      'Nothing was stored, every value being refused, as the first is — a field the pinned version does not name; a ' +
      'member its axes do not admit; a derived figure; a value marked not available with no reason (or a blank one), ' +
      'or a reason on any other state; a unit outside the element’s admitted list. The document lists each in `refused`.',
  })
  @ApiResponse({ status: 404, description: NO_SUCH_REPORT })
  @ApiResponse({
    status: 409,
    description:
      'The reporting period is locked (FR-22), with no `refused` — or, listing them in `refused`, nothing was stored ' +
      'and the first value was refused for the report’s state: a figure the calculator computed, whose replacement is ' +
      'the override route; a Comprehensive element on a Basic report (FR-177); or B1’s basis for preparation naming ' +
      'an option the report’s scope does not, the scope being changed on the report itself (FR-27).',
  })
  async write(
    @Param('id', ParseUUIDPipe) reportId: string,
    @Body() body: WriteDisclosureValuesRequestDto,
  ): Promise<WriteDisclosureValuesResponseDto> {
    const written = await this.wizard.write({
      reportId,
      values: body.values.map((value) => ({
        elementKey: value.elementKey,
        dimensionKey: value.dimensionKey ?? '',
        ordinal: value.ordinal ?? 0,
        contents: {
          valueNumeric: value.valueNumeric ?? null,
          valueText: value.valueText ?? null,
          valueBoolean: value.valueBoolean ?? null,
          valueDate: value.valueDate ?? null,
          unitCode: value.unitCode ?? null,
          state: value.state,
          notAvailableReason: value.notAvailableReason ?? null,
          carriedForward: value.carriedForward ?? false,
        },
      })),
    });
    return new WriteDisclosureValuesResponseDto(written);
  }
  @Post(':id/rows/removal')
  @HttpCode(200)
  @RequiresRole(MEMBERSHIP_ROLE.EDITOR, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Remove one row of a list — a site, a subsidiary, a material, a pollutant, a kind of waste, a country',
    description:
      'Empties every field the row holds, on every step that asks about it: a site’s area goes with its address. A row ' +
      'the company record gave stays removed from this report, and the record is not changed (D-2). The report’s change ' +
      'history keeps what was there. A row already gone answers 200 with nothing stored, so a retry is safe.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiObjectResponse(RemoveDisclosureRowResponseDto, { status: 200, description: 'What the removal emptied, and each figure it moved.' })
  @ApiResponse({
    status: 400,
    description: 'The version this report pins has no such list, or its rows are fixed by the standard, or are named the other way.',
  })
  @ApiResponse({ status: 404, description: NO_SUCH_REPORT })
  @ApiResponse({
    status: 409,
    description:
      'Invoice lines still belong to the site (FR-33), the reporting period is locked (FR-22), or the entity is archived.',
  })
  async removeRow(
    @Param('id', ParseUUIDPipe) reportId: string,
    @Body() body: RemoveDisclosureRowRequestDto,
  ): Promise<RemoveDisclosureRowResponseDto> {
    const { axis, ordinal, member } = body;
    return new RemoveDisclosureRowResponseDto(await this.wizard.removeRow({ reportId, row: { axis, ordinal, member } }));
  }

  @Put(':id/derivation-inputs')
  @RequiresRole(MEMBERSHIP_ROLE.EDITOR, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR)
  @ApiOperation({
    summary: 'Persist the values a derived figure is computed from',
    description:
      "EFRAG's Digital Template computes several Basic-module figures rather than asking for them, " +
      'and some of what those formulas read carries no taxonomy ' +
      'element (UC-26, UC-27; §7.3). This writes those values and recomputes whatever they feed. ' +
      'Sending null for a value clears it, restoring the published offer. Refused while the ' +
      "report's period is locked (FR-22), by the database as well as by the use case.",
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiObjectResponse(WriteDerivationInputsResponseDto, {
    status: 200,
    description:
      'Stored, and the figures they feed recomputed — with each input refused for its own sake, the rest having been ' +
      'stored (task 218).',
  })
  @ApiResponse({
    status: 400,
    description: 'Nothing was stored: every input is one no registered derivation reads. The document lists each in `refused`.',
  })
  @ApiResponse({ status: 404, description: NO_SUCH_REPORT })
  @ApiResponse({ status: 409, description: 'The reporting period is locked (FR-22).' })
  async writeDerivationInputs(
    @Param('id', ParseUUIDPipe) reportId: string,
    @Body() body: WriteDerivationInputsRequestDto,
  ): Promise<WriteDerivationInputsResponseDto> {
    const written = await this.wizard.writeDerivationInputs({
      reportId,
      inputs: body.values.map((value) => ({
        inputKey: value.inputKey,
        valueNumeric: value.valueNumeric ?? null,
      })),
    });
    return new WriteDerivationInputsResponseDto(written);
  }

}
