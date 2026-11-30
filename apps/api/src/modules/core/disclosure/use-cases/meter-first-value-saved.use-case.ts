import { METERED_ACTION, type MeteringStream } from '@api/contracts/metering.port';

export interface MeterFirstValueSavedCommand {
  readonly reportId: string;
  /** The member who wrote, whose interface locale the event records (182/54). */
  readonly actorId: string | null;
}

/**
 * UC-83's first value saved on a report (task 62.4; FR-83 behaviour 2, FR-105; `architecture.md` §12.5.6's task-62
 * row (1)) — where the average completion time starts, metered though it is not a billable-shaped action.
 *
 * **Recorded on every write that stores a value, and counted once**: the event is keyed by the report alone, and the
 * stream appends a key it already holds as nothing, so the first write's event is the one kept and no write needs to
 * ask whether it was the first. It runs on the write's own transaction, so a write that rolls back meters nothing.
 */
export class MeterFirstValueSaved {
  constructor(private readonly metering: MeteringStream) {}

  execute(command: MeterFirstValueSavedCommand): Promise<void> {
    return this.metering.record({
      action: METERED_ACTION.FIRST_VALUE_SAVED,
      subjectId: command.reportId,
      reportId: command.reportId,
      actorId: command.actorId,
    });
  }
}
