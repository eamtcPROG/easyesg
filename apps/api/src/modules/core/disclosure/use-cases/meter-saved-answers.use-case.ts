import { METERED_ACTION, type MeteringStream } from '@api/contracts/metering.port';

export interface MeterSavedAnswersCommand {
  readonly reportId: string;
  /** The member who wrote, whose interface locale the events record (182/54). */
  readonly actorId: string | null;
  /** The modules the write stored an answer in, each once. */
  readonly modules: readonly string[];
}

/**
 * What a wizard write that stored something tells the stream (tasks 62.4, 62.5; FR-83 behaviour 2, FR-105;
 * `architecture.md` §12.5.6's task-62 row (1) and task-69 row (2)): the report's first value saved, where the average
 * completion time starts, and each module's first answer, where the funnel's row starts — metered though neither is a
 * billable-shaped action.
 *
 * **Recorded on every write that stores a value, and counted once**: the first value's event is keyed by the report
 * alone and a module's by the report and the module, and the stream appends a key it already holds as nothing, so the
 * first write's events are the ones kept and no write needs to ask whether it was the first. It runs on the write's own
 * transaction, so a write that rolls back meters nothing.
 */
export class MeterSavedAnswers {
  constructor(private readonly metering: MeteringStream) {}

  async execute(command: MeterSavedAnswersCommand): Promise<void> {
    const { reportId, actorId } = command;
    await this.metering.record({ action: METERED_ACTION.FIRST_VALUE_SAVED, subjectId: reportId, reportId, actorId });
    for (const moduleKey of command.modules) {
      await this.metering.record({
        action: METERED_ACTION.MODULE_REACHED,
        subjectId: `${reportId}/${moduleKey}`,
        reportId,
        actorId,
        moduleKey,
      });
    }
  }
}
