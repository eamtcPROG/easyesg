import { RELATIONSHIP_STATE, type AccountMembership, type MonitorRelationship } from '@easyesg/contracts';
import type { IndexPage } from '@easyesg/ui';
import { administersMonitor } from '@/lib/membership';

/**
 * S-44's read model beyond the view (task 245.3; UC-219, UC-220; `design_spec.md` S-44). The facet, the search and the
 * page are `lib/relationship-roster.ts`'s, shared with S-40; what is S-44's own is below.
 *
 * **Pure, with no `server-only`**, so each rule is a unit spec. **The order is the api's** — client name A to Z, newest
 * first within one (`GET /monitor/clients`).
 */

export type MonitorRosterPage = IndexPage<MonitorRelationship>;

/**
 * A request that named no organization yet (`architecture.md` §12.5.6's task-245 row (2)): it waits for a company of that
 * name whose Administrator holds the address, and the roster says *not registered* (FR-216 AC-4).
 */
export const isWaiting = (entry: MonitorRelationship): boolean => entry.clientOrganizationId === null;

/**
 * UC-220's one act, as S-44's ⋯ names it: *end relationship* on an active entry, *withdraw request* on a pending one,
 * waiting or not. Declined, revoked, expired and ended entries are records.
 */
export const MONITOR_ENDING = { END: 'end', WITHDRAW: 'withdraw' } as const;

export type MonitorEnding = (typeof MONITOR_ENDING)[keyof typeof MONITOR_ENDING];

/**
 * What a row offers. **Ending is the Administrator's** (row (7); FR-217), so an officer's row offers nothing — the api
 * refuses them 403 whatever this answers. Opening a client's report is task 248's, so nothing else is offered yet.
 */
export const monitorEnding = (input: {
  readonly entry: MonitorRelationship;
  readonly membership: AccountMembership | null;
}): MonitorEnding | null => {
  if (!administersMonitor(input.membership)) return null;
  if (input.entry.state === RELATIONSHIP_STATE.ACTIVE) return MONITOR_ENDING.END;
  if (input.entry.state === RELATIONSHIP_STATE.PENDING) return MONITOR_ENDING.WITHDRAW;
  return null;
};
