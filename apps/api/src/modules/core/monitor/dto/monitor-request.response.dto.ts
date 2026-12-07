import { ApiProperty } from '@nestjs/swagger';
import { MONITOR_REQUEST_OUTCOME, type MonitorRequestOutcome } from '../models/monitor-relationship.model';

/** What adding a client did (FR-215 behaviour 5; §12.5.6's task-245 row (5)). */
export class MonitorRequestResponseDto {
  @ApiProperty({
    enum: Object.values(MONITOR_REQUEST_OUTCOME),
    description: 'requested — the request reached the company; invited — it waits, and the address was invited to register.',
  })
  outcome: MonitorRequestOutcome;

  constructor(outcome: MonitorRequestOutcome) {
    this.outcome = outcome;
  }
}
