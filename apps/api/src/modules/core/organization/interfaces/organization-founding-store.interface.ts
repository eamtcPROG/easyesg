import type { NewOrganization, Organization } from '../models/organization.model';

/**
 * UC-49's write, and the counterpart to `OrganizationStore` in the way `AccountMembershipStore` is
 * to `MembershipStore`: the same aggregate, read at a moment when no tenant exists.
 *
 * **It must open its own transaction, and a shared one would be wrong twice over.** The
 * organization being created has no id until the `INSERT` returns, so no context could have been
 * bound before the request began — and where the caller already has one bound (an existing member
 * founding a second organization), the request's transaction is bound to the *wrong* organization,
 * under which `membership_tenant_insert` refuses the founding grant. Neither is a case a borrowed
 * runner can serve.
 */
export interface OrganizationFoundingStore {
  /**
   * FR-13 in one transaction: the organization, the membership that makes its creator the
   * Organization Administrator (D-1), and — since task 175 — the organization's first reporting
   * entity, named after it (UC-49's third step) — **where `foundsFirstEntity` says so**, which since task 116.4 a
   * direct SME's creation does and an advisor's does not (182/8). The use case decides it from the type; the store
   * writes what it is told.
   *
   * **One transaction is the requirement, not a convenience.** An organization committed without
   * its founding membership is unreachable by everyone including the person who made it — no
   * membership means no `app.current_org`, and RLS then hides the row from every query in the
   * system. There is no screen that repairs it and no support route that could, short of a
   * `esg_admin_ro` investigation and a hand-written migration.
   */
  createWithFoundingAdministrator(input: {
    readonly organization: NewOrganization;
    /** Whether the founding transaction writes the organization's first reporting entity (task-175 row (3), 182/8). */
    readonly foundsFirstEntity: boolean;
    /**
     * The organization's name as a monitor's waiting request holds it, where its type may be a client — the founding then
     * binds what waits for that name and is addressed to its founder (task 245; §12.5.6's task-245 row (2)) — or null
     * where it may not. In the founding's own transaction, since the founder becomes the administrator only there.
     */
    readonly bindsWaitingRequests: { readonly nameKey: string } | null;
    readonly founderAccountId: string;
    /**
     * The session to point at the organization just created — the last write, and it is not a
     * convenience.
     *
     * `selectActiveMembership` answers **null** for an account holding two memberships with no
     * stated preference, and nothing but this write and invitation acceptance ever states one. So a
     * member of one organization who founds a second would, without this, have no active
     * organization on their very next request: every `@RequiresRole` route answers
     * `membership-required`, including for the organization they were using a moment ago, and the
     * switcher that would let them choose is task 30.1's.
     *
     * Pointing it here is also what S-04's stated exit requires — the founder lands on S-05, which
     * renders *an* organization — and it is exactly what UC-15's acceptance does with the same
     * column, for the same reason.
     */
    readonly sessionId: string;
  }): Promise<Organization>;
}

/** DI token beside the interface, so a consumer imports one thing (CLAUDE.md, P-7). */
export const ORGANIZATION_FOUNDING_STORE = Symbol('ORGANIZATION_FOUNDING_STORE');
