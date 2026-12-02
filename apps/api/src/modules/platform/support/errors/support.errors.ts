import { DomainError } from '@api/app/filters/domain.error';
import { ProblemType, type ProblemTypeSlug } from '@api/app/filters/problem-types';

/**
 * No readable support address is in force (task 77; §12.5.6's task-77 row (5)). **Nothing was recorded**: a request
 * nobody is told of is worse than one the reader is asked to send again, so the reader is told to wait, as
 * `legal-controller-unavailable`'s reader is.
 */
export class SupportChannelUnavailableError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.SupportChannelUnavailable;
  readonly status = 503;

  constructor() {
    super('platform.support.channel_unavailable');
  }
}

/** A sixth request from one sender within fifteen minutes (row (6)). Nothing was recorded. */
export class SupportRequestThrottledError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.RateLimited;
  readonly status = 429;

  constructor() {
    super('platform.support.throttled');
  }
}

/**
 * A request with no session that gives no name or no address (row (3)). A signed-in reader is never asked, so this is a
 * visitor's alone — a check the DTO cannot make, since only the guard knows whether a session came.
 */
export class SupportSenderRequiredError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('platform.support.sender_required');
  }
}

/**
 * A module no registered version of the standard has (task 69.5; §12.5.6's task-69 row (3)). The DTO bounds the key's
 * length; which modules exist is the taxonomy's, read by the use case.
 */
export class SupportModuleUnknownError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('platform.support.module_unknown');
  }
}

/**
 * No readable platform status is in force (task 233; §12.5.6's task-233 row (5)). S-32 leaves its card out rather than
 * guess one; the way out is an operator's, publishing a status on A-24.
 */
export class PlatformStatusUnavailableError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.PlatformStatusUnavailable;
  readonly status = 503;

  constructor() {
    super('platform.support.status_unavailable');
  }
}

/**
 * A member's report the bound organization's row security does not let it read (task 236; §12.5.6's task-236 row (1)) —
 * unknown and another organization's are one answer, as every route over a report says. Nothing was recorded.
 */
export class SupportReportUnknownError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.NotFound;
  readonly status = 404;

  constructor() {
    super('platform.support.report_unknown');
  }
}
