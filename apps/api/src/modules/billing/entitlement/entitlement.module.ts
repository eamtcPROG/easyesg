import { Global, Module } from '@nestjs/common';
import { ENTITLEMENT_PORT } from '@api/contracts/entitlement.port';
import { NullEntitlement } from './providers/null-entitlement';
import { NullOrganizationPlans } from './providers/null-organization-plans';
import { ORGANIZATION_PLANS } from '@api/contracts/organization-plans.port';

/**
 * `billing/entitlement` — FR-99 … FR-105
 *
 * Implements contracts/entitlement.port. Key lookup, not a method per feature (AD-5).
 *
 * Boundary: `modules/core/**` and `modules/billing/**` may not import each other.
 * Both may import `contracts/**`. Enforced by dependency-cruiser, not by review.
 *
 * **`@Global` because the boundary leaves no other way to reach the port.** Every gated seam is in
 * `core/**` or `identity/**`, and `core-not-to-billing` refuses the import that would put this module
 * in their `imports`. So the provider is visible application-wide by its token, and a consumer
 * injects `ENTITLEMENT_PORT` from `contracts/` knowing nothing of where it is bound.
 *
 * **`NullEntitlement` is bound in both billing modes until task 54.5** (§12.5.6's task-54.1 row): with
 * billing off it is AD-5's answer for good; with billing on it stands in until Stage 9 computes
 * entitlements from the plan catalogue, and 54.5 replaces this binding for that mode alone.
 */
@Global()
@Module({
  // A-06's plan segment reads `ORGANIZATION_PLANS` (task 69), answered none for every organization until 54.4.
  providers: [
    { provide: ENTITLEMENT_PORT, useClass: NullEntitlement },
    { provide: ORGANIZATION_PLANS, useClass: NullOrganizationPlans },
  ],
  exports: [ENTITLEMENT_PORT, ORGANIZATION_PLANS],
})
export class EntitlementModule {}
