import { Inject, Injectable, Logger } from '@nestjs/common';
import { QUEUED_JOBS, type QueuedJobs } from '@api/contracts/queued-jobs.port';
import { HandlesJob, type JobContext, type JobHandler } from '@api/infrastructure/queue/job-handler';
import { REQUESTER_ERASED } from '../constants/support.constants';

/**
 * The queue's half of an erasure, on the worker (task 197; `architecture.md` §12.5.6's task-197 row (5)): the finished
 * jobs that carried a mail to the person erased — a verification, a reset, an invitation — each still holding the
 * address and the link's token. The erasure deleted their outbox rows and wrote this one, naming them by id alone.
 */
@Injectable()
@HandlesJob(REQUESTER_ERASED)
export class ForgetErasedJobsHandler implements JobHandler {
  private readonly logger = new Logger(ForgetErasedJobsHandler.name);

  constructor(@Inject(QUEUED_JOBS) private readonly jobs: QueuedJobs) {}

  async handle(payload: Record<string, unknown>, context: JobContext): Promise<void> {
    const { jobIds } = payload;
    // Validates rather than asserts, as every handler does: a row that names no jobs is malformed, not an empty list.
    if (!Array.isArray(jobIds) || !jobIds.every((each): each is string => typeof each === 'string')) {
      throw new Error(`${context.jobName} payload is missing its jobIds.`);
    }
    await this.jobs.forget({ jobIds });
    this.logger.log(`Forgot ${jobIds.length} finished job(s) for an erased requester`);
  }
}
