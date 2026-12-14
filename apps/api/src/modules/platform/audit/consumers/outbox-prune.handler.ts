import { Injectable, Logger } from '@nestjs/common';
import { HandlesJob, occurredAtMicrosOf, type JobContext, type JobHandler } from '@api/infrastructure/queue/job-handler';
import { RunsDaily } from '@api/infrastructure/schedule/runs-daily';
import { OUTBOX_PRUNE, OUTBOX_PRUNE_SLOT } from '../constants/outbox-prune.constants';
import { PruneOutbox } from '../use-cases/prune-outbox.use-case';

/**
 * The night's prune of the outbox's dispatched rows and their finished jobs, on the worker, from the outbox row
 * `ScheduleTicker` writes at its slot (task 279; §12.5.6's task-279 row) — `PartitionUpkeepHandler`'s shape.
 *
 * **The slot's moment is read, and only for the log**; what is past keeping is the database's to say. **Jobs that had
 * failed are warned of by kind and number** (row (3)): until they go they are the one sign that a message was never
 * accepted, so the log keeps that much of them, and neither an address nor a job's id (NFR-30).
 */
@Injectable()
@HandlesJob(OUTBOX_PRUNE)
@RunsDaily(OUTBOX_PRUNE_SLOT)
export class OutboxPruneHandler implements JobHandler {
  private readonly logger = new Logger(OutboxPruneHandler.name);

  constructor(private readonly prune: PruneOutbox) {}

  async handle(payload: Record<string, unknown>, context: JobContext): Promise<void> {
    const slot = new Date(Math.floor(occurredAtMicrosOf(payload, context.jobName) / 1000));
    const night = await this.prune.execute();
    this.logger.log(
      `Deleted ${night.pruned} dispatched event(s) past their thirty days, with their jobs, for the slot of ${slot.toISOString()}`,
    );
    if (night.failed.length > 0) {
      this.logger.warn(
        `Among them, jobs that had failed and were never done: ${night.failed.map(({ eventType, count }) => `${eventType} ×${count}`).join(', ')}`,
      );
    }
    if (night.kept > 0) {
      this.logger.warn(`${night.kept} event(s) past their thirty days are kept: their jobs are still to be done`);
    }
  }
}
