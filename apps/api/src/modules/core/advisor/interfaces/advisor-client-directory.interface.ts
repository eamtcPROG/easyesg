/**
 * Who an address names, for a firm's request (UC-198; task 116.7; 182/145).
 *
 * **Its own transaction, bound to the addressed account and to no organization**: the request's transaction is bound
 * to the firm, under which the client's membership and record are invisible, so the lookup reads them the way the
 * organization switcher does — `identity.membership`'s self-select and `organization_directory_select`, both of which
 * hold only for the bound account and only while no organization is bound. It answers what it read; which of them may
 * be a client is the use case's.
 */
export interface AdvisorClientCandidate {
  readonly organizationId: string;
  /** The organization's name as its record reads now — copied onto the relationship (§12.5.6's task-116 row (9)). */
  readonly name: string;
  readonly type: string;
}

export interface AdvisorClientDirectory {
  /**
   * Every organization in which the active account with this address holds an active Organization Administrator
   * membership — none where the address names no such account. The address is compared as `account_email_key`
   * compares it.
   */
  administeredBy(input: { readonly email: string }): Promise<readonly AdvisorClientCandidate[]>;
}

export const ADVISOR_CLIENT_DIRECTORY = Symbol('ADVISOR_CLIENT_DIRECTORY');
