import type { RelationshipState } from '@api/modules/core/advisor/models/advisor-relationship.model';
import type { MonitorRelationship } from '../models/monitor-relationship.model';

/**
 * The monitor's relationships, on the request's transaction bound to the monitor (task 245.1; FR-216, FR-217). Only the
 * monitor's own — `organization_id` the bound organization — and never a relationship it is the client of.
 */
export interface MonitorRelationshipStore {
  /** Every relationship the monitor created, by client name, the latest first within a name. */
  list(): Promise<readonly MonitorRelationship[]>;

  /** The monitor's relationship by id; null where it is not the monitor's. */
  find(input: { readonly id: string }): Promise<MonitorRelationship | null>;

  /** The monitor's open relationships that name an organization — what an officer's limit may name (row (8)). */
  assignable(): Promise<readonly string[]>;

  /** Moves the relationship from one of `from` to `to`; null where it was no longer in one of them. */
  settle(input: {
    readonly id: string;
    readonly from: readonly RelationshipState[];
    readonly to: RelationshipState;
  }): Promise<MonitorRelationship | null>;
}

export const MONITOR_RELATIONSHIP_STORE = Symbol('MONITOR_RELATIONSHIP_STORE');
