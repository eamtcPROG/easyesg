import { Injectable, Logger } from '@nestjs/common';
import { HandlesJob, type JobHandler } from '@api/infrastructure/queue/job-handler';
import { RunsDaily } from '@api/infrastructure/schedule/runs-daily';
import { MONITOR_SHARED_COPY_CHECK, MONITOR_SHARED_COPY_CHECK_SLOT } from '../constants/monitor.constants';
import { CheckSharedCopy } from '../use-cases/check-shared-copy.use-case';

/**
 * The night's check of every monitor's copy against its clients' reports (task 249.3; FR-229 behaviour 5), on the
 * worker, from the outbox row `ScheduleTicker` writes at its slot. **The adapter and nothing more**: the comparison and
 * the metric are `CheckSharedCopy`'s; this says in the log what the night found.
 */
@Injectable()
@HandlesJob(MONITOR_SHARED_COPY_CHECK)
@RunsDaily(MONITOR_SHARED_COPY_CHECK_SLOT)
export class SharedCopyCheckHandler implements JobHandler {
  private readonly logger = new Logger(SharedCopyCheckHandler.name);

  constructor(private readonly check: CheckSharedCopy) {}

  async handle(): Promise<void> {
    const night = await this.check.execute();
    const said = `Compared ${night.checked} shared report(s) with their source; ${night.disagreeing} disagree`;
    if (night.disagreeing > 0) this.logger.warn(said);
    else this.logger.log(said);
  }
}
