/**
 * FR-228's notices of a monitoring relationship and its report requests — **one category, `monitoring.relationship`,
 * for every notice below** (task 251.1; UC-233, UC-235; `architecture.md` §12.5.6's task-251 row (1)). In `contracts/`
 * beside `advisor-relationship-notice.ts`, for its reason: the category's specimen is here, and the spellings below are
 * the catalogue's own copy of these vocabularies, in `notification.monitoring.relationship`, whose every message selects
 * on `notice` and, where the reader matters, on `side`. **Each value is one word**, never a member's name in snake_case:
 * a `select` arm in snake_case is what the catalogues' identifier check (`message-content.spec.ts`) refuses as an internal
 * identifier, so `access` stands for the access request and `requested` for the report's.
 */

/** Which change the notice tells — the wording's first choice. */
export const MONITORING_NOTICE = {
  /** A monitor asked the client for access (UC-218) — to the client's administrators. */
  ACCESS_REQUESTED: 'access',
  /** The client granted it (UC-221) — to the monitor. */
  GRANTED: 'granted',
  /** The client declined it (UC-222) — to the monitor. */
  DECLINED: 'declined',
  /** The client revoked the grant (UC-223) — to the monitor. */
  REVOKED: 'revoked',
  /** The monitor ended the relationship or withdrew its request (UC-220) — to both sides, but the person who acted. */
  ENDED: 'ended',
  /** The grant's last day falls at one of the category's lead times (FR-219 behaviour 6) — to both sides. */
  EXPIRING: 'expiring',
  /** The grant's last day passed (FR-219 behaviour 5) — to both sides. */
  EXPIRED: 'expired',
  /** The monitor asked for a report (UC-225) — to the client's administrators. */
  REPORT_REQUESTED: 'requested',
  /** The monitor changed a request's year, scope or due date (UC-226) — to the client's administrators. */
  REPORT_CHANGED: 'changed',
  /** The monitor withdrew a request (UC-226) — to the client's administrators. */
  REPORT_WITHDRAWN: 'withdrawn',
  /** The client named the report that answers a request (UC-227) — to the monitor. */
  REPORT_NAMED: 'named',
  /** The client marked a named report filed (UC-235 step 2) — to the monitor. */
  REPORT_FILED: 'filed',
  /** The monitor reminded a late client (UC-233) — to the client's administrators and the named report's editors. */
  REMINDER: 'reminder',
} as const;

export type MonitoringNotice = (typeof MONITORING_NOTICE)[keyof typeof MONITORING_NOTICE];

const NOTICES: readonly string[] = Object.values(MONITORING_NOTICE);

/** Whether an unvalidated value — an outbox payload's — names a notice. Beside the vocabulary it narrows to. */
export const isMonitoringNotice = (value: unknown): value is MonitoringNotice =>
  typeof value === 'string' && NOTICES.includes(value);

/** Which side the reader is: the client's people read the monitor's name, the monitor's the client's. */
export const MONITORING_NOTICE_SIDE = {
  CLIENT: 'client',
  MONITOR: 'monitor',
} as const;

export type MonitoringNoticeSide = (typeof MONITORING_NOTICE_SIDE)[keyof typeof MONITORING_NOTICE_SIDE];

/** Whether a reminder carries a note — the wording's `hasNote` select, `note` being empty where it does not. */
export const MONITORING_NOTE = { YES: 'yes', NO: 'no' } as const;

export type MonitoringNote = (typeof MONITORING_NOTE)[keyof typeof MONITORING_NOTE];

/**
 * The word a request's scope is written by — the wording's `scope` select. **Not the scope's own value**: `basic_and_
 * comprehensive` is a snake_case token, which the catalogues' identifier check (`message-content.spec.ts`) rightly reads
 * as one when it names a `select` arm, so the notice chooses by a word of its own, as a support mail's role does
 * (task 236).
 */
export const MONITORING_SCOPE_WORD = { BASIC: 'basic', COMPREHENSIVE: 'comprehensive' } as const;

export type MonitoringScopeWord = (typeof MONITORING_SCOPE_WORD)[keyof typeof MONITORING_SCOPE_WORD];

/** A parameter a notice does not carry — empty, so no select of the wording reads it. */
export const NO_MONITORING_PARAM = '';

/**
 * What the notice carries, fixed when it is raised (§12.5.6's task-50.1 row (18)). A request's notices carry its year —
 * as text, so ICU does not group it — its scope and its due date, a legal date (NFR-34) written in each reader's
 * language; a relationship's carry none of them, each empty. An expiring notice carries the days left. A type rather than an interface, so `raise()`'s parameters
 * accept it.
 */
export type MonitoringNoticeParams = {
  readonly notice: MonitoringNotice;
  readonly side: MonitoringNoticeSide;
  readonly monitorName: string;
  readonly clientName: string;
  readonly fiscalYear: string;
  readonly scope: MonitoringScopeWord | typeof NO_MONITORING_PARAM;
  readonly dueDate: { readonly calendarDate: string } | typeof NO_MONITORING_PARAM;
  readonly hasNote: MonitoringNote;
  readonly note: string;
  /** The days left before the grant's last day — an expiring notice's, the wording's `plural`; 0 on every other. */
  readonly daysRemaining: number;
};
