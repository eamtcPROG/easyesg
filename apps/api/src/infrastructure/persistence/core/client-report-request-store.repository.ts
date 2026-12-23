import { Injectable } from '@nestjs/common';
import type { ReportScope } from '@api/modules/core/disclosure/models/report.model';
import type { ClientReportRequestStore } from '@api/modules/core/monitor/interfaces/client-report-request-store.interface';
import type { ClientReport, ReportRequest } from '@api/modules/core/monitor/models/report-request.model';
import { collated } from '../collation';
import { TenantRepository } from '../tenant-repository';
import {
  BOUND,
  REPORT_REQUEST_COLUMNS,
  REPORT_REQUEST_FROM,
  UNNAMED,
  toReportRequest,
  type ReportRequestRow,
} from './report-request-row';

const CLIENTS = `q.client_organization_id = ${BOUND}`;

interface ClientReportRow {
  id: string;
  entity_name: string;
  fiscal_year: number;
  scope: ReportScope;
}

/**
 * `CLIENT_REPORT_REQUEST_STORE` — the client's side of report requests on the request's transaction (task 247.1). Every
 * statement names the client's side; the client's update policy holds the match a naming must meet (row (2)), and the
 * update trigger refuses the client moving anything the monitor asked.
 */
@Injectable()
export class ClientReportRequestStoreRepository extends TenantRepository<never> implements ClientReportRequestStore {
  protected readonly entity = 'core.monitor_report_request' as never;

  async listClient(): Promise<readonly ReportRequest[]> {
    const rows = await this.manager.query<ReportRequestRow[]>(
      `SELECT ${REPORT_REQUEST_COLUMNS} FROM ${REPORT_REQUEST_FROM}
        WHERE ${CLIENTS} AND q.withdrawn_at IS NULL
        ORDER BY q.due_date, q.fiscal_year, q.id`,
    );
    return rows.map(toReportRequest);
  }

  /** The period first and in a statement of its own, the order its lock takes the two in. */
  async holdReport(input: { readonly reportId: string }): Promise<void> {
    await this.manager.query(
      `SELECT 1 FROM core.reporting_period p
        WHERE p.id = (SELECT rep.reporting_period_id FROM core.report rep WHERE rep.id = $1) FOR SHARE`,
      [input.reportId],
    );
    await this.manager.query(`SELECT 1 FROM core.report rep WHERE rep.id = $1 FOR SHARE`, [input.reportId]);
  }

  async lockClients(input: { readonly id: string }): Promise<ReportRequest | null> {
    const rows = await this.manager.query<ReportRequestRow[]>(
      `SELECT ${REPORT_REQUEST_COLUMNS} FROM ${REPORT_REQUEST_FROM} WHERE q.id = $1 AND ${CLIENTS} FOR UPDATE OF q`,
      [input.id],
    );
    return rows.length > 0 ? toReportRequest(rows[0]) : null;
  }

  async reports(): Promise<readonly ClientReport[]> {
    // A deleted report is hidden by `report_not_deleted`, so no clause here says so (task 192).
    const rows = await this.manager.query<ClientReportRow[]>(
      `SELECT rep.id, e.name AS entity_name, p.fiscal_year, rep.scope
         FROM core.report rep
         JOIN core.reporting_period p ON p.id = rep.reporting_period_id
         JOIN core.reporting_entity e ON e.id = p.reporting_entity_id
        WHERE rep.organization_id = ${BOUND}
        ORDER BY p.fiscal_year DESC, ${collated('e.name')}, rep.id`,
    );
    return rows.map((row) => ({ reportId: row.id, entityName: row.entity_name, fiscalYear: row.fiscal_year, scope: row.scope }));
  }

  async name(input: { readonly id: string; readonly report: ClientReport }): Promise<ReportRequest> {
    await this.manager.query(
      `UPDATE core.monitor_report_request q
          SET named_report_id = $2, named_scope = $3, named_at = now(), updated_at = now()
        WHERE q.id = $1 AND ${CLIENTS}`,
      [input.id, input.report.reportId, input.report.scope],
    );
    return this.reread(input.id);
  }

  async unname(input: { readonly id: string }): Promise<ReportRequest> {
    await this.manager.query(`UPDATE core.monitor_report_request q SET ${UNNAMED}, updated_at = now() WHERE q.id = $1 AND ${CLIENTS}`, [
      input.id,
    ]);
    return this.reread(input.id);
  }

  async naming(input: { readonly reportId: string }): Promise<readonly ReportRequest[]> {
    const rows = await this.manager.query<ReportRequestRow[]>(
      `SELECT ${REPORT_REQUEST_COLUMNS} FROM ${REPORT_REQUEST_FROM}
        WHERE ${CLIENTS} AND q.named_report_id = $1 AND q.withdrawn_at IS NULL`,
      [input.reportId],
    );
    return rows.map(toReportRequest);
  }

  private async reread(id: string): Promise<ReportRequest> {
    const [row] = await this.manager.query<ReportRequestRow[]>(
      `SELECT ${REPORT_REQUEST_COLUMNS} FROM ${REPORT_REQUEST_FROM} WHERE q.id = $1 AND ${CLIENTS}`,
      [id],
    );
    return toReportRequest(row);
  }
}
