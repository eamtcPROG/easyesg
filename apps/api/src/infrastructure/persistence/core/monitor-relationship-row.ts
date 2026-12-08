import type { RelationshipState } from '@api/modules/core/advisor/models/advisor-relationship.model';
import type { MonitorRelationship } from '@api/modules/core/monitor/models/monitor-relationship.model';
import { ORGANIZATION_TYPE, ORG_RELATIONSHIP_KIND } from '@api/modules/core/organization/models/organization.model';

/**
 * One monitoring relationship as `core.org_relationship` holds it, and the one mapping from it (task 245.1) — the
 * advisor's row shape (`advisor-relationship-row.ts`) with the waiting request's columns. `expires_on::text`, for the
 * reason that file gives.
 */
export interface MonitorRelationshipRow {
  id: string;
  related_organization_id: string | null;
  client_name: string;
  invited_email: string | null;
  state: RelationshipState;
  expires_on: string | null;
  expires_on_tz: string | null;
  created_at: Date;
  state_changed_at: Date;
}

export const MONITOR_RELATIONSHIP_COLUMNS = `r.id, r.related_organization_id, r.client_name, r.invited_email, r.state,
  r.expires_on::text AS expires_on, r.expires_on_tz, r.created_at, r.state_changed_at`;

/**
 * The monitor's own relationships: `organization_id` the bound organization, a predicate rather than a restated policy
 * because the policy admits the rows the monitor is the client of too, and those are not its clients.
 */
export const OWNED_BY_MONITOR = `r.organization_id = NULLIF(current_setting('app.current_org', true), '')::uuid
  AND r.kind = '${ORG_RELATIONSHIP_KIND.PEER}' AND r.organization_type = '${ORGANIZATION_TYPE.MONITOR}'`;

/**
 * What makes an edge a monitoring relationship, whoever reads it (task 248.1): the monitor's `peer` edge carrying the
 * monitor type. `OWNED_BY_MONITOR` adds the bound organization; an officer's unbound read names neither side.
 */
export const IS_MONITOR_EDGE = `r.kind = '${ORG_RELATIONSHIP_KIND.PEER}' AND r.organization_type = '${ORGANIZATION_TYPE.MONITOR}'`;

export const toMonitorRelationship = (row: MonitorRelationshipRow): MonitorRelationship => ({
  id: row.id,
  clientOrganizationId: row.related_organization_id,
  clientName: row.client_name,
  // The address stays on a bound row as the record of whom it invited; the roster names it only while it waits.
  invitedEmail: row.related_organization_id === null ? row.invited_email : null,
  state: row.state,
  expiresOn:
    row.expires_on === null || row.expires_on_tz === null ? null : { date: row.expires_on, timezone: row.expires_on_tz },
  requestedAt: row.created_at,
  stateChangedAt: row.state_changed_at,
});
