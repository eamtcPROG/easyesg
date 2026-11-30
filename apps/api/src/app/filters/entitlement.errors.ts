import { DomainError } from './domain.error';
import { ProblemType, type ProblemTypeSlug } from './problem-types';

/**
 * AD-5's two refusals, as a gated route raises them (task 54.2; `architecture.md` §12.5.6's task-54.2 row (4)).
 *
 * **In `app/` because the guard that raises them is cross-cutting**: every gated seam is in some module, and the
 * refusal must read the same whichever one it is. The seat gates raise their own, in `identity/access`, because what
 * a seat block says to an administrator — and withholds from an invitee — is that module's (FR-102 behaviour 6).
 *
 * **Which of the two is the decision's shape, never a list of keys**: a deny carrying a `limit` is a ceiling's, and
 * anything else is a switch's. Keys are catalogue data (182/68), so a refusal that branched on the key's name would be
 * plan logic in the capability, which FR-100 forbids.
 */

/** What a refusal may offer as the way out. FR-102 asks for the upgrade path; none exists until task 63.1. */
interface UpgradePath {
  readonly upgradePathKey?: string;
}

const withUpgradePath = ({ upgradePathKey }: UpgradePath): Record<string, unknown> =>
  upgradePathKey === undefined ? {} : { upgradePathKey };

/**
 * UC-150: a ceiling reached (FR-102). `limit` and `used` are extension members, the names `EntitlementDecision` gives
 * them and the ones S-16's seat block already reads; 409 on `AlreadyMemberError`'s reading — nothing about the
 * request is invalid, the organization's consumption refuses it.
 */
export class EntitlementQuotaExceededError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.EntitlementQuotaExceeded;
  readonly status = 409;

  constructor(refusal: { readonly limit: number; readonly used: number } & UpgradePath) {
    super(
      'platform.entitlement.quota_exceeded',
      { limit: refusal.limit },
      { limit: refusal.limit, used: refusal.used, ...withUpgradePath(refusal) },
    );
  }
}

/**
 * A switch the organization's plan does not hold — the capability itself, not an amount of it. 403: the request is
 * understood and the organization is not entitled to it, which is the role refusal's reading one axis over.
 */
export class EntitlementNotGrantedError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.EntitlementNotGranted;
  readonly status = 403;

  constructor(refusal: UpgradePath = {}) {
    super('platform.entitlement.not_granted', undefined, withUpgradePath(refusal));
  }
}
