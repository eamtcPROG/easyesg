import type { components } from './generated/v1';
import type { SameSet } from './same-set';

/**
 * What adding a client did, consumer side (task 245.1; FR-215 behaviour 5; `architecture.md` §12.5.6's task-245 row
 * (5)) — the mirror of `apps/api`'s `MONITOR_REQUEST_OUTCOME`: the request reached the company, or it waits and the
 * address was invited to register. S-45 says which. Held to the generated enum at compile time.
 */
export const MONITOR_REQUEST_OUTCOME = {
  REQUESTED: 'requested',
  INVITED: 'invited',
} as const;

export type MonitorRequestOutcome = (typeof MONITOR_REQUEST_OUTCOME)[keyof typeof MONITOR_REQUEST_OUTCOME];

export const MONITOR_REQUEST_OUTCOME_MIRRORS_WIRE: SameSet<
  MonitorRequestOutcome,
  components['schemas']['MonitorRequestResponseDto']['outcome']
> = true;
