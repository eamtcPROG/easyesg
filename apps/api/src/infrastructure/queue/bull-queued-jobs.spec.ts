import type { Queue } from 'bullmq';
import { BullQueuedJobs } from './bull-queued-jobs';

const queueAnswering = (answers: Readonly<Record<string, number>>) => {
  const asked: string[] = [];
  const queue = {
    remove: (jobId: string) => {
      asked.push(jobId);
      return Promise.resolve(answers[jobId] ?? 1);
    },
  } as unknown as Queue;
  return { asked, jobs: new BullQueuedJobs(queue) };
};

describe('BullQueuedJobs (task 197)', () => {
  it('removes each job it is given', async () => {
    const { asked, jobs } = queueAnswering({});
    await jobs.forget({ jobIds: ['a/1', 'b/2'] });
    expect(asked).toEqual(['a/1', 'b/2']);
  });

  it('removes the rest of them and then throws where one is still running, so its own job retries', async () => {
    const { asked, jobs } = queueAnswering({ 'a/1': 0 });
    await expect(jobs.forget({ jobIds: ['a/1', 'b/2'] })).rejects.toThrow('1 of 2');
    expect(asked).toEqual(['a/1', 'b/2']);
  });
});
