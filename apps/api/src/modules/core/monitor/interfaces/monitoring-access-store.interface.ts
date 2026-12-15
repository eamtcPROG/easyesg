import type { LegalDate } from '@api/contracts/types/time';
import type { RelationshipState } from '@api/modules/core/advisor/models/advisor-relationship.model';
import type { MonitoringAccess } from '../models/monitoring-access.model';

/**
 * The client's monitoring relationships, on the request's transaction bound to the client (task 246.1; FR-218 …
 * FR-220). The policy admits both sides' rows, so the reads name the side they want as a predicate.
 */
export interface MonitoringAccessStore {
  /** The relationships the bound organization is the client of — pending, active and declined — newest first. */
  listClient(): Promise<readonly MonitoringAccess[]>;

  /** A monitoring relationship the bound organization is either side of; null where it is neither or none exists. */
  find(input: { readonly id: string }): Promise<MonitoringAccess | null>;

  /**
   * Moves the relationship from one of `from` to `to`, writing a grant's last day — and an empty entity scope and the
   * client's name, as a grant does — or a decline's reason; null where it was no longer in one of `from`.
   */
  settle(input: {
    readonly id: string;
    readonly from: readonly RelationshipState[];
    readonly to: RelationshipState;
    readonly grant?: { readonly expiresOn: LegalDate | null; readonly clientName: string };
    readonly declineReason?: string | null;
  }): Promise<MonitoringAccess | null>;
}

export const MONITORING_ACCESS_STORE = Symbol('MONITORING_ACCESS_STORE');
