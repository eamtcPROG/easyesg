import { RELATIONSHIP_STATE, type AdvisorRosterEntry } from '@easyesg/contracts';
import type { IndexPage } from '@easyesg/ui';
import { askableAgain } from '@/lib/relationship-roster';

/**
 * S-40's read model (task 118.1; UC-199, UC-200, UC-205; `design_spec.md` S-40) — the firm's clients in all six states,
 * filtered, searched and paged in the address (UX-4).
 *
 * **Pure, with no `server-only`**, `reports.ts`'s split. The facet, the search, the page arithmetic and who may be asked
 * again are `lib/relationship-roster.ts`'s, S-44 being their second reader; what a row offers stays here.
 * **The order is the api's** — client name A to Z, newest first within one (`GET /advisor/roster`).
 */

/**
 * A row's one control (task 293): *enter* on a granted entry, *withdraw request* on a waiting one, and *ask again* on a
 * closed one whose client has no waiting or granted entry.
 */
export const ROSTER_CONTROL = { ENTER: 'enter', WITHDRAW: 'withdraw', ASK_AGAIN: 'ask_again' } as const;

export type RosterControl = (typeof ROSTER_CONTROL)[keyof typeof ROSTER_CONTROL];

/** An entry with what its row offers — **decided over the whole roster**, which a page of it could not answer. */
export type RosterRow = AdvisorRosterEntry & {
  /** Null on a closed entry beside a live one of the same client: that row is a record and nothing else. */
  readonly control: RosterControl | null;
};

export type RosterPage = IndexPage<RosterRow>;

export const rosterRows = (entries: readonly AdvisorRosterEntry[]): RosterRow[] => {
  const askable = askableAgain(entries);
  const controlOf = (entry: AdvisorRosterEntry): RosterControl | null => {
    if (entry.state === RELATIONSHIP_STATE.ACTIVE) return ROSTER_CONTROL.ENTER;
    if (entry.state === RELATIONSHIP_STATE.PENDING) return ROSTER_CONTROL.WITHDRAW;
    return askable.has(entry.id) ? ROSTER_CONTROL.ASK_AGAIN : null;
  };
  return entries.map((entry) => ({ ...entry, control: controlOf(entry) }));
};

/**
 * UC-200's one act, which ends the relationship either way (FR-194 beh. 4), named for what it ends: *end engagement* on
 * a granted entry, *withdraw request* on a waiting one.
 */
export const ROSTER_ENDING = { END: 'end', WITHDRAW: 'withdraw' } as const;

export type RosterEnding = (typeof ROSTER_ENDING)[keyof typeof ROSTER_ENDING];
