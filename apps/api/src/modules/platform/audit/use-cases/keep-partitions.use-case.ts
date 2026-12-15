import type { PartitionMetrics } from '../interfaces/partition-metrics.interface';
import type { PartitionUpkeepStore } from '../interfaces/partition-upkeep-store.interface';
import type { PartitionUpkeepNight } from '../models/partition-upkeep.model';

/**
 * The night's upkeep of the partitioned append-only stores (task 262; NFR-33, DR-6, §12.5.7; §12.5.6's task-262 row):
 * every store made a quarter ahead, the default partitions counted and reported, then every partition past its store's
 * retention cut.
 *
 * **Made before cut, and counted before cut**, so a night that fails at the cut — a lock not granted in its five seconds
 * — has still made what writes will need and still reported what the defaults hold; the queue retries the whole night,
 * and a second making finds nothing missing.
 *
 * **A row in a default partition is a finding, reported and never moved** (the task's row): the count reaches the
 * metric for every store, zero included, so the reading falls back once the finding is dealt with.
 */
export class KeepPartitions {
  constructor(
    private readonly store: PartitionUpkeepStore,
    private readonly metrics: PartitionMetrics,
  ) {}

  async execute(): Promise<PartitionUpkeepNight> {
    const stores = await this.store.makeAhead();
    for (const { store, defaultRows } of stores) this.metrics.counted({ store, defaultRows });
    const cut = await this.store.dropExpired();
    return { stores, cut };
  }
}
