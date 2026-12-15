import {
  RELATIONSHIP_STATE,
  type AdvisorRelationship,
  type RelationshipState,
} from '@api/modules/core/advisor/models/advisor-relationship.model';
import { ORGANIZATION_TYPE, ORG_RELATIONSHIP_KIND } from '@api/modules/core/organization/models/organization.model';

/**
 * One advisor relationship as `core.org_relationship` holds it, and the one mapping from it (task 116.2) — shared by
 * the request tier's store and the worker's expiry directory, so a column read in one is read in both.
 *
 * **`expires_on::text`, never the bare column**: the driver maps `date` to a `Date` at the process's midnight, which
 * in a zone behind UTC reads as the day before — NFR-34's failure at the boundary meant to uphold it.
 */
export interface AdvisorRelationshipRow {
  id: string;
  organization_id: string;
  related_organization_id: string;
  client_name: string | null;
  state: RelationshipState;
  entity_scope: string[];
  expires_on: string | null;
  expires_on_tz: string | null;
  requested_by: string | null;
  decline_reason: string | null;
  created_at: Date;
  state_changed_at: Date;
}

export const ADVISOR_RELATIONSHIP_COLUMNS = `r.id, r.organization_id, r.related_organization_id, r.client_name, r.state, r.entity_scope,
       r.expires_on::text AS expires_on, r.expires_on_tz, r.requested_by, r.decline_reason, r.created_at,
       r.state_changed_at`;

/**
 * What makes an edge an advisor relationship: the firm's `peer` edge carrying the advisor type (§12.5.6's task-116 row
 * (1)). Every statement over the lifecycle names it, so a parent or child edge of task 29 is never read as one.
 */
export const IS_ADVISOR_EDGE = `r.kind = '${ORG_RELATIONSHIP_KIND.PEER}' AND r.organization_type = '${ORGANIZATION_TYPE.ADVISOR}'`;

/**
 * A state predicate over the vocabulary's own members, never a hand-spelled literal (the root `CLAUDE.md`'s closed
 * vocabulary rule): interpolated as `IS_ADVISOR_EDGE` is, the values being constants rather than input.
 */
export const stateIn = (column: string, states: readonly RelationshipState[]): string =>
  `${column} IN (${states.map((state) => `'${state}'`).join(', ')})`;

/** The states the client's region lists (FR-198): open, and declined. */
export const CLIENT_LISTED_STATES: readonly RelationshipState[] = [
  RELATIONSHIP_STATE.PENDING,
  RELATIONSHIP_STATE.ACTIVE,
  RELATIONSHIP_STATE.DECLINED,
];

export const toAdvisorRelationship = (row: AdvisorRelationshipRow): AdvisorRelationship => ({
  id: row.id,
  firmOrganizationId: row.organization_id,
  clientOrganizationId: row.related_organization_id,
  clientName: row.client_name,
  state: row.state,
  entityScope: row.entity_scope,
  expiresOn:
    row.expires_on === null || row.expires_on_tz === null ? null : { date: row.expires_on, timezone: row.expires_on_tz },
  requestedBy: row.requested_by,
  declineReason: row.decline_reason,
  requestedAt: row.created_at,
  stateChangedAt: row.state_changed_at,
});
