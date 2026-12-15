/**
 * The queue's finished jobs, behind a port (task 197; AD-10, P-7): a job stays in the queue once it is done, with the
 * payload it was given, and an erasure has to reach the ones written to the person erased.
 *
 * **Removing what is not there is not an error** — the queue's own answer — so a retry removes the rest and says nothing
 * of what was already gone. **A job still running cannot be removed, and then this throws**, so the caller's own job
 * retries once that one is done rather than leaving it behind.
 */
export interface QueuedJobs {
  /** Each id is its outbox row's `idempotency_key`, which the dispatcher gives the job. */
  forget(input: { readonly jobIds: readonly string[] }): Promise<void>;
}

export const QUEUED_JOBS = Symbol('QUEUED_JOBS');
