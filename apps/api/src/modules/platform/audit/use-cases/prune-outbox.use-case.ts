import type { FinishedJobs } from '@api/contracts/finished-jobs.port';
import { OUTBOX_PRUNE_BATCH } from '../constants/outbox-prune.constants';
import type { OutboxPruneStore } from '../interfaces/outbox-prune-store.interface';
import type { OutboxPruneNight } from '../models/outbox-prune.model';

/**
 * The night's prune of what the outbox has sent (task 279; OQ-54, §12.5.7; §12.5.6's task-279 row): each dispatched row
 * past its retention goes with the job it became, and the address and link token both held go with them.
 *
 * **The job first, then its row.** A night that stops between the two leaves a row whose job is gone, which the next
 * night finds and deletes. The other order would leave a job no row names, and an erasure finds a person's jobs by the
 * rows written to them (task 197).
 *
 * **A row whose job is not done stays, with its job**, and is met again the next night: a worker that was down for the
 * whole period must not lose the work it has not yet done. The read moves past such a row rather than stopping at it.
 */
export class PruneOutbox {
  constructor(
    private readonly store: OutboxPruneStore,
    private readonly jobs: FinishedJobs,
  ) {}

  async execute(): Promise<OutboxPruneNight> {
    let pruned = 0;
    let kept = 0;
    const failures = new Map<string, number>();

    let after: string | null = null;
    for (;;) {
      const past = await this.store.past({ after, limit: OUTBOX_PRUNE_BATCH });
      const last = past.at(-1);
      if (last === undefined) break;

      const { failed, unfinished } = await this.jobs.forget({ jobIds: past.map((event) => event.jobId) });
      const [failedIds, unfinishedIds] = [new Set(failed), new Set(unfinished)];
      for (const { eventType } of past.filter((event) => failedIds.has(event.jobId))) {
        failures.set(eventType, (failures.get(eventType) ?? 0) + 1);
      }

      const done = past.filter((event) => !unfinishedIds.has(event.jobId));
      if (done.length > 0) pruned += await this.store.prune({ ids: done.map((event) => event.id) });
      kept += past.length - done.length;
      after = last.id;
    }

    return { pruned, kept, failed: [...failures].map(([eventType, count]) => ({ eventType, count })) };
  }
}
