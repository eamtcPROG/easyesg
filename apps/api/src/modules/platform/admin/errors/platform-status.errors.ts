import { DomainError } from '@api/app/filters/domain.error';
import { ProblemType, type ProblemTypeSlug } from '@api/app/filters/problem-types';
import {
  PLATFORM_STATUS_FAULT,
  type PlatformStatusFault,
} from '@api/modules/platform/support/domain/platform-status';

/**
 * A-24's refusals (task 233; §12.5.6's task-233 row (6)) — each names its resolution, per NFR-79, in the catalogue entry
 * its key points at.
 */

/** One key per fault, because the way out differs: a missing Romanian text is written, an inverted window is reset. */
const INVALID_KEY = {
  [PLATFORM_STATUS_FAULT.STATE_UNKNOWN]: 'platform.admin.platform_status_invalid.state_unknown',
  [PLATFORM_STATUS_FAULT.MESSAGE_SOURCE_MISSING]: 'platform.admin.platform_status_invalid.message_source_missing',
  [PLATFORM_STATUS_FAULT.MESSAGE_TOO_LONG]: 'platform.admin.platform_status_invalid.message_too_long',
  [PLATFORM_STATUS_FAULT.MAINTENANCE_ORDER]: 'platform.admin.platform_status_invalid.maintenance_order',
  [PLATFORM_STATUS_FAULT.MAINTENANCE_OVER]: 'platform.admin.platform_status_invalid.maintenance_over',
} as const satisfies Record<PlatformStatusFault, string>;

/** A status the card could not state — the first fault, in the order A-24 lays its fields out. */
export class PlatformStatusInvalidError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor(fault: PlatformStatusFault) {
    super(INVALID_KEY[fault], undefined, { fault });
  }
}

/** Another operator put a newer revision in force after this one was read. */
export class PlatformStatusChangedError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.PlatformStatusChanged;
  readonly status = 409;

  constructor() {
    super('platform.admin.platform_status_changed');
  }
}

/** A save identical to what is in force — refused, not recorded in the audit log as a change that did not happen. */
export class PlatformStatusUnchangedError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.Conflict;
  readonly status = 409;

  constructor() {
    super('platform.admin.platform_status_unchanged');
  }
}
