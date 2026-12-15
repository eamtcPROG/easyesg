import type { StoreUpkeep } from '../models/partition-upkeep.model';

/**
 * The two things the worker may do to the partitioned append-only stores (task 262; DR-6; §12.5.6's task-262 row (3)).
 *
 * **Neither takes a store, a moment or a retention.** Which stores, how far ahead and what has expired are the database
 * functions' to say, by the plan a migration writes and by the database's clock, so a caller cannot cut a partition
 * early or name a table the plan does not; and the worker's role can do nothing else to these tables.
 */
export interface PartitionUpkeepStore {
  /** Makes every partition missing up to a quarter ahead, sealed, and counts each store's default partition. */
  makeAhead(): Promise<readonly StoreUpkeep[]>;
  /** Detaches and drops every partition past its store's retention; answers their names. */
  dropExpired(): Promise<readonly string[]>;
}

export const PARTITION_UPKEEP_STORE = Symbol('PARTITION_UPKEEP_STORE');
