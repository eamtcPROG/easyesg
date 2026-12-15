import { DomainError } from '@api/app/filters/domain.error';
import { ProblemType, type ProblemTypeSlug } from '@api/app/filters/problem-types';
import type { AdvisorAccessStanding } from '../models/advisor-entry.model';

/**
 * The advisor relationship's refusals (task 116; FR-192 … FR-197; §12.5.6's task-182 advisor row, 182/142, 182/146,
 * 182/147). A wrong actor — a client member acting for the firm, the firm acting for the client, a direct SME acting as
 * a firm — is `identity`'s `InsufficientRoleError` (403 `insufficient-role`, 182/147), not a refusal of this file's.
 */

/**
 * No relationship by that id that the bound organization is a side of. The row policy answers both sides and nobody
 * else, so *not yours* and *not there* are one answer, as they are for a member.
 */
export class RelationshipNotFoundError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.NotFound;
  readonly status = 404;

  constructor() {
    super('core.advisor.relationship_not_found');
  }
}

/**
 * The relationship is not in a state the act starts from — a grant of what was already declined, a revocation of what
 * the firm already ended, or the second of two acts racing. A state refusal, 409 `conflict`; the row as it stands is
 * what the reader reloads.
 */
export class RelationshipStateConflictError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.Conflict;
  readonly status = 409;

  constructor() {
    super('core.advisor.state_conflict');
  }
}

/** A grant's last day before today in its own zone (182/142) — 400 `validation-failed`, nothing stored. */
export class ExpiryBeforeTodayError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('core.advisor.expiry_before_today');
  }
}

/** A grant naming an entity the client does not hold, or an expiry that is not a real day in a real zone. */
export class GrantInvalidError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('core.advisor.grant_invalid');
  }
}

/**
 * A request to a client the firm already has a `pending` or `active` relationship with (182/146) — 409 `conflict`,
 * nothing created. Answered only where nothing else the address named was created (§12.5.6's task-116 row (5)).
 */
export class RelationshipAlreadyOpenError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.Conflict;
  readonly status = 409;

  constructor() {
    super('core.advisor.relationship_open');
  }
}

/** A request inside the throttle's window since the firm last asked that client (182/146) — 429 `rate-limited`. */
export class AdvisorRequestThrottledError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.RateLimited;
  readonly status = 429;

  constructor() {
    super('core.advisor.request_throttled');
  }
}

/**
 * The throttle cannot be read, so no request can be judged by it — 503, nothing created. Fails closed, as the support
 * channel does: a request let through unthrottled is the repeated unsolicited request 182/146 exists to stop.
 */
export class AdvisorRequestsUnavailableError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.AdvisorRequestsUnavailable;
  readonly status = 503;

  constructor() {
    super('core.advisor.requests_unavailable');
  }
}

/**
 * The access code's lifetime cannot be read (task 119.5; §12.5.6's task-119 row (2)) — 503, no code minted. Fails
 * closed, as the throttle does: a code with no stated end is not one the dialogue could describe.
 */
export class AdvisorCodesUnavailableError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.AdvisorCodesUnavailable;
  readonly status = 503;

  constructor() {
    super('core.advisor.codes_unavailable');
  }
}

/**
 * An access code asked for by an organization whose type holds no reports (task 119.5): a firm is nobody's client
 * (§12.5.6's task-116 row (6)), so it has nothing a code could open. 409 `organization-holds-no-reports`, the state
 * refusal task 116.1 named, worded for this act.
 */
export class AccessCodeForFirmError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.OrganizationHoldsNoReports;
  readonly status = 409;

  constructor() {
    super('core.advisor.code_for_firm');
  }
}

/**
 * A staff scope set on the firm's Advisor Administrator, whom no scope binds (182/144) — 409 `conflict`: the request
 * is understood, and the member's role is what makes a scope meaningless.
 */
export class StaffScopeOnAdministratorError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.Conflict;
  readonly status = 409;

  constructor() {
    super('core.advisor.staff_scope_administrator');
  }
}

/** A staff scope naming a client the firm has no `pending` or `active` relationship with (row (7)) — 400. */
export class StaffScopeInvalidError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('core.advisor.staff_scope_invalid');
  }
}

/**
 * Entry into a client refused (task 117.1; FR-199 AC-2 … AC-4, FR-191 AC-2, FR-197 AC-1; 182/147, §12.5.6's task-117
 * row). **It carries the standing as a problem extension**, as `invitation-not-acceptable` does, and a message per
 * standing, so each reads NFR-79's three parts in its own words. Raised by the switch, and by `AuthGuard` on the request
 * that finds a session inside a client it can no longer enter — after clearing the session's choice (182/143). **Since
 * task 267 it carries the client's name too**, as `organizationName` where a relationship copies one, so S-37 can name
 * the client the person was taken out of (`design_spec.md` S-37; §12.5.6's task-267 row).
 */
export class AdvisorAccessRefusedError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.AdvisorAccessRefused;
  readonly status = 403;

  readonly standing: AdvisorAccessStanding;

  constructor(refusal: { readonly standing: AdvisorAccessStanding; readonly clientName: string | null }) {
    super(`core.advisor.access_refused.${refusal.standing}`, undefined, {
      standing: refusal.standing,
      ...(refusal.clientName === null ? {} : { organizationName: refusal.clientName }),
    });
    this.standing = refusal.standing;
  }
}
