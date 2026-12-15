/**
 * How a read that leaves a line in an access log is asked for: **when the operator asks, and never because their window
 * did** (task 278.1; `architecture.md` §12.5.6's task-278 row (1)).
 *
 * The console refetches whatever is on screen when its tab is returned to, which suits a queue and not these: the api
 * writes who read what before it answers (`audit.support_access_log`), so a tab returned to twenty times said an operator
 * had read an organization's people twenty times. Opening, paging, filtering, a write and *Reîncercați* still read; so
 * does a poll a query sets for itself while something moves. **A connection that comes back is the same non-request**,
 * so it repeats nothing either.
 *
 * In `realm/queries/` because every feature's recorded query spreads it and the realm is what features may depend on.
 * `e2e/admin/recorded-reads.spec.ts` holds it to the log itself: a recorded query without it writes a row on focus there.
 */
export const RECORDED_READ = {
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;
