import { Injectable } from '@nestjs/common';
import { HandlesJob, occurredAtMicrosOf, type JobContext, type JobHandler } from '@api/infrastructure/queue/job-handler';
import { RunsDaily } from '@api/infrastructure/schedule/runs-daily';
import { MONITOR_REQUEST_DEADLINE_SLOT, MONITOR_REQUEST_DEADLINE_SWEEP } from '../constants/monitor.constants';
import { SweepRequestDeadlines } from '../use-cases/sweep-request-deadlines.use-case';

/**
 * The morning's sweep of monitors' due dates, on the worker, from the outbox row `ScheduleTicker` writes at its slot
 * (task 251.1; §12.5.6's task-251 row (3)) — beside the period's own sweep at the same hour, task 51.2's. **The adapter
 * and nothing more**, and **the moment is the row's**: a sweep retried hours later counts its days from the morning it
 * was scheduled for.
 */
@Injectable()
@HandlesJob(MONITOR_REQUEST_DEADLINE_SWEEP)
@RunsDaily(MONITOR_REQUEST_DEADLINE_SLOT)
export class RequestDeadlineSweepHandler implements JobHandler {
  constructor(private readonly sweep: SweepRequestDeadlines) {}

  async handle(payload: Record<string, unknown>, context: JobContext): Promise<void> {
    const asOf = new Date(Math.floor(occurredAtMicrosOf(payload, context.jobName) / 1000));
    await this.sweep.execute({ asOf });
  }
}
