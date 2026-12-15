import type { LegalDate } from '@api/contracts/types/time';
import type { RelationshipState } from '@api/modules/core/advisor/models/advisor-relationship.model';

/**
 * A monitoring organization's relationship to a company it follows (task 245.1; FR-215, FR-216) — the advisor's row and
 * states (`core.org_relationship`, `organization_type` `monitor`), seen from the monitor's side.
 *
 * **`clientOrganizationId` is null while the request waits** (§12.5.6's task-245 row (2)): nothing matched the name
 * and address, so the address was invited, and the row binds once that company's organization exists. `clientName` is
 * then the name as the monitor typed it, and the organization's own once bound.
 */
export interface MonitorRelationship {
  readonly id: string;
  readonly clientOrganizationId: string | null;
  readonly clientName: string;
  /** The address invited while the request waits; null once it binds or where it matched at once. */
  readonly invitedEmail: string | null;
  readonly state: RelationshipState;
  /** The grant's last day, which the client sets (FR-218); null for none. */
  readonly expiresOn: LegalDate | null;
  readonly requestedAt: Date;
  readonly stateChangedAt: Date;
}

/**
 * What adding a client did (row (5)): it reached an organization, or it waits and the address was invited. Said, since
 * the roster says *not registered* anyway (FR-216 AC-4).
 */
export const MONITOR_REQUEST_OUTCOME = { REQUESTED: 'requested', INVITED: 'invited' } as const;

export type MonitorRequestOutcome = (typeof MONITOR_REQUEST_OUTCOME)[keyof typeof MONITOR_REQUEST_OUTCOME];

/**
 * An officer's limit (FR-214 behaviour 5; row (8)): exactly these clients. An officer with no limit is absent, and
 * follows every client.
 */
export interface OfficerLimit {
  readonly accountId: string;
  readonly clientOrganizationIds: readonly string[];
}
