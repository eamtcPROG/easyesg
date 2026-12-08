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

/**
 * Why a person may not enter a client through a monitoring organization (task 248.1) — the `standing` member of a 403
 * `monitoring-access-refused`, the mirror of `apps/api`'s `MONITOR_ACCESS_STANDING`. A problem's extension has no schema
 * to generate an enum from, so it is held as `ADVISOR_ACCESS_STANDING` is: a copy changed with its source by hand. S-37
 * says each in its own words.
 */
export const MONITOR_ACCESS_STANDING = {
  PENDING: 'pending',
  DECLINED: 'declined',
  REVOKED: 'revoked',
  EXPIRED: 'expired',
  ENDED: 'ended',
  OUTSIDE_ASSIGNMENT: 'outside_assignment',
  NO_REPORT_NAMED: 'no_report_named',
} as const;

export type MonitorAccessStanding = (typeof MONITOR_ACCESS_STANDING)[keyof typeof MONITOR_ACCESS_STANDING];

const STANDINGS: readonly string[] = Object.values(MONITOR_ACCESS_STANDING);

/** Whether an unvalidated value — a refusal's extension, an address's parameter — is one of the standings. */
export const isMonitorAccessStanding = (value: unknown): value is MonitorAccessStanding =>
  typeof value === 'string' && STANDINGS.includes(value);
