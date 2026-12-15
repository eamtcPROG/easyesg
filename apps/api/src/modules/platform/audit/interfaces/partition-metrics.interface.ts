/**
 * The night's finding as an operational reading (task 262; §12.5.6's task-262 row) — the adapter makes it a metric, so
 * no vendor type reaches the use case (P-7).
 */
export interface PartitionMetrics {
  /** The store's default partition held this many rows at the night's count. */
  counted(input: { readonly store: string; readonly defaultRows: number }): void;
}

export const PARTITION_METRICS = Symbol('PARTITION_METRICS');
