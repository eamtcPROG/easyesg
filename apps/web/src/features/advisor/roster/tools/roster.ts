import { RELATIONSHIP_STATE, type AdvisorRosterEntry, type RelationshipState } from '@easyesg/contracts';
import type { IndexPage } from '@easyesg/ui';

/**
 * S-40's read model (task 118.1; UC-199, UC-200, UC-205; `design_spec.md` S-40) — the firm's clients in all six states,
 * filtered, searched and paged in the address (UX-4).
 *
 * **Pure, with no `server-only`**, `reports.ts`'s split. The facet, the search and the page arithmetic are
 * `lib/relationship-roster.ts`'s since task 245.3, when S-44 became their second reader; what a row offers stays here.
 * **The order is the api's** — client name A to Z, newest first within one (`GET /advisor/roster`).
 */

export type RosterPage = IndexPage<AdvisorRosterEntry>;

/**
 * What a row offers (S-40): *enter* on an active entry; the ⋯ menu's one act — UC-200's, which ends the relationship
 * either way (FR-194 beh. 4) — named *end engagement* on an active entry and *withdraw request* on a pending one.
 * Declined, revoked, expired and ended entries are records and offer neither (182/146).
 */
export const ROSTER_ENDING = { END: 'end', WITHDRAW: 'withdraw' } as const;

export type RosterEnding = (typeof ROSTER_ENDING)[keyof typeof ROSTER_ENDING];

export interface RosterRowActions {
  readonly enter: boolean;
  readonly ending: RosterEnding | null;
}

export const rosterRowActions = (state: RelationshipState): RosterRowActions => {
  if (state === RELATIONSHIP_STATE.ACTIVE) return { enter: true, ending: ROSTER_ENDING.END };
  if (state === RELATIONSHIP_STATE.PENDING) return { enter: false, ending: ROSTER_ENDING.WITHDRAW };
  return { enter: false, ending: null };
};
