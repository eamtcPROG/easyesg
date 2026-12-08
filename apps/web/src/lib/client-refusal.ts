import {
  PROBLEM_TYPE,
  isAdvisorAccessStanding,
  isMonitorAccessStanding,
  type AdvisorAccessStanding,
  type MonitorAccessStanding,
  type ProblemDocument,
} from '@easyesg/contracts';
import { API_OUTCOME, type ApiOutcome } from './api-outcome';

/**
 * Why a person was taken out of a client, as it travels from the api's refusal to S-37 — a firm's person (task 267;
 * FR-197 AC-2, AC-3) or, since task 248.2, a monitoring organization's officer (FR-219 behaviour 3); `design_spec.md`
 * S-37; `architecture.md` §12.5.6's task-267 row and task-248 row (c).
 *
 * **The address carries it**, because the refusal arrives inside a read, where nothing can be written but a redirect,
 * and the client has left `GET /memberships`, so S-37 has nothing else to read the client's name from — the api would
 * tell it again, but only to a read acting for an organization, which S-37 makes none of. A crafted address can only make S-37 word a name it was given, escaped, to a signed-in
 * reader — the choice the project owner took knowing it.
 *
 * **Which way the client was reached is part of the reason**, because the two refusals share five standings and word
 * them differently — a firm's access ends for its people, a monitor's officer loses a read — and only a firm is offered
 * to ask again.
 *
 * In `lib/` because both tiers read it: the api client, which sends the reader with it, and S-37, which says it.
 */
export const REFUSED_VIA = {
  ADVISOR: 'advisor',
  MONITOR: 'monitor',
} as const;

export type ClientRefusal =
  | {
      readonly via: typeof REFUSED_VIA.ADVISOR;
      readonly standing: AdvisorAccessStanding;
      /** The client's name as its relationship copies it, or null where none does. */
      readonly clientName: string | null;
    }
  | {
      readonly via: typeof REFUSED_VIA.MONITOR;
      readonly standing: MonitorAccessStanding;
      readonly clientName: string | null;
    };

/** The longest name an address carries: an organization's name is at most 200 characters (FR-13). */
export const CLIENT_NAME_MAX = 200;

/** The three parameters S-37 is reached with, declared once for the writer and the reader below. */
const REFUSAL_PARAM = {
  STANDING: 'refused',
  CLIENT: 'client',
  /** Present for a monitor's refusal alone, so an address task 267 wrote still reads as a firm's. */
  VIA: 'via',
} as const;

const nameOf = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim().slice(0, CLIENT_NAME_MAX) : null;

/** Whether an api answer refuses a session's entry into a client — `AuthGuard`'s, or the switch's — either way. */
export const outcomeRefusesClientEntry = (outcome: ApiOutcome<unknown>): boolean =>
  outcome.status === API_OUTCOME.Problem &&
  (outcome.problem.type === PROBLEM_TYPE.AdvisorAccessRefused ||
    outcome.problem.type === PROBLEM_TYPE.MonitoringAccessRefused);

/** The reason as a refusal of this kind reads it, or `null` where the standing is not one of the kind's. */
const refusalOf = (input: { readonly via: string | undefined; readonly standing: unknown; readonly name: unknown }): ClientRefusal | null => {
  const clientName = nameOf(input.name);
  if (input.via === REFUSED_VIA.MONITOR) {
    return isMonitorAccessStanding(input.standing)
      ? { via: REFUSED_VIA.MONITOR, standing: input.standing, clientName }
      : null;
  }
  return isAdvisorAccessStanding(input.standing) ? { via: REFUSED_VIA.ADVISOR, standing: input.standing, clientName } : null;
};

/**
 * The refusal's reason, read from its type and its `standing` and `organizationName` members — never cast. `null` where
 * the standing is not one this release knows, so S-37 shows its list without a reason rather than a wrong one.
 */
export function clientRefusalOf(problem: ProblemDocument): ClientRefusal | null {
  return refusalOf({
    via: problem.type === PROBLEM_TYPE.MonitoringAccessRefused ? REFUSED_VIA.MONITOR : REFUSED_VIA.ADVISOR,
    standing: problem.extensions?.standing,
    name: problem.extensions?.organizationName,
  });
}

/** The reason as S-37's query string — empty for none. Encoded here, the one writer. */
export function refusalQuery(refusal: ClientRefusal | null): string {
  if (refusal === null) return '';
  const query = new URLSearchParams({ [REFUSAL_PARAM.STANDING]: refusal.standing });
  if (refusal.clientName !== null) query.set(REFUSAL_PARAM.CLIENT, refusal.clientName);
  if (refusal.via === REFUSED_VIA.MONITOR) query.set(REFUSAL_PARAM.VIA, REFUSED_VIA.MONITOR);
  return query.toString();
}

/** S-37's `searchParams`, one value or several per name, as Next hands them. */
export type RefusalSearch = { readonly [name: string]: string | readonly string[] | undefined };

const firstOf = (value: string | readonly string[] | undefined): string | undefined =>
  typeof value === 'string' ? value : value?.[0];

/** The reason S-37 was reached with, or `null` — the inverse of `refusalQuery`, judged as the reader's to edit. */
export function refusalFromSearch(search: RefusalSearch): ClientRefusal | null {
  return refusalOf({
    via: firstOf(search[REFUSAL_PARAM.VIA]),
    standing: firstOf(search[REFUSAL_PARAM.STANDING]),
    name: firstOf(search[REFUSAL_PARAM.CLIENT]),
  });
}
