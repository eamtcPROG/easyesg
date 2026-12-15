import type { JobState, Queue } from 'bullmq';
import { BullFinishedJobs } from './bull-finished-jobs';

/** A queue holding the jobs named, each in its state; `heldAtRemoval` are taken by a worker between the two calls. */
const queueHolding = (states: Readonly<Record<string, JobState>>, heldAtRemoval: readonly string[] = []) => {
  const removed: string[] = [];
  const queue = {
    getJobState: (jobId: string) => Promise.resolve(states[jobId] ?? 'unknown'),
    remove: (jobId: string) => {
      if (heldAtRemoval.includes(jobId)) return Promise.resolve(0);
      removed.push(jobId);
      return Promise.resolve(1);
    },
  } as unknown as Queue;
  return { queue, removed };
};

describe('BullFinishedJobs (task 279)', () => {
  it('removes a job that completed and one that failed, from whichever queue holds it, and names the failed', async () => {
    const outbox = queueHolding({ 'mail/1': 'completed', 'mail/2': 'failed' });
    const exports = queueHolding({ 'export/1': 'completed', 'export/2': 'failed' });

    await expect(
      new BullFinishedJobs(outbox.queue, exports.queue).forget({ jobIds: ['mail/1', 'mail/2', 'export/1', 'export/2'] }),
    ).resolves.toEqual({ failed: ['mail/2', 'export/2'], unfinished: [] });
    expect(outbox.removed).toEqual(['mail/1', 'mail/2']);
    expect(exports.removed).toEqual(['export/1', 'export/2']);
  });

  it.each<JobState>(['waiting', 'delayed', 'active', 'prioritized', 'waiting-children'])(
    'leaves a job that is %s, and answers it as unfinished',
    async (state) => {
      const outbox = queueHolding({ 'mail/1': state });
      const exports = queueHolding({ 'export/1': state });

      await expect(
        new BullFinishedJobs(outbox.queue, exports.queue).forget({ jobIds: ['mail/1', 'export/1'] }),
      ).resolves.toEqual({ failed: [], unfinished: ['mail/1', 'export/1'] });
      expect([...outbox.removed, ...exports.removed]).toEqual([]);
    },
  );

  it('answers nothing of a job neither queue holds, so its row may go', async () => {
    const empty = queueHolding({});

    await expect(new BullFinishedJobs(empty.queue, empty.queue).forget({ jobIds: ['mail/1'] })).resolves.toEqual({
      failed: [],
      unfinished: [],
    });
    expect(empty.removed).toEqual([]);
  });

  it('answers a failed job taken up again before it could be removed as unfinished, not as failed', async () => {
    const outbox = queueHolding({ 'mail/1': 'failed' }, ['mail/1']);

    await expect(
      new BullFinishedJobs(outbox.queue, queueHolding({}).queue).forget({ jobIds: ['mail/1'] }),
    ).resolves.toEqual({ failed: [], unfinished: ['mail/1'] });
  });
});
