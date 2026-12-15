import { DomainError } from '@api/app/filters/domain.error';
import { ProblemType, type ProblemTypeSlug } from '@api/app/filters/problem-types';

/**
 * The seat gates' refusals — first the interim ceiling's (task 142), since task 54.2 the plan's `org.seats.max`
 * through `ENTITLEMENT_PORT` (`architecture.md` §12.5.6's task-54.2 row (2)).
 *
 * **In `identity/access` because a seat is the union's**, which is this module's subject: the gates
 * that raise these, `IssueInvitation` and `AcceptInvitation`, live in `identity/invitation`, and they
 * refuse about a number neither of that module's aggregates holds alone.
 *
 * **The problem type is `entitlement-quota-exceeded`, the one every ceiling raises** (`EntitlementQuotaExceededError`
 * in `app/filters/` is the general path's). These two are the seats' own because of what each says: the
 * administrator's carries the count and names the seats' way out; the invitee's carries nothing. `409`, on `AlreadyMemberError`'s reading: nothing
 * about the request is invalid; the organization's state refuses it.
 */

export interface SeatCount {
  /** The ceiling in force. FR-102's *limit*, and `EntitlementDecision.limit`'s name. */
  readonly limit: number;
  /** Seats held as the refusal leaves them — the refused write excluded, since it rolls back. */
  readonly used: number;
  /** FR-102's upgrade path, where the decision names one — none until task 63.1. */
  readonly upgradePathKey?: string;
}

/**
 * UC-60 refused: every seat is held, so the invitation would take one past the ceiling (UX-50,
 * FR-102).
 *
 * **It carries `limit` and `used` as extension members**, which is what FR-102 asks a quota block to
 * state and what S-16's gate reads — the administrator is looking at the list those numbers count, so
 * nothing is disclosed that the screen does not already show. The way out names revoking an
 * invitation or removing someone's access, because a lapsed invitation holds a seat too; FR-102's
 * upgrade path rides along once a decision names one, and none does until task 63.1 (its note).
 */
export class SeatAllowanceReachedError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.EntitlementQuotaExceeded;
  readonly status = 409;

  constructor(count: SeatCount) {
    const { upgradePathKey, ...counted } = count;
    super(
      'identity.seats.allowance_reached',
      { limit: count.limit },
      upgradePathKey === undefined ? { ...counted } : { ...counted, upgradePathKey },
    );
  }
}

/**
 * UC-15 refused: the organization is already over its ceiling, so accepting would create a
 * membership beyond it.
 *
 * **Reachable only when the ceiling was lowered after the invitation was issued** — a plan changed
 * to a smaller one, say. An invitation
 * takes its seat the moment it is sent, so an ordinary acceptance at a full organization moves no
 * count and is admitted. That is what keeps UC-60's gate from punishing an invitee for the
 * inviter's organization: the invitee is refused only when the organization has broken its own
 * ceiling since.
 *
 * **No extension members, unlike the administrator's refusal.** The caller holds a link, not a
 * membership, and an organization's head count is not something a link entitles its bearer to read.
 * The invitation is left pending — the refusal rolls the acceptance back whole — so the same link
 * works once a seat is freed, which is the way out the message names.
 */
export class AcceptanceBeyondSeatAllowanceError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.EntitlementQuotaExceeded;
  readonly status = 409;

  constructor() {
    super('identity.seats.acceptance_refused');
  }
}
