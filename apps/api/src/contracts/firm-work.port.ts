/**
 * A read bound to one advisory firm, from its client's request (task 119.2; D-15; `architecture.md` §12.5.6's task-119
 * row (1)) — `CLIENT_WORK`'s sibling in the other direction.
 *
 * **Why a port.** A client's request is bound to the client, under which nothing of the firm is readable: its name,
 * its people, their scopes. FR-198 asks the client to see them, so each firm is read inside the firm, one at a time — a
 * transaction of its own, bound to the firm and the acting person with no entity set by the one `setTenantContext`, so
 * every predicate of AD-2 and DR-5 applies unmodified and no policy is widened.
 *
 * **Read only, and opened only for a relationship the client's own bound read lists** — pending, active and enterable
 * today, or declined: the caller judges the relationship first, and the transaction refuses a write whatever the work
 * attempts.
 */
export interface FirmWork {
  inFirm<T>(scope: { readonly organizationId: string }, work: () => Promise<T>): Promise<T>;
}

/** DI token beside the interface, so a consumer imports one thing (CLAUDE.md, P-7). */
export const FIRM_WORK = Symbol('FIRM_WORK');
