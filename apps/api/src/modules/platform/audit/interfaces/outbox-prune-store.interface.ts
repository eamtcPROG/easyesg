import type { DispatchedEvent } from '../models/outbox-prune.model';

/**
 * The two things the worker may do to the outbox's past (task 279; §12.5.6's task-279 row (2)). **Neither takes a moment
 * or a period**: what is past keeping is the database functions' to say, by their own clock, and the deletion holds to
 * it whatever ids it is given.
 */
export interface OutboxPruneStore {
  /** The dispatched rows past their retention, oldest first, after the one named. */
  past(input: { readonly after: string | null; readonly limit: number }): Promise<readonly DispatchedEvent[]>;
  /** Deletes those of them that are past their retention; answers how many went. */
  prune(input: { readonly ids: readonly string[] }): Promise<number>;
}

export const OUTBOX_PRUNE_STORE = Symbol('OUTBOX_PRUNE_STORE');
