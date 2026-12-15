import { ApiProperty } from '@nestjs/swagger';
import { REPORT_SCOPE, type ReportScope } from '@api/modules/core/disclosure/models/report.model';
import { LegalDateDto } from '@api/modules/core/period/dto/reporting-period.dto';
import type { ReportRequest } from '../models/report-request.model';

/**
 * A report request as the monitor reads it (task 247.1; FR-221; S-46). **It says whether a report is named and when,
 * and nothing of the report** (`architecture.md` §12.5.6's task-247 row (e)). Instants are epoch milliseconds.
 */
export class ReportRequestResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid', description: 'The relationship the request was asked under.' })
  relationshipId: string;

  @ApiProperty({ format: 'uuid', description: 'The company asked.' })
  clientOrganizationId: string;

  @ApiProperty({ description: 'The company’s name as the relationship holds it.' })
  clientName: string;

  @ApiProperty({ type: 'integer' })
  fiscalYear: number;

  @ApiProperty({ enum: Object.values(REPORT_SCOPE) })
  scope: ReportScope;

  @ApiProperty({ type: LegalDateDto, description: 'The day the report is due, in Chișinău.' })
  dueDate: LegalDateDto;

  @ApiProperty({ type: 'integer', description: 'When it was asked — epoch milliseconds.' })
  requestedAt: number;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'When the company named a report in answer — epoch milliseconds; null while it awaits an answer.',
  })
  namedAt: number | null;

  constructor(request: ReportRequest) {
    this.id = request.id;
    this.relationshipId = request.relationshipId;
    this.clientOrganizationId = request.clientOrganizationId;
    this.clientName = request.clientName;
    this.fiscalYear = request.fiscalYear;
    this.scope = request.scope;
    this.dueDate = { ...request.dueDate };
    this.requestedAt = request.requestedAt.getTime();
    this.namedAt = request.named === null ? null : request.named.namedAt.getTime();
  }
}
