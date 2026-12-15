import type { RelationshipState } from '@api/modules/core/advisor/models/advisor-relationship.model';
import type { MonitorClientPath, MonitorEntryPath } from '@api/modules/core/monitor/models/monitor-entry.model';
import { MEMBERSHIP_STATUS, type MembershipRole } from '@api/modules/identity/membership/models/membership.model';
import { IS_MONITOR_EDGE } from '../core/monitor-relationship-row';

type Run = (sql: string, parameters: unknown[]) => Promise<unknown>;

interface MonitorPathRow {
  relationship_id: string;
  monitor_organization_id: string;
  monitor_name: string;
  monitor_role: MembershipRole;
  in_assignment: boolean;
  related_organization_id: string;
  client_name: string;
  state: RelationshipState;
  expires_on: string | null;
  expires_on_tz: string | null;
  state_changed_at: Date;
  named_report_ids: string[];
}

/**
 * A person's ways into clients through the monitoring organizations they belong to (task 248.1; §12.5.6's task-248 row
 * (b)) — the one statement `AuthGuard`'s read, the switch and `GET /memberships` run, so the three judge the same rows.
 * `advisor-entry-paths.queries.ts`'s discipline: **it runs with `app.current_user` bound and no organization**, and names
 * neither the person nor a monitor — the membership is the person's by `membership_self_select`, the relationship the
 * monitor's by `org_relationship_member_select`, the monitor's name by `organization_directory_select`, the requests by
 * `monitor_report_request_member_select` and the limit the person's own by `monitor_officer_limit_self_select`
 * (migration `1796256000000`). So a missing binding reads nothing and refuses.
 *
 * **The latest relationship per monitor and client**, whatever its state; the reports are those its requests name and
 * have not withdrawn, and the assignment holds where the person has no limit row or one naming the client.
 */
const MONITOR_PATHS = (clientPredicate: string) => `
  SELECT DISTINCT ON (r.related_organization_id, r.organization_id)
         r.id AS relationship_id, r.organization_id AS monitor_organization_id, o.name AS monitor_name, m.role AS monitor_role,
         NOT EXISTS (SELECT 1 FROM core.monitor_officer_limit l
                      WHERE l.organization_id = r.organization_id
                        AND NOT (r.related_organization_id = ANY (l.client_organization_ids))) AS in_assignment,
         r.related_organization_id, r.client_name, r.state, r.expires_on::text AS expires_on, r.expires_on_tz,
         r.state_changed_at,
         ARRAY(SELECT q.named_report_id FROM core.monitor_report_request q
                WHERE q.relationship_id = r.id AND q.withdrawn_at IS NULL AND q.named_report_id IS NOT NULL
                ORDER BY q.named_report_id) AS named_report_ids
    FROM core.org_relationship r
    JOIN identity.membership m ON m.organization_id = r.organization_id AND m.status = $1
    JOIN core.organization o ON o.id = r.organization_id
   WHERE ${IS_MONITOR_EDGE} AND r.related_organization_id IS NOT NULL ${clientPredicate}
   ORDER BY r.related_organization_id, r.organization_id, r.created_at DESC, r.id DESC`;

export async function readMonitorEntryPaths(
  run: Run,
  input: { readonly clientOrganizationId: string },
): Promise<readonly MonitorEntryPath[]> {
  const rows = (await run(MONITOR_PATHS('AND r.related_organization_id = $2'), [
    MEMBERSHIP_STATUS.ACTIVE,
    input.clientOrganizationId,
  ])) as MonitorPathRow[];
  return rows.map(clientPathOf);
}

/** Every client the person's monitors reach, the latest relationship per monitor and client — `GET /memberships`'. */
export async function readMonitorClientPaths(run: Run): Promise<readonly MonitorClientPath[]> {
  const rows = (await run(MONITOR_PATHS(''), [MEMBERSHIP_STATUS.ACTIVE])) as MonitorPathRow[];
  return rows.map(clientPathOf);
}

const clientPathOf = (row: MonitorPathRow): MonitorClientPath => ({
  clientOrganizationId: row.related_organization_id,
  relationshipId: row.relationship_id,
  monitorOrganizationId: row.monitor_organization_id,
  monitorName: row.monitor_name,
  monitorRole: row.monitor_role,
  inAssignment: row.in_assignment,
  relationship: {
    state: row.state,
    expiresOn:
      row.expires_on === null || row.expires_on_tz === null ? null : { date: row.expires_on, timezone: row.expires_on_tz },
    stateChangedAt: row.state_changed_at,
    clientName: row.client_name,
  },
  namedReportIds: row.named_report_ids,
});
