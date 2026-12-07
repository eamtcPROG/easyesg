import { DomainError } from '@api/app/filters/domain.error';
import { ProblemType, type ProblemTypeSlug } from '@api/app/filters/problem-types';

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
