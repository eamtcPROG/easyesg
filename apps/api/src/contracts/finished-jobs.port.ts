/** What was found of a set of jobs: which had failed, and which were not done and so were left where they are. */
export interface ForgottenJobs {
  readonly failed: readonly string[];
  readonly unfinished: readonly string[];
}

/**
 * The queues' finished jobs, removed once they are past keeping (task 279; AD-10, P-7). A port beside `QUEUED_JOBS`
 * rather than a second method on it: an erasure removes one person's jobs whatever became of them, while the night's
 * prune must leave a job still to run, and neither calls the other's.
 *
 * **A job not done is answered, never removed and never an error** — waiting, between two attempts or running — so the
 * caller keeps the outbox row it came from. **One that is not there is simply gone**, so a night run again is harmless.
 */
export interface FinishedJobs {
  /** Each id is its outbox row's `idempotency_key`, which the dispatcher gives the job. */
  forget(input: { readonly jobIds: readonly string[] }): Promise<ForgottenJobs>;
}

export const FINISHED_JOBS = Symbol('FINISHED_JOBS');
