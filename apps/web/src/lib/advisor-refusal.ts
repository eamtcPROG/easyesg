import {
  PROBLEM_TYPE,
  isAdvisorAccessStanding,
  type AdvisorAccessStanding,
  type ProblemDocument,
} from '@easyesg/contracts';
import { API_OUTCOME, type ApiOutcome } from './api-outcome';

/**
 * Why a firm's person was taken out of a client, as it travels from the api's refusal to S-37 (task 267; FR-197 AC-2,
 * AC-3; `design_spec.md` S-37; `architecture.md` §12.5.6's task-267 row).
 *
 * **The address carries it**, because the refusal arrives inside a read, where nothing can be written but a redirect,
 * and the client has left `GET /memberships`, so S-37 has nothing else to read the client's name from — the api would
 * tell it again, but only to a read acting for an organization, which S-37 makes none of. A crafted address can only make S-37 word a name it was given, escaped, to a signed-in
 * reader — the choice the project owner took knowing it.
 *
 * In `lib/` because both tiers read it: the api client, which sends the reader with it, and S-37, which says it.
 */
export type AdvisorRefusal = {
  readonly standing: AdvisorAccessStanding;
  /** The client's name as its relationship copies it, or null where none does. */
  readonly clientName: string | null;
};

/** The longest name an address carries: an organization's name is at most 200 characters (FR-13). */
export const CLIENT_NAME_MAX = 200;

/** The two parameters S-37 is reached with, declared once for the writer and the reader below. */
const REFUSAL_PARAM = {
  STANDING: 'refused',
  CLIENT: 'client',
} as const;

const nameOf = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim().slice(0, CLIENT_NAME_MAX) : null;

/** Whether an api answer refuses a session's entry into a client — `AuthGuard`'s, or the switch's. */
export const outcomeRefusesAdvisorEntry = (outcome: ApiOutcome<unknown>): boolean =>
  outcome.status === API_OUTCOME.Problem && outcome.problem.type === PROBLEM_TYPE.AdvisorAccessRefused;

/**
 * The refusal's reason, read from its `standing` and `organizationName` members — never cast. `null` where the standing
 * is not one this release knows, so S-37 shows its list without a reason rather than a wrong one.
 */
export function advisorRefusalOf(problem: ProblemDocument): AdvisorRefusal | null {
  const standing = problem.extensions?.standing;
  if (!isAdvisorAccessStanding(standing)) return null;
  return { standing, clientName: nameOf(problem.extensions?.organizationName) };
}

/** The reason as S-37's query string — empty for none. Encoded here, the one writer. */
export function refusalQuery(refusal: AdvisorRefusal | null): string {
  if (refusal === null) return '';
  const query = new URLSearchParams({ [REFUSAL_PARAM.STANDING]: refusal.standing });
  if (refusal.clientName !== null) query.set(REFUSAL_PARAM.CLIENT, refusal.clientName);
  return query.toString();
}

/** S-37's `searchParams`, one value or several per name, as Next hands them. */
export type RefusalSearch = { readonly [name: string]: string | readonly string[] | undefined };

const firstOf = (value: string | readonly string[] | undefined): string | undefined =>
  typeof value === 'string' ? value : value?.[0];

/** The reason S-37 was reached with, or `null` — the inverse of `refusalQuery`, judged as the reader's to edit. */
export function refusalFromSearch(search: RefusalSearch): AdvisorRefusal | null {
  const standing = firstOf(search[REFUSAL_PARAM.STANDING]);
  if (!isAdvisorAccessStanding(standing)) return null;
  return { standing, clientName: nameOf(firstOf(search[REFUSAL_PARAM.CLIENT])) };
}
