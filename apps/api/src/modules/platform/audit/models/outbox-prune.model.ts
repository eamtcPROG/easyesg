/** A dispatched outbox row past its retention, as `audit.outbox_past_retention` answers it (task 279). */
export interface DispatchedEvent {
  readonly id: string;
  /** Its idempotency key, which the dispatcher gave the job it became. */
  readonly jobId: string;
  readonly eventType: string;
}

/** How many of one kind of job had failed. */
export interface FailedKind {
  readonly eventType: string;
  readonly count: number;
}

/** What one night's prune did. */
export interface OutboxPruneNight {
  readonly pruned: number;
  /** Rows past their retention and kept, their job not done. */
  readonly kept: number;
  /** The failed jobs among those removed, by kind — the last moment anybody could read of them. */
  readonly failed: readonly FailedKind[];
}
