import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsString, Matches, Max, Min } from 'class-validator';
import { Trim } from '@api/app/decorators/trim.decorator';
import { REPORT_SCOPE, type ReportScope } from '@api/modules/core/disclosure/models/report.model';

/** A report request's year, at the bounds a reporting period's year takes (FR-21), so any period's year may be asked. */
export const REQUEST_YEAR_MIN = 1900;
export const REQUEST_YEAR_MAX = 2200;

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/u;

/**
 * What a report request states (FR-221 behaviour 1, 4; task 247.1): a year, a scope and a due date. **The due date is a
 * day in Chișinău** (OQ-12; `architecture.md` §12.5.6's task-247 row (3)), so the wire carries the day alone and the
 * server records the zone with it.
 */
export class ReportTermsRequestDto {
  @ApiProperty({ minimum: REQUEST_YEAR_MIN, maximum: REQUEST_YEAR_MAX, example: 2026, description: 'The fiscal year asked for.' })
  @IsInt()
  @Min(REQUEST_YEAR_MIN)
  @Max(REQUEST_YEAR_MAX)
  fiscalYear!: number;

  @ApiProperty({ enum: Object.values(REPORT_SCOPE), description: 'Basic, or Basic with the Comprehensive Module.' })
  @IsIn(Object.values(REPORT_SCOPE))
  scope!: ReportScope;

  @ApiProperty({
    example: '2027-04-30',
    description: 'The day the report is due, in Chișinău (ISO 8601 calendar date). Not before today there.',
  })
  @Trim()
  @IsString()
  @Matches(CALENDAR_DATE)
  dueDate!: string;
}
