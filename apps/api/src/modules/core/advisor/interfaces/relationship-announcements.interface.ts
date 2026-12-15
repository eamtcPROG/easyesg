import type { RelationshipNotice } from '@api/contracts/advisor-relationship-notice';
import type { LegalDate } from '@api/contracts/types/time';

/**
 * One change of a relationship as the worker needs it to tell both sides: which relationship, its two parties, what
 * happened, the grant's last day as the change left it — which a grant's and a change's notice state — and, for an
 * expiring notice, the days left until it, 0 for every other.
 */
export interface RelationshipChange {
  readonly relationshipId: string;
  readonly firmOrganizationId: string;
  readonly clientOrganizationId: string;
  readonly notice: RelationshipNotice;
  readonly expiresOn: LegalDate | null;
  readonly daysRemaining: number;
}

/**
 * FR-203's notices begin here (task 121.1): a change of a relationship made on the request tier — a request, a grant, a
 * change, a decline, a revocation, an ending — is announced **on the act's own transaction**, an outbox row that commits
 * with the change or not at all (P-8), and the worker tells each side its notice. **Not `raise()` here**: the act's
 * transaction is bound to one side, under which the other side's administrators cannot be read, so the worker resolves
 * them bound to each side in turn (§12.5.6's task-121 row (2)).
 */
export interface RelationshipAnnouncements {
  announce(change: RelationshipChange): Promise<void>;
}

export const RELATIONSHIP_ANNOUNCEMENTS = Symbol('RELATIONSHIP_ANNOUNCEMENTS');
