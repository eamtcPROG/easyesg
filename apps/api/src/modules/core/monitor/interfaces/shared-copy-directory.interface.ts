/**
 * What the night's check reads **bound to nobody** (task 249.3): which organizations are monitors with clients, so it can
 * bind each in turn, and whether a relationship's copy was made stale so lately that it is still on its way (NFR-111).
 * Neither names a figure.
 */
export interface SharedCopyDirectory {
  /** Every organization holding a monitoring relationship, in a stable order. */
  monitors(): Promise<readonly string[]>;
  /** Whether a change made the relationship's copy stale at or after `since` — a job still on its way, not a disagreement. */
  staleSince(input: { readonly relationshipId: string; readonly since: Date }): Promise<boolean>;
}

export const SHARED_COPY_DIRECTORY = Symbol('SHARED_COPY_DIRECTORY');
