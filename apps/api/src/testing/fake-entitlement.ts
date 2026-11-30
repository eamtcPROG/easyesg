import {
  ENTITLEMENT_DECISION_KIND,
  type EntitlementDecision,
  type EntitlementPort,
  type EntitlementQuery,
} from '@api/contracts/entitlement.port';

/**
 * An entitlement port holding one ceiling, for the specs of the seams that ask it (task 54.2).
 *
 * **It models the billing implementation's comparison, not a canned answer**: with `held` given — the count a seat
 * gate made itself — it allows while `held` is within the ceiling and denies one past it, carrying `limit` and `used`
 * as AD-5's decision does. That comparison is what task 142's gates made themselves, so the specs that held those
 * gates' edges (the last seat admitted, one past it refused) still hold them, now across the port. `null` is a plan
 * setting no ceiling — the null implementation's answer.
 *
 * `asked` records every query, so a spec can pin which organization a gate asked about.
 */
export class FakeEntitlement implements EntitlementPort {
  readonly asked: EntitlementQuery[] = [];

  constructor(private readonly ceiling: number | null) {}

  check(query: EntitlementQuery): Promise<EntitlementDecision> {
    this.asked.push(query);
    if (this.ceiling === null) return Promise.resolve({ kind: ENTITLEMENT_DECISION_KIND.ALLOW });

    const used = query.held ?? query.requested ?? 0;
    const kind = used <= this.ceiling ? ENTITLEMENT_DECISION_KIND.ALLOW : ENTITLEMENT_DECISION_KIND.DENY;
    return Promise.resolve({ kind, limit: this.ceiling, used });
  }
}
