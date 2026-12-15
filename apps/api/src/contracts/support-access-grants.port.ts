/**
 * Support access given with a support request (task 238; FR-78 behaviour 10, FR-212 behaviour 14; `architecture.md`
 * §12.5.6's task-238 row) — what `platform/support`, which records the request, asks of `platform/support-access`,
 * which keeps the grant. In `contracts/` so neither imports the other, as `SUPPORT_TICKETS` is for the reverse question.
 */
export interface SupportAccessGrants {
  /**
   * Lets support read one report of the bound organization for `SUPPORT_ACCESS_WITH_REQUEST_MS`, citing the request's
   * reference — written on the request's tenant transaction, as the bound member, whom the log's policy requires.
   */
  grantWithRequest(command: {
    /** The bound organization — the policy refuses any other. */
    readonly organizationId: string;
    readonly ticketReference: string;
    readonly reportId: string;
    readonly memberId: string;
    readonly at: Date;
  }): Promise<void>;
}

/** DI token beside the interface, so a consumer imports one thing (P-7). */
export const SUPPORT_ACCESS_GRANTS = Symbol('SUPPORT_ACCESS_GRANTS');

/**
 * How long a grant given with a support request lasts — 24 hours, fixed (the project owner, 31 Oct 2026; the task-227
 * row (15)). Here rather than in either module because both read it: the grant's fold, and the mail that says when it
 * ends.
 */
export const SUPPORT_ACCESS_WITH_REQUEST_MS = 24 * 60 * 60 * 1000;
