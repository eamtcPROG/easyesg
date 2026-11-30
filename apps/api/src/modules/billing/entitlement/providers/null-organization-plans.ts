import { Injectable } from '@nestjs/common';
import type { OrganizationPlans } from '@api/contracts/organization-plans.port';

/**
 * Every organization on no plan (task 69; `architecture.md` §12.5.6's task-69 row (7)) — the plan read's one
 * implementation until 54.4, beside AD-5's null entitlement for the same reason: with no plan catalogue and no
 * subscription there is nothing to answer from, so A-06's plan filter offers *no plan* alone. 54.4's billing read
 * replaces this binding in `entitlement.module.ts`; A-06 holds the port and moves nothing.
 */
@Injectable()
export class NullOrganizationPlans implements OrganizationPlans {
  planOf(query: { readonly organizationIds: readonly string[] }): Promise<ReadonlyMap<string, string | null>> {
    return Promise.resolve(new Map(query.organizationIds.map((id) => [id, null])));
  }
}
