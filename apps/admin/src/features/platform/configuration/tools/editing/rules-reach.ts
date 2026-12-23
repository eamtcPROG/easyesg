import { API_OUTCOME, type ApiFailure, type ApiOutcome, type RuleReach, type RuleReachAnswer } from '@easyesg/contracts';

/**
 * How many organizations and open reports a change to a set reaches, as far as it is known (task 296; UX-123;
 * `architecture.md` §12.5.6's task-296 row (4)) — the three things the dialogue can say of it.
 *
 * **Unknown is an answer, not a failure of the act**: a worker that has stopped must not stop a correction, so the
 * operator is told and may go on.
 */
export const REACH_STANDING = { COUNTING: 'counting', COUNTED: 'counted', UNKNOWN: 'unknown' } as const;

export type ReachStanding =
  | { readonly kind: typeof REACH_STANDING.COUNTING | typeof REACH_STANDING.UNKNOWN }
  | { readonly kind: typeof REACH_STANDING.COUNTED; readonly reach: RuleReach };

/** How long the worker is waited for before the number is said to be unknown. */
export const REACH_WAIT_MS = 60_000;

/** Below it the api refuses what was asked; from it on, the api itself failed. */
const SERVER_FAULT = 500;

/**
 * What the change itself would be refused for, read from having its reach asked — a colleague's change in between, a
 * payload the family's reader refuses. An api that could not be reached, or that failed while counting, refuses nothing.
 */
export const refusalOf = (asked: ApiOutcome<RuleReachAnswer>): ApiFailure | null =>
  asked.status === API_OUTCOME.Problem && asked.problem.status < SERVER_FAULT ? asked : null;

const reachIn = (outcome: ApiOutcome<RuleReachAnswer>): RuleReach | null =>
  outcome.status === API_OUTCOME.Ok ? outcome.value.reach : null;

/**
 * Where a count the worker is making stands. `waitedMs` is from the question to the latest answer about it, so it moves
 * only when one arrives. One answer lost on the way is asked for again; a count the api says it does not have never
 * arrives, and one that came late is taken all the same.
 */
export function followedStanding(input: { readonly followed: ApiOutcome<RuleReachAnswer> | undefined; readonly waitedMs: number }): ReachStanding {
  const { followed, waitedMs } = input;
  if (followed === undefined) return { kind: REACH_STANDING.COUNTING };
  const reach = reachIn(followed);
  if (reach !== null) return { kind: REACH_STANDING.COUNTED, reach };
  return { kind: refusalOf(followed) !== null || waitedMs >= REACH_WAIT_MS ? REACH_STANDING.UNKNOWN : REACH_STANDING.COUNTING };
}

/** What the dialogue says: the api's own answer where it had the number at once, and the worker's where it did not. */
export function reachStanding(input: {
  /** The answer to having it counted, once there is one. */
  readonly asked: ApiOutcome<RuleReachAnswer> | undefined;
  /** Where the worker's count stands, which only an answer with no number waits for. */
  readonly followed: ReachStanding;
}): ReachStanding {
  const { asked, followed } = input;
  if (asked === undefined) return { kind: REACH_STANDING.COUNTING };
  const reach = reachIn(asked);
  if (reach !== null) return { kind: REACH_STANDING.COUNTED, reach };
  return asked.status === API_OUTCOME.Ok ? followed : { kind: REACH_STANDING.UNKNOWN };
}
