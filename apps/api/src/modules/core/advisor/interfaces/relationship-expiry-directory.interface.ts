import type { LegalDate } from '@api/contracts/types/time';

/**
 * The worker's half of FR-203's expiry (task 116.3): every active advisor relationship carrying a last day, read while
 * no organization is bound — `org_relationship_worker_directory_select` — and the move of named rows to `expired`, which
 * `org_relationship_worker_expire` admits from `active` alone. Whether a row has run out is not the directory's to say:
 * the use case asks `hasExpired`, the one definition the entry check reads too (182/142).
 */
export interface RelationshipExpiryDirectory {
  activeWithExpiry(): Promise<readonly { readonly id: string; readonly expiresOn: LegalDate }[]>;
  /** Moves each named row still `active` to `expired`; answers how many moved. */
  expire(ids: readonly string[]): Promise<number>;
}

export const RELATIONSHIP_EXPIRY_DIRECTORY = Symbol('RELATIONSHIP_EXPIRY_DIRECTORY');
