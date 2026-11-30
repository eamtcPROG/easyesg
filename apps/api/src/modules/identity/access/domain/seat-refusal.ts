import { ENTITLEMENT_DECISION_KIND, type EntitlementDecision } from '@api/contracts/entitlement.port';
import { EntitlementNotGrantedError } from '@api/app/filters/entitlement.errors';
import { AcceptanceBeyondSeatAllowanceError, SeatAllowanceReachedError } from '../errors/seat.errors';

/**
 * What the two seat gates answer for the port's decision on `org.seats.max` (task 54.2; `architecture.md` §12.5.6's
 * task-54.2 row (2)) — pure, beside `refusalOf`, which the general path reads, because a seat's refusal says more to
 * an administrator and less to an invitee than a general ceiling's.
 *
 * **Both gates ask after their write, with the count that write leaves** (`held`), so the plan's ceiling is compared
 * with the transaction's own rows under the organization's seat lock — task 142's ordering, kept: at the last seat an
 * issue holds as many seats as the ceiling and passes, and one past it is denied. An acceptance moves no count, so it
 * is denied only for an organization already over its ceiling.
 */

/**
 * The issue gate's refusal. `used` excludes the refused invitation, which rolls back with the request. A deny with no
 * `limit` is a plan holding no seats at all — a switch's answer — and is refused as one.
 */
export function issueRefusal(input: {
  readonly decision: EntitlementDecision;
  readonly held: number;
}): SeatAllowanceReachedError | EntitlementNotGrantedError | null {
  const { decision, held } = input;
  if (decision.kind !== ENTITLEMENT_DECISION_KIND.DENY) return null;
  const { limit, upgradePathKey } = decision;
  if (limit === undefined) return new EntitlementNotGrantedError({ upgradePathKey });
  return new SeatAllowanceReachedError({ limit, used: held - 1, upgradePathKey });
}

/** The acceptance gate's refusal: the same deny, told to a link holder, who is shown no count (FR-102 behaviour 6). */
export function acceptanceRefusal(decision: EntitlementDecision): AcceptanceBeyondSeatAllowanceError | null {
  return decision.kind === ENTITLEMENT_DECISION_KIND.DENY ? new AcceptanceBeyondSeatAllowanceError() : null;
}
