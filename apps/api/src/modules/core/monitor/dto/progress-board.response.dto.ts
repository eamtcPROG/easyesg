import { ApiProperty } from '@nestjs/swagger';
import { LegalDateDto } from '@api/modules/core/period/dto/reporting-period.dto';
import {
  PROGRESS_STATE,
  PROGRESS_STATES,
  type ProgressBoard,
  type ProgressEntry,
  type ProgressState,
} from '../models/portfolio.model';
import { SHARED_REPORT_STATE, type SharedReportState } from '../models/shared-copy.model';
import { ReportRequestResponseDto } from './report-request.response.dto';

/** One row of S-47 (task 250.1; FR-223): the request as S-46 reads it, its place, and the completion with its source. */
export class ProgressEntryDto {
  @ApiProperty({ type: ReportRequestResponseDto })
  request: ReportRequestResponseDto;

  @ApiProperty({ enum: PROGRESS_STATES, description: 'Exactly one place on the board.' })
  state: ProgressState;

  @ApiProperty({ type: 'integer', nullable: true, description: 'The whole percent complete; null where nothing is shared or never validated.' })
  completionPercent: number | null;

  @ApiProperty({
    enum: Object.values(SHARED_REPORT_STATE),
    nullable: true,
    description: 'Whether the percent is read from a draft or a filed report; null beside no percent.',
  })
  figuresFrom: SharedReportState | null;

  @ApiProperty({ type: LegalDateDto, nullable: true, description: 'The day the report was marked filed, or null.' })
  filedOn: LegalDateDto | null;

  constructor(entry: ProgressEntry) {
    this.request = new ReportRequestResponseDto(entry.request);
    this.state = entry.state;
    this.completionPercent = entry.completionPercent;
    this.figuresFrom = entry.figuresFrom;
    this.filedOn = entry.filedOn === null ? null : { ...entry.filedOn };
  }
}

/** How many of the board's rows are in each place (FR-223 behaviour 3) — the rows the reader sees, an officer's own. */
export class ProgressCountsDto {
  @ApiProperty({ type: 'integer' })
  [PROGRESS_STATE.AWAITING_ANSWER]: number;

  @ApiProperty({ type: 'integer' })
  [PROGRESS_STATE.NOT_STARTED]: number;

  @ApiProperty({ type: 'integer' })
  [PROGRESS_STATE.IN_PROGRESS]: number;

  @ApiProperty({ type: 'integer' })
  [PROGRESS_STATE.FILED]: number;

  @ApiProperty({ type: 'integer' })
  [PROGRESS_STATE.OVERDUE]: number;

  constructor(counts: ProgressBoard['counts']) {
    for (const state of PROGRESS_STATES) this[state] = counts[state];
  }
}

/** S-47's board (task 250.1; FR-223; UC-228): its rows, soonest due first, and the counts of them. */
export class ProgressBoardResponseDto {
  @ApiProperty({ type: [ProgressEntryDto] })
  entries: ProgressEntryDto[];

  @ApiProperty({ type: ProgressCountsDto })
  counts: ProgressCountsDto;

  constructor(board: ProgressBoard) {
    this.entries = board.entries.map((entry) => new ProgressEntryDto(entry));
    this.counts = new ProgressCountsDto(board.counts);
  }
}
