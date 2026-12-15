/**
 * Each organization's plan, as A-06's plan segment reads it (task 69; `architecture.md` §12.5.6's task-69 row (7)).
 *
 * **One implementation until 54.4**, which answers none for every organization: with no subscription, plan or billing
 * record there is no plan to answer, so the filter offers *no plan* alone. Task 54.4's read port from the billing context
 * replaces it, and A-06 changes nothing — the plan is the organization's current one, never one recorded on an event.
 */
export interface OrganizationPlans {
  /** Each named organization's plan label key, or `null` where it holds none. */
  planOf(query: { readonly organizationIds: readonly string[] }): Promise<ReadonlyMap<string, string | null>>;
}

/** DI token beside the interface, so a consumer imports one thing (CLAUDE.md, P-7). */
export const ORGANIZATION_PLANS = Symbol('ORGANIZATION_PLANS');
