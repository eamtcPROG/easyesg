/**
 * A read bound to one advisor client, from a firm's request (task 118; D-15; `architecture.md` §12.5.6's task-118 row,
 * *the per-client read*) — the request tier's sibling of `TENANT_WORK`.
 *
 * **Why a port.** A firm's request is bound to the firm, under which nothing of a client is readable. The roster's plan
 * and grant (182/151) and the board's rows (FR-200) are each read inside the client, one client at a time: a transaction
 * of its own, bound to the client, the acting person and the grant's entities by the one `setTenantContext`, so every
 * predicate of AD-2, DR-5 and the entity dimension applies unmodified and no statement selects across organizations.
 * Everything inside the work reads on that transaction, as a request's code reads on the request's.
 *
 * **Read only, and opened only for a relationship the firm's own bound read found enterable today**: the caller judges
 * the relationship first, and the transaction refuses a write whatever the work attempts.
 */
export interface ClientWork {
  inClient<T>(
    scope: {
      readonly organizationId: string;
      /** The grant's entities — empty reaches none (FR-195). */
      readonly entityScope: readonly string[];
    },
    work: () => Promise<T>,
  ): Promise<T>;
}

/** DI token beside the interface, so a consumer imports one thing (CLAUDE.md, P-7). */
export const CLIENT_WORK = Symbol('CLIENT_WORK');
