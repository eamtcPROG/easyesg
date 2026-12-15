import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { JobState, Queue } from 'bullmq';
import type { FinishedJobs, ForgottenJobs } from '@api/contracts/finished-jobs.port';
import { EXPORT_QUEUE, OUTBOX_QUEUE } from './queue.constants';

/** What became of one job, as this adapter sorts BullMQ's states. */
const JOB_END = { GONE: 'gone', DONE: 'done', FAILED: 'failed', UNFINISHED: 'unfinished' } as const;
type JobEnd = (typeof JOB_END)[keyof typeof JOB_END];

/** BullMQ's two ends, and its answer for a job it does not hold. A job in any other state is still to run. */
const ENDS: Partial<Record<JobState | 'unknown', JobEnd>> = {
  completed: JOB_END.DONE,
  failed: JOB_END.FAILED,
  unknown: JOB_END.GONE,
};

/** What `Queue.remove` answers for a job a worker holds. */
const STILL_RUNNING = 0;

/**
 * `FINISHED_JOBS` over both queues (task 279). **Both are asked for every id**, since an outbox row does not say which
 * queue it went to and a handler may have moved between them since.
 *
 * `Queue.clean` removes by the moment a job finished, across the queue, and is not used: the row and its job are kept
 * and removed together, so it is the row's dispatch that dates the two, and a job outliving its row is one that an
 * erasure could no longer find by the address it was written to (task 197).
 */
@Injectable()
export class BullFinishedJobs implements FinishedJobs {
  constructor(
    @InjectQueue(OUTBOX_QUEUE) private readonly outboxQueue: Queue,
    @InjectQueue(EXPORT_QUEUE) private readonly exportQueue: Queue,
  ) {}

  async forget({ jobIds }: { readonly jobIds: readonly string[] }): Promise<ForgottenJobs> {
    const found = await Promise.all(
      jobIds.map(async (jobId) => ({
        jobId,
        ends: await Promise.all([this.outboxQueue, this.exportQueue].map((queue) => this.forgetFrom({ queue, jobId }))),
      })),
    );
    const endingIn = (end: JobEnd) => found.filter(({ ends }) => ends.includes(end)).map(({ jobId }) => jobId);
    return { failed: endingIn(JOB_END.FAILED), unfinished: endingIn(JOB_END.UNFINISHED) };
  }

  private async forgetFrom({ queue, jobId }: { readonly queue: Queue; readonly jobId: string }): Promise<JobEnd> {
    const end = ENDS[await queue.getJobState(jobId)] ?? JOB_END.UNFINISHED;
    if (end !== JOB_END.DONE && end !== JOB_END.FAILED) return end;
    // A failed job retried by hand between the two calls is running again, and stays.
    return (await queue.remove(jobId)) === STILL_RUNNING ? JOB_END.UNFINISHED : end;
  }
}
