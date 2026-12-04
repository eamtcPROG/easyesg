/** One side of a relationship as its notice needs it: the organization's name, and whom on it the notice reaches. */
export interface RelationshipNoticeParty {
  readonly name: string;
  /** The accounts of its active Organization Administrators — on a firm, its Advisor Administrator (`actors.md` AD). */
  readonly administrators: readonly string[];
}

/**
 * The side a `TENANT_WORK` unit is bound to, read for FR-203's notices on the worker (task 121.1) — **bound**, so row
 * security answers for that organization alone, and each side is read under its own binding: neither side's
 * administrators are readable from the other's.
 */
export interface RelationshipNoticeParties {
  /** The bound organization, or null where it is gone. */
  bound(): Promise<RelationshipNoticeParty | null>;
}

export const RELATIONSHIP_NOTICE_PARTIES = Symbol('RELATIONSHIP_NOTICE_PARTIES');
