/**
 * What became of one organization an address named, and what the request answers for all of them (UC-198; task 116.7;
 * §12.5.6's task-116 row (5)).
 *
 * **Each candidate is judged on its own, and the answer is the same whatever was created**: one relationship created
 * answers as a request that matched nothing does. A refusal surfaces only where the address named a client and none of
 * them took a relationship — then it is what FR-192 says it is, and the firm learns nothing its roster does not show.
 */
export const REQUEST_OUTCOME = {
  CREATED: 'created',
  OPEN: 'open',
  THROTTLED: 'throttled',
  OVER_QUOTA: 'over_quota',
} as const;

export type RequestOutcome = (typeof REQUEST_OUTCOME)[keyof typeof REQUEST_OUTCOME];

/** The refusals, in the order the answer prefers them: the open relationship, then the throttle, then the quota. */
const REFUSAL_ORDER: readonly RequestOutcome[] = [
  REQUEST_OUTCOME.OPEN,
  REQUEST_OUTCOME.THROTTLED,
  REQUEST_OUTCOME.OVER_QUOTA,
];

/**
 * The refusal the request answers with, or null where it answers as accepted — nothing named, or anything created.
 */
export const refusalOf = (outcomes: readonly RequestOutcome[]): RequestOutcome | null => {
  if (outcomes.length === 0 || outcomes.includes(REQUEST_OUTCOME.CREATED)) return null;
  return REFUSAL_ORDER.find((refusal) => outcomes.includes(refusal)) ?? null;
};
