/**
 * What one night of partition upkeep did to one store (task 262; §12.5.6's task-262 row), as
 * `audit.make_partitions_ahead()` answers it.
 */
export interface StoreUpkeep {
  /** The partitioned store, schema-qualified, as the plan names it: `audit.metering_event`. */
  readonly store: string;
  /** Partitions made this night, each sealed. */
  readonly made: number;
  /** Ranges not made because the default partition already holds a row in them — a finding; the row is not moved. */
  readonly refused: number;
  /** Rows in the store's default partition, as `ANALYZE` counts them — a finding above zero. */
  readonly defaultRows: number;
}

/** One night: every store kept ahead, and the partitions cut past their retention. */
export interface PartitionUpkeepNight {
  readonly stores: readonly StoreUpkeep[];
  /** The partitions detached and dropped, schema-qualified. */
  readonly cut: readonly string[];
}
