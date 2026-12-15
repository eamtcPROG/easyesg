import { Injectable } from '@nestjs/common';
import type { SharedCopyStore } from '@api/modules/core/monitor/interfaces/shared-copy-store.interface';
import type {
  HeldCopy,
  SharedFigure,
  SharedReport,
  SharedReportState,
  SharedRequest,
} from '@api/modules/core/monitor/models/shared-copy.model';
import { RELATIONSHIP_STATE } from '@api/modules/core/advisor/models/advisor-relationship.model';
import { ORGANIZATION_TYPE } from '@api/modules/core/organization/models/organization.model';
import type { CompletionStatus } from '@api/modules/core/validation/models/roll-up.model';
import { returnedRows } from '../returned-rows';
import { toSharedFigure, type SharedFigureRow } from './shared-figure-row';
import { TenantRepository } from '../tenant-repository';

interface RequestRow {
  request_id: string;
  relationship_id: string;
  client_organization_id: string;
  report_id: string;
}

interface ReportRow {
  report_id: string;
  report_state: SharedReportState;
  completion_status: CompletionStatus;
  completion_percent: number | null;
  filed_on: string | null;
  filed_on_tz: string | null;
}

/** The bound monitor's own requests shared now — its side alone, though the select policy admits a client's too. */
const SHARED_REQUESTS = `
  SELECT q.id AS request_id, q.relationship_id, q.client_organization_id, q.named_report_id AS report_id
    FROM core.monitor_report_request q
    JOIN core.org_relationship r ON r.id = q.relationship_id
   WHERE q.organization_id = NULLIF(current_setting('app.current_org', true), '')::uuid
     AND r.organization_type = '${ORGANIZATION_TYPE.MONITOR}'
     AND r.state = '${RELATIONSHIP_STATE.ACTIVE}'
     AND q.withdrawn_at IS NULL
     AND q.named_report_id IS NOT NULL`;

const toRequest = (row: RequestRow): SharedRequest => ({
  requestId: row.request_id,
  relationshipId: row.relationship_id,
  clientOrganizationId: row.client_organization_id,
  reportId: row.report_id,
});

/**
 * `SHARED_COPY_STORE` on the worker, as `esg_worker` **bound to the monitor** by `TENANT_WORK` (task 249.1, 249.2). Every
 * statement reads and writes the bound organization's rows through the copy's tenant policies and the request's — none
 * names a client's table, so nothing here can reach a client's figures (D-18).
 *
 * **A write is whole**: the progress row upserted, which cascades its state to the figures it keeps (the key's
 * `ON UPDATE CASCADE`), then the figures replaced by exactly the source's. Figures are written as text into `numeric`,
 * so the copy holds the client's value at the client's scale.
 */
@Injectable()
export class SharedCopyStoreRepository extends TenantRepository<never> implements SharedCopyStore {
  protected readonly entity = 'core.monitor_shared_report' as never;

  async hold(input: { readonly relationshipId: string }): Promise<void> {
    await this.manager.query(`SELECT pg_advisory_xact_lock(hashtextextended('monitor-copy/' || $1, 0))`, [
      input.relationshipId,
    ]);
  }

  async shared(input: { readonly relationshipId: string }): Promise<readonly SharedRequest[]> {
    const rows = await this.manager.query<RequestRow[]>(`${SHARED_REQUESTS} AND q.relationship_id = $1 ORDER BY q.id`, [
      input.relationshipId,
    ]);
    return rows.map(toRequest);
  }

  async everyShared(): Promise<readonly SharedRequest[]> {
    return (await this.manager.query<RequestRow[]>(`${SHARED_REQUESTS} ORDER BY q.id`)).map(toRequest);
  }

  async everyHeld(): Promise<readonly { readonly requestId: string; readonly relationshipId: string }[]> {
    const rows = await this.manager.query<{ request_id: string; relationship_id: string }[]>(
      `SELECT request_id, relationship_id FROM core.monitor_shared_report ORDER BY request_id`,
    );
    return rows.map((row) => ({ requestId: row.request_id, relationshipId: row.relationship_id }));
  }

  async held(input: { readonly requestId: string }): Promise<HeldCopy | null> {
    const [report] = await this.manager.query<ReportRow[]>(
      `SELECT report_id, report_state, completion_status, completion_percent, filed_on::text AS filed_on, filed_on_tz
         FROM core.monitor_shared_report WHERE request_id = $1`,
      [input.requestId],
    );
    if (report === undefined) return null;
    const figures = await this.manager.query<SharedFigureRow[]>(
      `SELECT element_key, dimension_key, ordinal, value_numeric::text AS value, unit_code
         FROM core.monitor_shared_figure WHERE request_id = $1
        ORDER BY element_key, dimension_key, ordinal`,
      [input.requestId],
    );
    return {
      reportId: report.report_id,
      report: {
        state: report.report_state,
        completionStatus: report.completion_status,
        completionPercent: report.completion_percent,
        filedOn:
          report.filed_on === null || report.filed_on_tz === null
            ? null
            : { date: report.filed_on, timezone: report.filed_on_tz },
      },
      figures: figures.map(toSharedFigure),
    };
  }

  async removeExcept(input: { readonly relationshipId: string; readonly keep: readonly string[] }): Promise<number> {
    // Its figures go with it, by their key's cascade.
    const removed = returnedRows<{ request_id: string }>(
      await this.manager.query(
        `DELETE FROM core.monitor_shared_report
          WHERE relationship_id = $1 AND NOT (request_id = ANY($2::uuid[]))
          RETURNING request_id`,
        [input.relationshipId, [...input.keep]],
      ),
    );
    return removed.length;
  }

  async write(input: {
    readonly request: SharedRequest;
    readonly report: SharedReport;
    readonly figures: readonly SharedFigure[];
  }): Promise<void> {
    const { request, report, figures } = input;
    await this.manager.query(
      `INSERT INTO core.monitor_shared_report (
         request_id, organization_id, relationship_id, client_organization_id, report_id,
         report_state, completion_status, completion_percent, filed_on, filed_on_tz, copied_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::date, $10, now())
       ON CONFLICT (request_id) DO UPDATE SET
         report_id = EXCLUDED.report_id,
         report_state = EXCLUDED.report_state,
         completion_status = EXCLUDED.completion_status,
         completion_percent = EXCLUDED.completion_percent,
         filed_on = EXCLUDED.filed_on,
         filed_on_tz = EXCLUDED.filed_on_tz,
         copied_at = EXCLUDED.copied_at`,
      [
        request.requestId,
        this.organizationId,
        request.relationshipId,
        request.clientOrganizationId,
        request.reportId,
        report.state,
        report.completionStatus,
        report.completionPercent,
        report.filedOn?.date ?? null,
        report.filedOn?.timezone ?? null,
      ],
    );
    await this.manager.query(`DELETE FROM core.monitor_shared_figure WHERE request_id = $1`, [request.requestId]);
    if (figures.length === 0) return;
    await this.manager.query(
      `INSERT INTO core.monitor_shared_figure (
         organization_id, request_id, client_organization_id, report_state,
         element_key, dimension_key, ordinal, value_numeric, unit_code)
       SELECT $1, $2, $3, $4, f.element_key, f.dimension_key, f.ordinal, f.value::numeric, f.unit_code
         FROM unnest($5::text[], $6::text[], $7::int[], $8::text[], $9::text[])
              AS f(element_key, dimension_key, ordinal, value, unit_code)`,
      [
        this.organizationId,
        request.requestId,
        request.clientOrganizationId,
        report.state,
        figures.map((figure) => figure.elementKey),
        figures.map((figure) => figure.dimensionKey),
        figures.map((figure) => figure.ordinal),
        figures.map((figure) => figure.value),
        figures.map((figure) => figure.unitCode),
      ],
    );
  }
}
