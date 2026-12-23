import { DomainError } from '@api/app/filters/domain.error';
import { ProblemType, type ProblemTypeSlug } from '@api/app/filters/problem-types';

/** A-05's refusals (task 67.8) — each names its resolution in its catalogue entry (NFR-79). */

/** A payload the family's reader would not read — refused before anything is written (182/50, 182/51). */
export class RulesPayloadRefusedError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('platform.rules.payload_refused');
  }
}

/** A set or its draft a colleague changed after this operator read it. */
export class RulesChangedError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.Conflict;
  readonly status = 409;

  constructor() {
    super('platform.rules.changed');
  }
}

/** A family A-05 does not publish. */
export class RulesFamilyUnknownError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.NotFound;
  readonly status = 404;

  constructor() {
    super('platform.rules.family_unknown');
  }
}

/** A window that ends before it starts, or on the day it does. */
export class RulesWindowInvalidError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('platform.rules.window_invalid');
  }
}

/** A window on a family that applies with no end. */
export class RulesWindowUndatedError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('platform.rules.window_undated');
  }
}

/** A window that meets a published one it neither is nor may end; the revision is named for the operator. */
export class RulesWindowOverlapsError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.Conflict;
  readonly status = 409;

  constructor(input: { readonly revision: number }) {
    super('platform.rules.window_overlaps', { revision: String(input.revision) });
  }
}

/** A revision that opened its window, which has none before it to go back to. */
export class RulesNothingToRevertError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.Conflict;
  readonly status = 409;

  constructor() {
    super('platform.rules.nothing_to_revert');
  }
}

/** A count of a change's reach that was never asked for, or was removed a day after it was (task 296). */
export class RulesReachUnknownError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.NotFound;
  readonly status = 404;

  constructor() {
    super('platform.rules.reach_unknown');
  }
}
