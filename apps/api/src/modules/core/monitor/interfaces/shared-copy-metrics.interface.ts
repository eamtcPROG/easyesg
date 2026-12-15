import type { EpochMicros } from '@api/contracts/types/time';

/**
 * The copy's two operational readings (task 249; NFR-111; FR-229 behaviour 5), as the use cases report them — the
 * adapter makes them metrics, so no vendor type reaches the use case (P-7).
 */
export interface SharedCopyMetrics {
  /** A relationship's copy was brought in step from a change made at `staleSinceMicros`, on the database's clock. */
  copied(input: { readonly staleSinceMicros: EpochMicros }): void;
  /** The night's check found this many shared reports whose copy disagrees with its source. */
  checked(input: { readonly disagreeing: number }): void;
}

export const SHARED_COPY_METRICS = Symbol('SHARED_COPY_METRICS');
