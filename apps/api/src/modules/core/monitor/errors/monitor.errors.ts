import { DomainError } from '@api/app/filters/domain.error';
import { ProblemType, type ProblemTypeSlug } from '@api/app/filters/problem-types';
import type { MonitorAccessStanding } from '../models/monitor-entry.model';

/**
 * The monitoring relationship's refusals (task 245; FR-213 … FR-217; `architecture.md` §12.5.6's task-245 row). A
 * wrong actor — an organization that is not a monitor, or an officer doing the Administrator's part — is `identity`'s
 * `InsufficientRoleError` (403 `insufficient-role`, row (7)), not a refusal of this file's.
 */

/** No relationship of the monitor's by that id — *not yours* and *not there* are one answer. */
export class MonitorRelationshipNotFoundError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.NotFound;
  readonly status = 404;

  constructor() {
    super('core.monitor.relationship_not_found');
  }
}

/** The relationship has already closed — answered, ended or expired — or a second act raced the first (409). */
export class MonitorStateConflictError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.Conflict;
  readonly status = 409;

  constructor() {
    super('core.monitor.state_conflict');
  }
}

/** A relationship with that client is open, or a request to that address waits (row (3)) — 409, nothing created. */
export class MonitorRelationshipOpenError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.Conflict;
  readonly status = 409;

  constructor() {
    super('core.monitor.relationship_open');
  }
}

/** A request inside the throttle's window since the monitor last asked that client (row (3)) — 429. */
export class MonitorRequestThrottledError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.RateLimited;
  readonly status = 429;

  constructor() {
    super('core.monitor.request_throttled');
  }
}

/** An invitation past the day's cap (row (4)) — 429, nothing created. */
export class MonitorInvitationCapError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.RateLimited;
  readonly status = 429;

  constructor() {
    super('core.monitor.invitation_cap');
  }
}

/** The throttle or the cap cannot be read, so no request can be judged — 503, failing closed. */
export class MonitorRequestsUnavailableError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.MonitorRequestsUnavailable;
  readonly status = 503;

  constructor() {
    super('core.monitor.requests_unavailable');
  }
}

/** A limit on the monitor's Administrator, whom no assignment binds (FR-214 behaviour 2) — 409. */
export class OfficerLimitOnAdministratorError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.Conflict;
  readonly status = 409;

  constructor() {
    super('core.monitor.limit_administrator');
  }
}

/** A limit naming a client with no open relationship to the monitor (row (8)) — 400, nothing saved. */
export class OfficerLimitInvalidError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('core.monitor.limit_invalid');
  }
}

/** A grant's last day before today in its zone (FR-218 behaviour 2, as FR-195's) — 400, nothing granted. */
export class MonitorExpiryBeforeTodayError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('core.monitor.expiry_before_today');
  }
}

/** A grant's last day that is not a real day in a real zone — 400, nothing granted. */
export class MonitorGrantInvalidError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('core.monitor.grant_invalid');
  }
}

/**
 * No open report request by that id on this side (task 247.1) — not the organization's, withdrawn, or its relationship
 * no longer active (`architecture.md` §12.5.6's task-247 row (c)); *not yours* and *not there* are one answer.
 */
export class ReportRequestNotFoundError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.NotFound;
  readonly status = 404;

  constructor() {
    super('core.monitor.report_request_not_found');
  }
}

/** A client asked already has an open request for that year (row (b)) — 409, nothing recorded. */
export class ReportRequestOpenError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.Conflict;
  readonly status = 409;

  constructor() {
    super('core.monitor.report_request_open');
  }
}

/** A due date before today in Chișinău (OQ-12; row (3)) — 400, nothing recorded. */
export class ReportRequestDueBeforeTodayError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('core.monitor.due_before_today');
  }
}

/** A due date that is not a real day — 400, nothing recorded. */
export class ReportRequestDueInvalidError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('core.monitor.due_invalid');
  }
}

/** A report the client named that is none of its own, or has been deleted — 404, nothing named. */
export class NamedReportNotFoundError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.NotFound;
  readonly status = 404;

  constructor() {
    super('core.monitor.named_report_not_found');
  }
}

/** A report of another year, or of a narrower scope than asked (OQ-12; row (2)) — 409, nothing named. */
export class NamedReportNotAnsweringError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.Conflict;
  readonly status = 409;

  constructor() {
    super('core.monitor.report_not_answering');
  }
}

/**
 * Entry into a client through a monitoring organization refused (task 248.1; FR-225 AC-3, AC-5, FR-219 behaviour 3;
 * §12.5.6's task-248 row (c)) — at the switch, and at every request while the session names the client, so a revocation
 * reaches the officer at their next request. Its `standing` says why and `organizationName` which client, for S-37.
 */
export class MonitoringAccessRefusedError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.MonitoringAccessRefused;
  readonly status = 403;

  readonly standing: MonitorAccessStanding;

  constructor(refusal: { readonly standing: MonitorAccessStanding; readonly clientName: string | null }) {
    super(`core.monitor.access_refused.${refusal.standing}`, undefined, {
      standing: refusal.standing,
      ...(refusal.clientName === null ? {} : { organizationName: refusal.clientName }),
    });
    this.standing = refusal.standing;
  }
}

/**
 * A reminder about a request S-47 does not show as overdue (task 251.2; FR-228 behaviour 5) — 409, nobody reminded: a
 * client is reminded of a due date it has missed, not one still ahead or a report already filed.
 */
export class ReportRequestNotOverdueError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.Conflict;
  readonly status = 409;

  constructor() {
    super('core.monitor.reminder_not_overdue');
  }
}

/** A request reminded within the last 24 hours (task 251.2; FR-228 behaviour 5; OQ-13) — 429, nobody reminded. */
export class MonitorReminderThrottledError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.RateLimited;
  readonly status = 429;

  constructor() {
    super('core.monitor.reminder_throttled');
  }
}

/** A reminder's note past its 500 characters (task 251.2; OQ-13) — 400, nobody reminded. The DTO refuses it first. */
export class MonitorReminderInvalidError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('core.monitor.reminder_invalid');
  }
}
