import { Injectable } from '@nestjs/common';
import { displayName } from '@api/modules/identity/account/domain/display-name';
import type { ReportOpeningStore } from '@api/modules/core/monitor/interfaces/report-opening-store.interface';
import type { ReportOpeningPage, ReportOpeningQuery } from '@api/modules/core/monitor/models/monitoring-access.model';
import { TenantRepository } from '../tenant-repository';

interface OpeningRow {
  id: string;
  occurred_at: Date;
  monitor_organization_id: string;
  monitor_name: string;
  report_id: string;
  given_name: string | null;
  family_name: string | null;
  email: string | null;
  entity_name: string | null;
  fiscal_year: number | null;
}

/**
 * `REPORT_OPENING_STORE` (task 246.1; §12.5.6's task-246 row (2)) — `audit.monitor_report_opening` on the request's
 * transaction, its policy answering the bound client's rows alone, so no statement names the organization. **What one
 * may name is the monitor** (task 289): a page about one monitor counts and lists its rows, the same policy beneath.
 *
 * **The officer and the report are joined, never kept**: `identity.account` carries no row security, and an erased
 * account reads as no officer; the report reads under the client's own policies, so a deleted one — hidden by
 * `report_not_deleted` — reads as no report, and its opening stays in the record (FR-220 AC-3).
 */
@Injectable()
export class ReportOpeningStoreRepository extends TenantRepository<never> implements ReportOpeningStore {
  protected readonly entity = 'audit.monitor_report_opening' as never;

  async page(input: ReportOpeningQuery): Promise<ReportOpeningPage> {
    const [{ total }] = await this.manager.query<{ total: number }[]>(
      `SELECT count(*)::int AS total FROM audit.monitor_report_opening
        WHERE $1::uuid IS NULL OR monitor_organization_id = $1::uuid`,
      [input.monitorOrganizationId],
    );
    const rows = await this.manager.query<OpeningRow[]>(
      `SELECT o.id, o.occurred_at, o.monitor_organization_id, o.monitor_name, o.report_id,
              a.given_name, a.family_name, a.email, e.name AS entity_name, p.fiscal_year
         FROM audit.monitor_report_opening o
         LEFT JOIN identity.account a ON a.id = o.officer_account_id
         LEFT JOIN core.report r ON r.id = o.report_id
         LEFT JOIN core.reporting_period p ON p.id = r.reporting_period_id
         LEFT JOIN core.reporting_entity e ON e.id = p.reporting_entity_id
        WHERE $3::uuid IS NULL OR o.monitor_organization_id = $3::uuid
        ORDER BY o.occurred_at DESC, o.id DESC
        OFFSET $1 LIMIT $2`,
      [input.skip, input.take, input.monitorOrganizationId],
    );
    return {
      total,
      openings: rows.map((row) => ({
        id: row.id,
        openedAt: row.occurred_at,
        monitorOrganizationId: row.monitor_organization_id,
        monitorName: row.monitor_name,
        officer:
          row.email === null
            ? null
            : { displayName: displayName({ givenName: row.given_name, familyName: row.family_name }, row.email), email: row.email },
        reportId: row.report_id,
        report: row.entity_name === null || row.fiscal_year === null ? null : { entityName: row.entity_name, fiscalYear: row.fiscal_year },
      })),
    };
  }
}
