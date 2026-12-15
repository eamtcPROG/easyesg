/**
 * The night's prune of the outbox's dispatched rows and the finished jobs they became (task 279; `architecture.md`
 * §12.5.6's task-279 row) — its outbox row's `event_type`, and the `@HandlesJob` that claims it.
 */
export const OUTBOX_PRUNE = 'audit.outbox_prune';

/**
 * 06:00 in Chișinău: after the partitions' upkeep (05:30), so no two night jobs open in the same minute, and an hour
 * before the morning's sweeps, whose notices the queue should find it idle for.
 */
export const OUTBOX_PRUNE_SLOT = { at: '06:00', timezone: 'Europe/Chisinau' } as const;

/** Rows taken at a time. Each is asked of Redis and deleted in PostgreSQL, so a backlog is worked through in pieces. */
export const OUTBOX_PRUNE_BATCH = 500;
