import type { RelationshipState } from '@api/modules/core/advisor/models/advisor-relationship.model';
import type { ReportScope } from '@api/modules/core/disclosure/models/report.model';
import type { ReportRequest } from '@api/modules/core/monitor/models/report-request.model';

/**
 * A report request's row and its relationship's standing (task 247.1), shared by the monitor's store and the client's:
 * both read the same join, each naming its own side as a predicate. `::text` on every date, for the reason
 * `advisor-relationship-row.ts` gives.
 */
export interface ReportRequestRow {
  id: string;
  organization_id: string;
  relationship_id: string;
  client_organization_id: string;
  client_name: string;
  fiscal_year: number;
  scope: ReportScope;
  due_date: string;
  due_date_tz: string;
  requested_by: string | null;
  created_at: Date;
  named_report_id: string | null;
  named_scope: ReportScope | null;
  named_at: Date | null;
  withdrawn_at: Date | null;
  relationship_state: RelationshipState;
  relationship_expires_on: string | null;
  relationship_expires_on_tz: string | null;
}

/** The select list over `core.monitor_report_request q` joined to its relationship `r`. */
export const REPORT_REQUEST_COLUMNS = `q.id, q.organization_id, q.relationship_id, q.client_organization_id,
  COALESCE(r.client_name, '') AS client_name, q.fiscal_year, q.scope, q.due_date::text AS due_date, q.due_date_tz,
  q.requested_by, q.created_at, q.named_report_id, q.named_scope, q.named_at, q.withdrawn_at,
  r.state AS relationship_state, r.expires_on::text AS relationship_expires_on, r.expires_on_tz AS relationship_expires_on_tz`;

export const REPORT_REQUEST_FROM = `core.monitor_report_request q JOIN core.org_relationship r ON r.id = q.relationship_id`;

/** The bound organization, as every policy reads it. */
export const BOUND = `NULLIF(current_setting('app.current_org', true), '')::uuid`;

/** The naming cleared — a withdrawal, an un-naming, or a change the named report no longer answers. */
export const UNNAMED = `named_report_id = NULL, named_scope = NULL, named_at = NULL`;

export const toReportRequest = (row: ReportRequestRow): ReportRequest => ({
  id: row.id,
  monitorOrganizationId: row.organization_id,
  relationshipId: row.relationship_id,
  clientOrganizationId: row.client_organization_id,
  clientName: row.client_name,
  fiscalYear: row.fiscal_year,
  scope: row.scope,
  dueDate: { date: row.due_date, timezone: row.due_date_tz },
  requestedBy: row.requested_by,
  requestedAt: row.created_at,
  named:
    row.named_report_id === null || row.named_scope === null || row.named_at === null
      ? null
      : { reportId: row.named_report_id, scope: row.named_scope, namedAt: row.named_at },
  withdrawnAt: row.withdrawn_at,
  relationship: {
    state: row.relationship_state,
    expiresOn:
      row.relationship_expires_on === null || row.relationship_expires_on_tz === null
        ? null
        : { date: row.relationship_expires_on, timezone: row.relationship_expires_on_tz },
  },
});
