import type { LegalDate } from '@api/contracts/types/time';

/** An active relationship with a last day, and its two parties — whom its expiring and expired notices reach. */
export interface ExpiringRelationship {
  readonly id: string;
  /** An advisor's or, since task 246.1, a monitor's — whose expiry FR-228 tells, in its own event (task 251.1). */
  readonly organizationType: string;
  readonly firmOrganizationId: string;
  readonly clientOrganizationId: string;
  readonly expiresOn: LegalDate;
}

/** An expiring notice the night owes: the relationship, and the lead time its last day falls due at (UC-210 step 2). */
export interface DueExpiringNotice {
  readonly relationship: ExpiringRelationship;
  readonly daysRemaining: number;
}

/**
 * The worker's half of FR-203's expiry (task 116.3) — and FR-219's since task 246.1: every active advisor and
 * monitoring relationship carrying a last day, read while
 * no organization is bound — `org_relationship_worker_directory_select` — and the move of named rows to `expired`, which
 * `org_relationship_worker_expire` admits from `active` alone. Whether a row has run out is not the directory's to say:
 * the use case asks `hasExpired`, the one definition the entry check reads too (182/142). Since task 121.1 the same read
 * is what the expiring notice is judged over, so it carries the two parties.
 */
export interface RelationshipExpiryDirectory {
  activeWithExpiry(): Promise<readonly ExpiringRelationship[]>;
  /**
   * Moves each named row still `active` to `expired` and **announces each one it moved** on the same transaction — an
   * advisor's as FR-203's notice where it `isToldOfExpiry`, a monitor's as FR-228's (task 251.1) — an outbox row keyed by
   * the relationship (task 121.1), so the move and its notice commit together or not at all, and a retry of the night's
   * job tells nobody twice. Answers how many it moved.
   */
  expire(due: readonly ExpiringRelationship[]): Promise<number>;
  /**
   * Announces each expiring notice owed — an advisor's as FR-203's, a monitor's as FR-228's (task 251.1) — an outbox row
   * keyed by the relationship, its last day and the lead time, so a second run of the night writes none of them again
   * (task 121.1). Answers how many it wrote.
   */
  announceExpiring(due: readonly DueExpiringNotice[]): Promise<number>;
}

export const RELATIONSHIP_EXPIRY_DIRECTORY = Symbol('RELATIONSHIP_EXPIRY_DIRECTORY');
