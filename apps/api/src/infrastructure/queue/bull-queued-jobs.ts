import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import type { QueuedJobs } from '@api/contracts/queued-jobs.port';
import { OUTBOX_QUEUE } from './queue.constants';

/** What `Queue.remove` answers for a job a worker holds; it answers 1 for one removed and for one that is not there. */
const STILL_RUNNING = 0;

/**
 * `QUEUED_JOBS` over AD-10's queue (task 197). **That queue alone**: every job written to one address is on it, and the
 * export queue's jobs name an export.
 */
@Injectable()
export class BullQueuedJobs implements QueuedJobs {
  constructor(@InjectQueue(OUTBOX_QUEUE) private readonly queue: Queue) {}

  async forget({ jobIds }: { readonly jobIds: readonly string[] }): Promise<void> {
    let running = 0;
    for (const jobId of jobIds) if ((await this.queue.remove(jobId)) === STILL_RUNNING) running += 1;
    if (running > 0) throw new Error(`${running} of ${jobIds.length} job(s) still running, so not yet forgotten`);
  }
}
