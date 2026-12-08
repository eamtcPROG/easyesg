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

/**
 * A request's place on S-47's board (task 250.1; FR-223 behaviour 1; `architecture.md` §12.5.6's task-250 row (2)) — the
 * mirror of `apps/api`'s `PROGRESS_STATE`, in the board's own order of its counts. Held to the generated enum at compile
 * time.
 */
export const PROGRESS_STATE = {
  AWAITING_ANSWER: 'awaiting_answer',
  NOT_STARTED: 'not_started',
  IN_PROGRESS: 'in_progress',
  FILED: 'filed',
  OVERDUE: 'overdue',
} as const;

export type ProgressState = (typeof PROGRESS_STATE)[keyof typeof PROGRESS_STATE];

export const PROGRESS_STATE_MIRRORS_WIRE: SameSet<ProgressState, components['schemas']['ProgressEntryDto']['state']> = true;

/**
 * Whether a shared figure comes from a draft or a filed report (task 250; FR-223, FR-224 behaviour 2) — the mirror of
 * `apps/api`'s `SHARED_REPORT_STATE`, which S-47 and S-48 mark every figure with and S-48 filters by. Held to the
 * generated enum at compile time.
 */
export const SHARED_REPORT_STATE = {
  DRAFT: 'draft',
  FILED: 'filed',
} as const;

export type SharedReportState = (typeof SHARED_REPORT_STATE)[keyof typeof SHARED_REPORT_STATE];

export const SHARED_REPORT_STATE_MIRRORS_WIRE: SameSet<
  SharedReportState,
  components['schemas']['FigureRowDto']['figuresFrom']
> = true;

const SHARED_REPORT_STATES: readonly string[] = Object.values(SHARED_REPORT_STATE);

/** Whether an unvalidated value — S-48's `from` in the address — is one of the two. */
export const isSharedReportState = (value: unknown): value is SharedReportState =>
  typeof value === 'string' && SHARED_REPORT_STATES.includes(value);
