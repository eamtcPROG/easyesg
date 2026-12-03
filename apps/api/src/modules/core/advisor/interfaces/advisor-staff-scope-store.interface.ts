import type { MembershipRole } from '@api/modules/identity/membership/models/membership.model';

/**
 * A firm's staff client scopes, on the request's transaction bound to the firm (task 116.6; 182/144). The member is
 * named by account, and every statement reads the bound firm's own rows.
 */
export interface AdvisorStaffScopeStore {
  /** The account's role in the bound firm where it is an active member there, null otherwise. */
  memberRole(input: { readonly accountId: string }): Promise<MembershipRole | null>;

  /** The clients the member's scope names — none where nothing was ever set (the default, 182/144). */
  clientsOf(input: { readonly accountId: string }): Promise<readonly string[]>;

  /**
   * Every scope the bound firm holds, a row per member whose scope names any client, the members in no particular
   * order and each one's clients as `clientsOf` orders them. A member absent from it is scoped to none (182/144).
   */
  allScopes(): Promise<readonly StaffScope[]>;

  /** Makes the member's scope exactly these clients, in one statement pair on the request's transaction. */
  replace(input: { readonly accountId: string; readonly clientOrganizationIds: readonly string[] }): Promise<void>;
}

/** One member's client scope. */
export interface StaffScope {
  readonly accountId: string;
  readonly clientOrganizationIds: readonly string[];
}

export const ADVISOR_STAFF_SCOPE_STORE = Symbol('ADVISOR_STAFF_SCOPE_STORE');
