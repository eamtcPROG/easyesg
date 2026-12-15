import type { FinishedJobs } from '@api/contracts/finished-jobs.port';
import { OUTBOX_PRUNE_BATCH } from '../constants/outbox-prune.constants';
import type { OutboxPruneStore } from '../interfaces/outbox-prune-store.interface';
import type { DispatchedEvent } from '../models/outbox-prune.model';
import { PruneOutbox } from './prune-outbox.use-case';

/** The night's order, and what it leaves (task 279): a job first, then its row, and neither where the job is not done. */
describe('PruneOutbox (task 279)', () => {
  const event = (n: number, eventType = 'notification.raised'): DispatchedEvent => ({
    id: `row-${String(n).padStart(4, '0')}`,
    jobId: `job-${n}`,
    eventType,
  });

  const build = (input: {
    readonly rows: readonly DispatchedEvent[];
    readonly failed?: readonly string[];
    readonly unfinished?: readonly string[];
    readonly prune?: () => Promise<number>;
  }) => {
    const calls: string[] = [];
    let rows = [...input.rows];
    const store: OutboxPruneStore = {
      past: ({ after, limit }) => Promise.resolve(rows.filter((row) => after === null || row.id > after).slice(0, limit)),
      prune: ({ ids }) => {
        calls.push(`rows ${ids.length}`);
        if (input.prune) return input.prune();
        rows = rows.filter((row) => !ids.includes(row.id));
        return Promise.resolve(ids.length);
      },
    };
    const within = (named: readonly string[] | undefined, jobIds: readonly string[]) =>
      (named ?? []).filter((jobId) => jobIds.includes(jobId));
    const jobs: FinishedJobs = {
      forget: ({ jobIds }) => {
        calls.push(`jobs ${jobIds.length}`);
        return Promise.resolve({
          failed: within(input.failed, jobIds),
          unfinished: within(input.unfinished, jobIds),
        });
      },
    };
    return { useCase: new PruneOutbox(store, jobs), calls, left: () => rows.map((row) => row.id) };
  };

  it('removes each job before the row it came from', async () => {
    const { useCase, calls, left } = build({ rows: [event(1), event(2)] });

    await expect(useCase.execute()).resolves.toEqual({ pruned: 2, kept: 0, failed: [] });
    expect(calls).toEqual(['jobs 2', 'rows 2']);
    expect(left()).toEqual([]);
  });

  it('keeps a row whose job is not done, and reaches the ones after it', async () => {
    const { useCase, left } = build({ rows: [event(1), event(2), event(3)], unfinished: ['job-1'] });

    await expect(useCase.execute()).resolves.toEqual({ pruned: 2, kept: 1, failed: [] });
    expect(left()).toEqual(['row-0001']);
  });

  it('works through more than one batch, and ends on a batch it kept whole', async () => {
    const rows = Array.from({ length: OUTBOX_PRUNE_BATCH + 2 }, (_, n) => event(n));
    const { useCase, calls, left } = build({
      rows,
      unfinished: rows.slice(0, OUTBOX_PRUNE_BATCH).map((row) => row.jobId),
    });

    await expect(useCase.execute()).resolves.toEqual({ pruned: 2, kept: OUTBOX_PRUNE_BATCH, failed: [] });
    expect(calls).toEqual([`jobs ${OUTBOX_PRUNE_BATCH}`, 'jobs 2', 'rows 2']);
    expect(left()).toHaveLength(OUTBOX_PRUNE_BATCH);
  });

  it('counts the failed ones it removed by kind, and removes them with the rest', async () => {
    const { useCase, left } = build({
      rows: [event(1, 'identity.invitation.issued'), event(2), event(3, 'identity.invitation.issued'), event(4)],
      failed: ['job-1', 'job-3', 'job-4'],
    });

    await expect(useCase.execute()).resolves.toEqual({
      pruned: 4,
      kept: 0,
      failed: [
        { eventType: 'identity.invitation.issued', count: 2 },
        { eventType: 'notification.raised', count: 1 },
      ],
    });
    expect(left()).toEqual([]);
  });

  it('asks nothing of the queue on a night with nothing past keeping', async () => {
    const { useCase, calls } = build({ rows: [] });

    await expect(useCase.execute()).resolves.toEqual({ pruned: 0, kept: 0, failed: [] });
    expect(calls).toEqual([]);
  });

  it('fails with a deletion that fails, so the queue retries the night', async () => {
    const { useCase } = build({ rows: [event(1)], prune: () => Promise.reject(new Error('terminating connection')) });

    await expect(useCase.execute()).rejects.toThrow(/terminating connection/);
  });
});
