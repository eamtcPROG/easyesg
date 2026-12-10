import { Injectable, Logger } from '@nestjs/common';
import { HandlesJob, occurredAtMicrosOf, type JobContext, type JobHandler } from '@api/infrastructure/queue/job-handler';
import { RunsDaily } from '@api/infrastructure/schedule/runs-daily';
import { PARTITION_UPKEEP, PARTITION_UPKEEP_SLOT } from '../constants/partition-upkeep.constants';
import { KeepPartitions } from '../use-cases/keep-partitions.use-case';

/**
 * The night's upkeep of the partitioned append-only stores, on the worker, from the outbox row `ScheduleTicker` writes at
 * its slot (task 262; §12.5.6's task-262 row) — `platform/audit`'s first worker half.
 *
 * **The slot's moment is read, and only for the log**: a job carrying none did not come from the dispatcher, so it is
 * refused before anything is made or cut, as every handler refuses a payload it cannot read. What is made and what has
 * expired are the database functions' to say, by their own clock. **A store whose default partition holds a row is
 * warned of by name**, beside the metric, since it is a finding someone has to deal with.
 */
@Injectable()
@HandlesJob(PARTITION_UPKEEP)
@RunsDaily(PARTITION_UPKEEP_SLOT)
export class PartitionUpkeepHandler implements JobHandler {
  private readonly logger = new Logger(PartitionUpkeepHandler.name);

  constructor(private readonly keep: KeepPartitions) {}

  async handle(payload: Record<string, unknown>, context: JobContext): Promise<void> {
    const slot = new Date(Math.floor(occurredAtMicrosOf(payload, context.jobName) / 1000));
    const night = await this.keep.execute();
    const made = night.stores.reduce((sum, store) => sum + store.made, 0);
    const cut = night.cut.length === 0 ? '' : `: ${night.cut.join(', ')}`;
    this.logger.log(
      `Made ${made} partition(s) ahead and cut ${night.cut.length} past their retention${cut}, for the slot of ${slot.toISOString()}`,
    );
    for (const store of night.stores) {
      if (store.defaultRows === 0 && store.refused === 0) continue;
      this.logger.warn(
        `${store.store}'s default partition holds ${store.defaultRows} row(s); ${store.refused} range(s) not made over them`,
      );
    }
  }
}
