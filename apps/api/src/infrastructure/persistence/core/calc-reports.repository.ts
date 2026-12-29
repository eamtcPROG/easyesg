import { Injectable } from '@nestjs/common';
import { isAnswered, type FieldValue } from '@easyesg/validation';
import type { CalcReport, CalcReports } from '@api/modules/core/calculator/interfaces/calc-report.interface';
import type { RowAnswer } from '@api/modules/core/disclosure/domain/standing-rows';
import { TenantRepository } from '../tenant-repository';

interface CalcReportRow {
  id: string;
  period_start: string;
  period_start_tz: string;
  period_end: string;
  period_end_tz: string;
  taxonomy_version: string;
  country_code: string;
  snapshot_sites: number;
  entity_name: string;
  fiscal_year: number;
}

/**
 * `CalcReports` over `core.report`, its period, its snapshot, its organization (task 38.1) and its entity (task 236).
 *
 * **One statement, each table RLS-scoped**: the bound tenant's organization is the only one the join can reach, so the
 * country is the report's own without an organization id passing through any signature (DR-5, AD-2). A period that
 * took no snapshot — one opened before task 31.1 — joins nothing on the left and counts no sites, which is what B1's
 * rows are for it.
 */
@Injectable()
export class CalcReportsRepository extends TenantRepository<never> implements CalcReports {
  protected readonly entity = 'core.report' as never;

  async find(query: { reportId: string }): Promise<CalcReport | null> {
    const rows = await this.manager.query<CalcReportRow[]>(
      `SELECT r.id, p.period_start::text AS period_start, p.period_start_tz,
              p.period_end::text AS period_end, p.period_end_tz, r.taxonomy_version, o.country_code,
              COALESCE(jsonb_array_length(s.payload->'sites'), 0)::int AS snapshot_sites,
              e.name AS entity_name, p.fiscal_year
         FROM core.report r
         JOIN core.reporting_period p ON p.id = r.reporting_period_id
         JOIN core.reporting_entity e ON e.id = p.reporting_entity_id
         JOIN core.organization o ON o.id = r.organization_id
    LEFT JOIN core.entity_snapshot s ON s.id = p.entity_snapshot_id
        WHERE r.id = $1`,
      [query.reportId],
    );
    const row = rows[0];
    if (row === undefined) return null;
    return {
      reportId: row.id,
      periodStart: { date: row.period_start, timezone: row.period_start_tz },
      periodEnd: { date: row.period_end, timezone: row.period_end_tz },
      taxonomyVersion: row.taxonomy_version,
      countryCode: row.country_code,
      snapshotSites: row.snapshot_sites,
      entityName: row.entity_name,
      fiscalYear: row.fiscal_year,
    };
  }

  async rowAnswers(query: { reportId: string; elementKeys: readonly string[] }): Promise<readonly RowAnswer[]> {
    if (query.elementKeys.length === 0) return [];
    // The columns rather than a condition over them: what counts as an answer is `isAnswered`'s to say, once.
    const rows = await this.manager.query<(FieldValue & { readonly ordinal: number })[]>(
      `SELECT element_key AS "elementKey", ordinal, state, value_numeric AS "valueNumeric", value_text AS "valueText",
              value_boolean AS "valueBoolean", value_date::text AS "valueDate"
         FROM core.report_disclosure_value
        WHERE report_id = $1 AND element_key = ANY($2::text[]) AND dimension_key = ''`,
      [query.reportId, [...query.elementKeys]],
    );
    return rows.map((row) => ({ elementKey: row.elementKey, ordinal: row.ordinal, answered: isAnswered(row) }));
  }
}
