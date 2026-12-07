import { ApiProperty } from '@nestjs/swagger';
import type { ReportOpening } from '../models/monitoring-access.model';
import { MonitorPersonDto } from './monitoring-access.response.dto';

/** The report an officer opened, by its entity and year. */
export class OpenedReportDto {
  @ApiProperty({ description: 'The reporting entity the report is for.' })
  entityName: string;

  @ApiProperty({ type: 'integer', example: 2026 })
  fiscalYear: number;

  constructor(report: { readonly entityName: string; readonly fiscalYear: number }) {
    this.entityName = report.entityName;
    this.fiscalYear = report.fiscalYear;
  }
}

/**
 * One opening of the organization's report by an officer of a monitoring organization (task 246.1; FR-220 behaviour 3,
 * AC-2): which officer of which monitor opened which report, and when.
 */
export class ReportOpeningDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: 'integer', description: 'When the report was opened — epoch milliseconds.' })
  openedAt: number;

  @ApiProperty({ format: 'uuid' })
  monitorOrganizationId: string;

  @ApiProperty({ description: 'The monitoring organization’s name as it read when the report was opened.' })
  monitorName: string;

  @ApiProperty({
    type: MonitorPersonDto,
    nullable: true,
    description: 'The officer who opened it — null where that account no longer exists.',
  })
  officer: MonitorPersonDto | null;

  @ApiProperty({ format: 'uuid' })
  reportId: string;

  @ApiProperty({ type: OpenedReportDto, nullable: true, description: 'The report — null where it has since been deleted.' })
  report: OpenedReportDto | null;

  constructor(opening: ReportOpening) {
    this.id = opening.id;
    this.openedAt = opening.openedAt.getTime();
    this.monitorOrganizationId = opening.monitorOrganizationId;
    this.monitorName = opening.monitorName;
    this.officer = opening.officer === null ? null : new MonitorPersonDto(opening.officer);
    this.reportId = opening.reportId;
    this.report = opening.report === null ? null : new OpenedReportDto(opening.report);
  }
}
