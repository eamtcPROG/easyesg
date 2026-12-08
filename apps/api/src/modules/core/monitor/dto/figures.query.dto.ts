import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { SHARED_REPORT_STATE, type SharedReportState } from '../models/shared-copy.model';

const YEAR = /^\d{4}$/;
/** Enough for every numeric element of the taxonomy and its members, comma-separated; the rest of a longer list is refused. */
export const FIGURE_COLUMNS_QUERY_MAX = 4096;
/** A name typed into S-48's search — a company's name is never longer. */
export const FIGURE_SEARCH_MAX = 200;

/**
 * S-48's view (task 250.2; §12.5.6's task-250 row (3), (4)), each part optional and all of it in the address (UX-4): the
 * year, the columns chosen, and the two filters. **The year and the columns are text on the wire**, as the field
 * standings' `elements` are: a column the reader may not see or that does not exist is dropped by the read, never refused.
 */
export class FiguresQueryDto {
  @ApiPropertyOptional({ example: '2026', description: 'The fiscal year shown; the newest year a report is shared for by default.' })
  @IsOptional()
  @Matches(YEAR)
  year?: string;

  @ApiPropertyOptional({
    example: 'TotalEnergyConsumption,EnergyConsumptionFromFuels~RenewableEnergyMember',
    description:
      'The columns, comma-separated and in the order shown: an element, or an element and one of its members joined ' +
      'by `~`. Unknown ones are dropped; none means the seven defaults.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(FIGURE_COLUMNS_QUERY_MAX)
  columns?: string;

  @ApiPropertyOptional({ enum: Object.values(SHARED_REPORT_STATE), description: 'Only rows whose figures come from a draft, or a filed report.' })
  @IsOptional()
  @IsIn(Object.values(SHARED_REPORT_STATE))
  from?: SharedReportState;

  @ApiPropertyOptional({ description: 'Only clients whose name holds these words, matched as every search is.' })
  @IsOptional()
  @IsString()
  @MaxLength(FIGURE_SEARCH_MAX)
  q?: string;
}
