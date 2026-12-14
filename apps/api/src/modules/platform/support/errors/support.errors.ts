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
 * Support access given with no report named (task 238; §12.5.6's task-238 row (5)): a grant with a request opens one
 * report, so one is required. Nothing was recorded.
 */
export class SupportAccessWithoutReportError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('platform.support.access_without_report');
  }
}

/**
 * Support access given by a member who is not an Organization Administrator (task 238; the task-227 row (15)'s
 * *declined: any member*). Nothing was recorded — the reader is told to send it without access.
 */
export class SupportAccessNotAdministratorError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.InsufficientRole;
  readonly status = 403;

  constructor() {
    super('platform.support.access_not_administrator');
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

/**
 * A visitor's request carrying a file (task 237; §12.5.6's task-237 row (2)): a member attaches, a visitor does not —
 * a visitor's only ration is five requests to an address they typed. Nothing was recorded.
 */
export class SupportAttachmentsNotAdmittedError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('platform.support.attachments_not_admitted');
  }
}

/** A sixth file on one request (task 237; row (4)). Nothing was recorded. */
export class SupportAttachmentsTooManyError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('platform.support.attachments_too_many');
  }
}

/** A request's files past 20 MB together (task 237; row (4)) — 413, the task-259 row (5)'s status. Nothing was recorded. */
export class SupportAttachmentsTooLargeError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.PayloadTooLarge;
  readonly status = 413;

  constructor() {
    super('platform.support.attachments_too_large');
  }
}

/**
 * A file whose bytes are none of the eight kinds, or whose name is empty or past 255 characters (task 237; row (4)).
 * The file is named as the reader called it, so they know which one to change. Nothing was recorded.
 */
export class SupportAttachmentRefusedError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor(fileName: string) {
    super('platform.support.attachment_refused', { fileName });
  }
}

/**
 * A link to a file that answers nothing (task 237; row (3)): expired, forged, or to a file refused, not checked or
 * purged — one answer for all of them, so a link says nothing of which.
 */
export class SupportAttachmentUnavailableError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.NotFound;
  readonly status = 404;

  constructor() {
    super('platform.support.attachment_unavailable');
  }
}

/** A-22's mark names no request on record — purged after its 24 months, or never sent (task 239). */
export class SupportRequestNotFoundError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.NotFound;
  readonly status = 404;

  constructor() {
    super('platform.support.request_not_found');
  }
}

/**
 * A-22's mark to the status the request already has (task 239; §12.5.6's task-239 row (1)) — nothing changed, so no
 * row is written to the log, as A-24's publication that changes nothing is refused.
 */
export class SupportRequestStatusUnchangedError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.Conflict;
  readonly status = 409;

  constructor() {
    super('platform.support.status_unchanged');
  }
}

/**
 * A data-subject request recorded, or corrected onto another ticket, under a reference naming no request on record
 * (task 196; §12.5.6's task-196 row (4)) — the slug support access answers for the same reason. Nothing was recorded.
 */
export class DataSubjectRequestTicketUnknownError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.TicketReferenceUnknown;
  readonly status = 422;

  constructor() {
    super('platform.support.data_request.ticket_unknown');
  }
}

/** The day fulfilled is no calendar day, or is after today in Chișinău (task 196; row (4)). Nothing was recorded. */
export class DataSubjectRequestFulfilmentInvalidError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('platform.support.data_request.fulfilment_invalid');
  }
}

/** The day fulfilled is before the day the ticket was sent (task 196; row (4)). Nothing was recorded. */
export class DataSubjectRequestFulfilledBeforeReceivedError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('platform.support.data_request.fulfilled_before_received');
  }
}

/** The categories do not fit the kind (task 196; row (3), `domain/data-subject-request.ts`). Nothing was recorded. */
export class DataSubjectRequestCategoriesError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('platform.support.data_request.categories_unfit');
  }
}

/** A record of this kind already stands for the ticket (task 196; row (2)): a mistake in it is corrected. */
export class DataSubjectRequestAlreadyRecordedError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.Conflict;
  readonly status = 409;

  constructor() {
    super('platform.support.data_request.already_recorded');
  }
}

/** A correction names no record kept (task 196; row (2)). */
export class DataSubjectRequestNotFoundError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.NotFound;
  readonly status = 404;

  constructor() {
    super('platform.support.data_request.not_found');
  }
}

/** A correction of a record already corrected (task 196; row (2)): the one that replaced it is the one to correct. */
export class DataSubjectRequestReplacedError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.Conflict;
  readonly status = 409;

  constructor() {
    super('platform.support.data_request.already_replaced');
  }
}

/** A correction that states what the record already states (task 196; row (2)): nothing to write for six years. */
export class DataSubjectRequestUnchangedError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.Conflict;
  readonly status = 409;

  constructor() {
    super('platform.support.data_request.correction_unchanged');
  }
}

/**
 * An erasure refused because the person is the only administrator of an organization other people are members of (task
 * 197; §12.5.6's task-197 row (1); FR-60) — S-16's refusal for the same reason, and its slug. Nothing was erased. A-22
 * names the organizations before the erasure is asked for, so this is what a membership changed meanwhile meets.
 */
export class RequesterLastAdministratorError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.LastAdministrator;
  readonly status = 409;

  constructor() {
    super('platform.support.erasure.last_administrator');
  }
}

/** An erasure is already on record for the ticket (task 197; §12.5.6's task-197 row (2)). Nothing was erased. */
export class RequesterAlreadyErasedError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.Conflict;
  readonly status = 409;

  constructor() {
    super('platform.support.erasure.already_recorded');
  }
}

/**
 * An export asked for a ticket with no account behind it (task 198; §12.5.6's task-198 row (2)): the sender was signed
 * out and nobody is registered at the address, or the account is gone. There is no member whose data to give, and nothing
 * was recorded.
 */
export class RequesterHasNoAccountError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.Conflict;
  readonly status = 409;

  constructor() {
    super('platform.support.member_export.no_account');
  }
}
