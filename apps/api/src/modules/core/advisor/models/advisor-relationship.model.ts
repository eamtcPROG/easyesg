import type { LegalDate } from '@api/contracts/types/time';

/**
 * An advisor firm's relationship to a client organization — FR-14's typed edge with the lifecycle FR-192 … FR-197 and
 * FR-203 give it (task 116.2). Not a TypeORM entity (AD-14 constraint 1); instants are `Date`, converted at the DTO.
 */

/**
 * The six states (182/140), mirroring `org_relationship_state_known`'s CHECK — the shape task 78.1 established. Open
 * are `pending` and `active`, which `org_relationship_open_key` holds to one per firm and client (182/146); the other
 * four close a relationship for good and stay as its record.
 */
export const RELATIONSHIP_STATE = {
  PENDING: 'pending',
  ACTIVE: 'active',
  REVOKED: 'revoked',
  EXPIRED: 'expired',
  DECLINED: 'declined',
  ENDED: 'ended',
} as const;

export type RelationshipState = (typeof RELATIONSHIP_STATE)[keyof typeof RELATIONSHIP_STATE];

/** The states a relationship is open in — the partial unique index's predicate and the client quota's count (182/149). */
export const OPEN_RELATIONSHIP_STATES: readonly RelationshipState[] = [RELATIONSHIP_STATE.PENDING, RELATIONSHIP_STATE.ACTIVE];

export interface AdvisorRelationship {
  readonly id: string;
  /** The advisor organization, which owns the row (§12.5.6's task-116 row (1)). */
  readonly firmOrganizationId: string;
  /** The client organization the firm asked to reach. */
  readonly clientOrganizationId: string;
  /** The client's name as last copied onto the row — by the request, then by each grant (§12.5.6's task-116 row (9)). */
  readonly clientName: string | null;
  readonly state: RelationshipState;
  /** The client's reporting entities the grant covers — empty until granted, and empty is a grant of nothing (FR-195). */
  readonly entityScope: readonly string[];
  /** The grant's last day, in the zone that determines it, or null for a grant with no end (182/142). */
  readonly expiresOn: LegalDate | null;
  /** The firm's account that asked, or null where that account has since been erased. */
  readonly requestedBy: string | null;
  readonly declineReason: string | null;
  readonly requestedAt: Date;
  readonly stateChangedAt: Date;
}
