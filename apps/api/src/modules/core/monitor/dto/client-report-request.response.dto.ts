import { ApiProperty } from '@nestjs/swagger';
import { REPORT_SCOPE, type ReportScope } from '@api/modules/core/disclosure/models/report.model';
import { LegalDateDto } from '@api/modules/core/period/dto/reporting-period.dto';
import type { ClientReport, ClientReportRequest, ReportRequest } from '../models/report-request.model';

/** One of the company's reports, as the naming dialogue lists it (task 247.2). */
export class ClientReportDto {
  @ApiProperty({ format: 'uuid' })
  reportId: string;

  @ApiProperty({ description: 'The company the report is of.' })
  entityName: string;

  @ApiProperty({ type: 'integer' })
  fiscalYear: number;

  @ApiProperty({ enum: Object.values(REPORT_SCOPE) })
  scope: ReportScope;

  constructor(report: ClientReport) {
    this.reportId = report.reportId;
    this.entityName = report.entityName;
    this.fiscalYear = report.fiscalYear;
    this.scope = report.scope;
  }
}

/**
 * A report request as the company reads it, after naming or un-naming (task 247.1; FR-222). Instants are epoch
 * milliseconds.
 */
export class ReportRequestNamingDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: 'integer' })
  fiscalYear: number;

  @ApiProperty({ enum: Object.values(REPORT_SCOPE) })
  scope: ReportScope;

  @ApiProperty({ type: LegalDateDto, description: 'The day the report is due, in Chișinău.' })
  dueDate: LegalDateDto;

  @ApiProperty({ type: 'integer', description: 'When the organization asked — epoch milliseconds.' })
  requestedAt: number;

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'The report named in answer; null for none.' })
  namedReportId: string | null;

  @ApiProperty({ type: 'integer', nullable: true, description: 'When it was named — epoch milliseconds; null for none.' })
  namedAt: number | null;

  constructor(request: ReportRequest) {
    this.id = request.id;
    this.fiscalYear = request.fiscalYear;
    this.scope = request.scope;
    this.dueDate = { ...request.dueDate };
    this.requestedAt = request.requestedAt.getTime();
    this.namedReportId = request.named?.reportId ?? null;
    this.namedAt = request.named === null ? null : request.named.namedAt.getTime();
  }
}

/**
 * One open request on S-16's *Monitoring access* region (task 247.2; FR-222; `architecture.md` §12.5.6's task-247 row
 * (4)): what was asked, the report named, and the company's reports that answer it — the naming dialogue's choices.
 */
export class ClientReportRequestDto extends ReportRequestNamingDto {
  @ApiProperty({ type: ClientReportDto, nullable: true, description: 'The report named in answer; null while none is.' })
  namedReport: ClientReportDto | null;

  @ApiProperty({
    type: [ClientReportDto],
    description: 'The company’s reports that answer the request — of its year, at its scope or wider — latest first.',
  })
  answering: ClientReportDto[];

  constructor(entry: ClientReportRequest) {
    super(entry.request);
    this.namedReport = entry.namedReport === null ? null : new ClientReportDto(entry.namedReport);
    this.answering = entry.answering.map((report) => new ClientReportDto(report));
  }
}
