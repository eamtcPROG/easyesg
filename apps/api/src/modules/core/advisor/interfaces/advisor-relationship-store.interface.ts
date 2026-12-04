import type { LegalDate } from '@api/contracts/types/time';
import type { AdvisorRelationship, RelationshipState } from '../models/advisor-relationship.model';

/**
 * The advisor relationship on the request's own transaction (task 116.2). Tenant data: every statement runs bound to
 * the request's organization, and `core.org_relationship`'s policies answer the rows it is either side of (§12.5.6's
 * task-116 row (1)) — so a read never names an organization, and a row of a third tenant is simply absent.
 */
export interface AdvisorRelationshipStore {
  /** The relationship by id, where the bound organization is its firm or its client; null otherwise. */
  findRelationship(id: string): Promise<AdvisorRelationship | null>;

  /**
   * The bound firm's own `pending` and `active` relationships, oldest first — the clients a staff scope may name
   * (§12.5.6's task-116 row (7)). The relationships it is the client of are not its clients.
   */
  listFirmOpen(): Promise<readonly AdvisorRelationship[]>;

  /**
   * Every relationship the bound firm has asked for, in every state, by client name then newest first — S-40's roster
   * (task 118.1; FR-193). A client asked again after a decline is two entries, the earlier one its record (182/146).
   */
  listFirm(): Promise<readonly AdvisorRelationship[]>;

  /**
   * The relationships the bound organization is the client of and still has a reason to show — `pending`, `active` and
   * `declined` — newest first (task 119.2; S-16's *Advisor access*). Revoked, expired and ended ones are not paths with
   * access and are not read (FR-197 AC-5; OQ-26 (7)).
   */
  listClient(): Promise<readonly AdvisorRelationship[]>;

  /**
   * Moves the relationship from one of `from` to `to`, writing what the act carries, and answers the row as it then
   * stands — or **null where it no longer stands in `from`**, the guard every transition relies on: two acts racing
   * cannot both apply, and the loser is told rather than overwriting. The state's time moves only where the state does,
   * so an `active` grant changed in place keeps when it was granted (task 119.4).
   */
  settle(input: {
    readonly id: string;
    readonly from: readonly RelationshipState[];
    readonly to: RelationshipState;
    /**
     * A grant's: the client's entities it covers, its last day, and the client's name as its record now reads (§12.5.6's
     * task-116 row (9)). Absent leaves the stored values.
     */
    readonly grant?: {
      readonly entityScope: readonly string[];
      readonly expiresOn: LegalDate | null;
      readonly clientName: string;
    };
    readonly declineReason?: string | null;
  }): Promise<AdvisorRelationship | null>;
}

export const ADVISOR_RELATIONSHIP_STORE = Symbol('ADVISOR_RELATIONSHIP_STORE');
