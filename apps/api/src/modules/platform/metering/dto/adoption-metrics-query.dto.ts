import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { LOCALES } from '@easyesg/i18n';

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A-06's filters (task 69; §12.5.6's task-69 row (5), (7)), each optional. The period's two ends go together or not at
 * all — the use case judges that, and a start after the end — and a plan or a legal form is a key the read's own
 * `options` offer; one nobody in the period has matches nothing, rather than being refused.
 */
export class AdoptionMetricsQueryDto {
  @ApiPropertyOptional({ example: '2026-09-02', description: 'The first day, `YYYY-MM-DD`, in Chișinău. With `to`, or neither.' })
  @IsOptional()
  @Matches(CALENDAR_DATE)
  from?: string;

  @ApiPropertyOptional({ example: '2026-11-30', description: 'The last day, included. With `from`, or neither.' })
  @IsOptional()
  @Matches(CALENDAR_DATE)
  to?: string;

  @ApiPropertyOptional({ example: 'none', description: 'Only organizations on this plan — `none` while billing answers none.' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  plan?: string;

  @ApiPropertyOptional({ enum: LOCALES, description: 'Only events made in this interface language.' })
  @IsOptional()
  @IsIn(LOCALES)
  locale?: string;

  @ApiPropertyOptional({ example: 'srl', description: 'Only events recording this legal form.' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  legalForm?: string;
}
