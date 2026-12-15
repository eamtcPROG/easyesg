import { Injectable } from '@nestjs/common';
import {
  ENTITLEMENT_DECISION_KIND,
  type EntitlementDecision,
  type EntitlementPort,
} from '@api/contracts/entitlement.port';

/**
 * AD-5's null implementation: every key is granted, with no limit, no usage and no warning.
 *
 * **It is what makes `BILLING_ENABLED=false` a configuration rather than a flag** (§11.4 step 6,
 * NFR-1): with the billing context off there is no plan, no subscription and no metering counter to
 * answer from, and the compliance core must still serve UC-17 … UC-48 through the same port it
 * consults with billing on. So the core never branches on the flag — it asks, and this answers.
 *
 * **It is bound in both modes until task 54.5** (project owner, 30 Nov 2026; §12.5.6's task-54.1
 * row). With billing on, AD-5's answer is computed from the plan catalogue, and until Stage 9 builds
 * that there is no plan to deny against. 54.5 replaces the billing-on binding in
 * `entitlement.module.ts`; no consumer moves, because every consumer holds the port.
 *
 * **The answer carries nothing but the kind.** A `limit` here would have to be a number standing for
 * *unbounded*, which a caller would compare against as though it were a ceiling; how an unbounded
 * answer is represented where a caller needs a ceiling is task 54.2's recorded question (§12.5.6's
 * task-142 row, point (c)), not something this class settles by picking a sentinel.
 */
@Injectable()
export class NullEntitlement implements EntitlementPort {
  /** The query is not read: the answer is the same for every organization, key and amount. */
  check(): Promise<EntitlementDecision> {
    return Promise.resolve({ kind: ENTITLEMENT_DECISION_KIND.ALLOW });
  }
}
