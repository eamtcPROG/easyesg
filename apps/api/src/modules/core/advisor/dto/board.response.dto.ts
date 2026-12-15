import { ApiProperty } from '@nestjs/swagger';
import { LegalDateDto } from '@api/modules/core/period/dto/reporting-period.dto';
import { COMPLETION_STATUS, type CompletionStatus } from '@api/modules/core/validation/models/roll-up.model';
import { BOARD_CLIENT_OUTCOME, type BoardClient, type BoardClientOutcome, type BoardRow } from '../models/board.model';

/** One open period of a granted entity on S-42 (task 118.3; FR-200) — the board's figures, and nothing of the report's. */
export class BoardRowDto {
  @ApiProperty({ format: 'uuid' })
  entityId: string;

  @ApiProperty()
  entityName: string;

  @ApiProperty({ format: 'uuid' })
  periodId: string;

  @ApiProperty({ type: 'integer' })
  fiscalYear: number;

  @ApiProperty({ type: LegalDateDto })
  periodStart: LegalDateDto;

  @ApiProperty({ type: LegalDateDto })
  periodEnd: LegalDateDto;

  @ApiProperty({ type: LegalDateDto, nullable: true, description: 'The period’s due date; null where none is set.' })
  dueDate: LegalDateDto | null;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'Whole days to the due date in its own zone — 0 on the day, negative once overdue; null with no due date.',
  })
  daysRemaining: number | null;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    description:
      'Resolved and reasoned fields over all fields of the last validation, rounded down to a whole percent; null ' +
      'where the period has no report or it was never validated.',
  })
  completionPercent: number | null;

  @ApiProperty({ enum: Object.values(COMPLETION_STATUS), description: 'The last validation’s state.' })
  validation: CompletionStatus;

  constructor(row: BoardRow) {
    this.entityId = row.entityId;
    this.entityName = row.entityName;
    this.periodId = row.periodId;
    this.fiscalYear = row.fiscalYear;
    this.periodStart = { ...row.periodStart };
    this.periodEnd = { ...row.periodEnd };
    this.dueDate = row.dueDate === null ? null : { ...row.dueDate };
    this.daysRemaining = row.daysRemaining;
    this.completionPercent = row.completionPercent;
    this.validation = row.validation;
  }
}

/** One client on S-42: its rows, or that they could not be read (the board's *partial* state). */
export class BoardClientDto {
  @ApiProperty({ format: 'uuid' })
  relationshipId: string;

  @ApiProperty({ format: 'uuid' })
  clientOrganizationId: string;

  @ApiProperty({ type: String, nullable: true, description: 'The client’s name as the relationship copies it.' })
  clientName: string | null;

  @ApiProperty({
    enum: Object.values(BOARD_CLIENT_OUTCOME),
    description: 'Whether the client’s rows were read; unavailable names the client and nothing else.',
  })
  outcome: BoardClientOutcome;

  @ApiProperty({
    type: [BoardRowDto],
    description: 'Its open periods — empty for a grant covering no entity, and for an unavailable read.',
  })
  rows: BoardRowDto[];

  constructor(client: BoardClient) {
    this.relationshipId = client.relationshipId;
    this.clientOrganizationId = client.clientOrganizationId;
    this.clientName = client.clientName;
    this.outcome = client.outcome;
    this.rows = client.rows.map((row) => new BoardRowDto(row));
  }
}
