/**
 * The night's upkeep of the partitioned append-only stores (task 262; `architecture.md` §12.5.6's task-262 row) — its
 * outbox row's `event_type`, and the `@HandlesJob` that claims it.
 */
export const PARTITION_UPKEEP = 'audit.partition_upkeep';

/**
 * 05:30 in Chișinău: after the help centre's purge (05:00), so no two night jobs open in the same minute, and before the
 * morning's sweeps. Nobody waits on it — every store is made a quarter ahead, so a missed night costs nothing, and a cut
 * a night late keeps a month's rows a night longer.
 */
export const PARTITION_UPKEEP_SLOT = { at: '05:30', timezone: 'Europe/Chisinau' } as const;
