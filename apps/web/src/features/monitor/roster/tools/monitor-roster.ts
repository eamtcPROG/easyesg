import { RELATIONSHIP_STATE, type AccountMembership, type MonitorRelationship } from '@easyesg/contracts';
import type { IndexPage } from '@easyesg/ui';
import { administersMonitor } from '@/lib/membership';
import { askableAgain } from '@/lib/relationship-roster';

/**
 * S-44's read model beyond the view (task 245.3; UC-219, UC-220; `design_spec.md` S-44). The facet, the search, the page
 * and who may be asked again are `lib/relationship-roster.ts`'s, shared with S-40; what is S-44's own is below.
 *
 * **Pure, with no `server-only`**, so each rule is a unit spec. **The order is the api's** — client name A to Z, newest
 * first within one (`GET /monitor/clients`).
 */

/**
 * A request that named no organization yet (`architecture.md` §12.5.6's task-245 row (2)): it waits for a company of that
 * name whose Administrator holds the address, and the roster says *not registered* (FR-216 AC-4).
 */
export const isWaiting = (entry: MonitorRelationship): boolean => entry.clientOrganizationId === null;

/**
 * UC-220's one act, as S-44's ⋯ names it: *end relationship* on an active entry, *withdraw request* on a pending one,
 * waiting or not.
 */
export const MONITOR_ENDING = { END: 'end', WITHDRAW: 'withdraw' } as const;

export type MonitorEnding = (typeof MONITOR_ENDING)[keyof typeof MONITOR_ENDING];

/** What a row's ⋯ offers: one of the two endings, or — since task 293 — a new request on a closed entry. */
export const MONITOR_ROW_ACT = { ...MONITOR_ENDING, ASK_AGAIN: 'ask_again' } as const;

export type MonitorRowAct = (typeof MONITOR_ROW_ACT)[keyof typeof MONITOR_ROW_ACT];

/** An entry with what its row offers — **decided over the whole roster**, which a page of it could not answer. */
export type MonitorRosterRow = MonitorRelationship & {
  /** Null on an officer's row, and on a closed entry beside a live one of the same company. */
  readonly act: MonitorRowAct | null;
};

export type MonitorRosterPage = IndexPage<MonitorRosterRow>;

/**
 * **Both the ending and the new request are the Administrator's** (row (7); FR-215, FR-217), so an officer's rows offer
 * nothing — the api refuses them 403 whatever this answers.
 */
export const monitorRosterRows = (input: {
  readonly entries: readonly MonitorRelationship[];
  readonly membership: AccountMembership | null;
}): MonitorRosterRow[] => {
  if (!administersMonitor(input.membership)) return input.entries.map((entry) => ({ ...entry, act: null }));

  const askable = askableAgain(input.entries);
  const actOf = (entry: MonitorRelationship): MonitorRowAct | null => {
    if (entry.state === RELATIONSHIP_STATE.ACTIVE) return MONITOR_ROW_ACT.END;
    if (entry.state === RELATIONSHIP_STATE.PENDING) return MONITOR_ROW_ACT.WITHDRAW;
    return askable.has(entry.id) ? MONITOR_ROW_ACT.ASK_AGAIN : null;
  };
  return input.entries.map((entry) => ({ ...entry, act: actOf(entry) }));
};
