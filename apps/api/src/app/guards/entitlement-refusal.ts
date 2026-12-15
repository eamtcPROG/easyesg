import { ENTITLEMENT_DECISION_KIND, type EntitlementDecision } from '@api/contracts/entitlement.port';
import { EntitlementNotGrantedError, EntitlementQuotaExceededError } from '../filters/entitlement.errors';

/**
 * What a gated route answers for one decision of AD-5's — the one place that reads a decision's shape (task 54.2;
 * `architecture.md` §12.5.6's task-54.2 row (4)).
 *
 * **Pure, so its whole input space is a property** (NFR-88's property-based tests over the entitlement checks; the
 * task-212 row (5)): `entitlement-refusal.spec.ts` generates decisions rather than listing them, because the defect
 * worth catching is the arm nobody wrote an example for — a warning refused, or a deny admitted.
 *
 * - **Allow and allow-with-warning admit.** The warning is the caller's to show (§6.8's `WARNING` message), never a
 *   refusal: FR-101's warning comes *before* the limit.
 * - **A deny with a `limit` is a ceiling reached**: 409, with `limit` and `used`. A decision that omits `used` is read
 *   as at the limit, which is the least a deny at a ceiling can mean.
 * - **Any other deny is a switch not held**: 403.
 */
export function refusalOf(
  decision: EntitlementDecision,
): EntitlementQuotaExceededError | EntitlementNotGrantedError | null {
  if (decision.kind !== ENTITLEMENT_DECISION_KIND.DENY) return null;

  const { limit, upgradePathKey } = decision;
  if (limit !== undefined) {
    return new EntitlementQuotaExceededError({ limit, used: decision.used ?? limit, upgradePathKey });
  }
  return new EntitlementNotGrantedError({ upgradePathKey });
}
