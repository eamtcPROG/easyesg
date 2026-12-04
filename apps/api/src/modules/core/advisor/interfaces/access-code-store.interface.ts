/**
 * The access code on the request's own transaction (task 119.5; §12.5.6's task-119 row (3)).
 */
export interface AccessCodeStore {
  /**
   * Replaces the bound organization's code with this one — the unused one, if any, goes with it. Bound to the
   * organization, so no statement names it.
   */
  replace(input: {
    readonly codeHash: string;
    readonly organizationName: string;
    readonly expiresAt: Date;
  }): Promise<void>;

  /**
   * Spends the code the hash names, if it has not ended, and answers the organization it identified — or null where it
   * names nothing, has ended or was spent. Binds `app.current_access_code` on the request's transaction, which is bound
   * to the firm, so the deletion commits or rolls back with the relationship the request creates.
   */
  spend(input: { readonly codeHash: string }): Promise<{
    readonly organizationId: string;
    readonly organizationName: string;
  } | null>;
}

export const ACCESS_CODE_STORE = Symbol('ACCESS_CODE_STORE');
