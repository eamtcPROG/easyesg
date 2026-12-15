import { Injectable, Logger } from '@nestjs/common';
import { HandlesJob, occurredAtMicrosOf, type JobContext, type JobHandler } from '@api/infrastructure/queue/job-handler';
import { RunsDaily } from '@api/infrastructure/schedule/runs-daily';
import { HELP_SEARCH_PURGE, HELP_SEARCH_PURGE_SLOT } from '../constants/help-search.constants';
import { PurgeHelpSearches } from '../use-cases/purge-help-searches.use-case';

/**
 * The night's purge of S-32's searches, on the worker, from the outbox row `ScheduleTicker` writes at its slot (task 232;
 * §12.5.6's task-232 row (1)) — the sixth `@RunsDaily` job, and the content module's first worker half. **The adapter and
 * nothing more**: it reads the moment the slot opened and hands it to `PurgeHelpSearches`, so a retry hours later deletes
 * what that night's would have.
 */
@Injectable()
@HandlesJob(HELP_SEARCH_PURGE)
@RunsDaily(HELP_SEARCH_PURGE_SLOT)
export class HelpSearchPurgeHandler implements JobHandler {
  private readonly logger = new Logger(HelpSearchPurgeHandler.name);

  constructor(private readonly purge: PurgeHelpSearches) {}

  async handle(payload: Record<string, unknown>, context: JobContext): Promise<void> {
    const asOf = new Date(Math.floor(occurredAtMicrosOf(payload, context.jobName) / 1000));
    const deleted = await this.purge.execute({ asOf });
    this.logger.log(`Deleted ${deleted} help-centre search(es) older than twelve months`);
  }
}
