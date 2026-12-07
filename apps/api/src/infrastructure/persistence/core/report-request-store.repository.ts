import { Injectable } from '@nestjs/common';
import { ReportRequestOpenError } from '@api/modules/core/monitor/errors/monitor.errors';
import type { ReportRequestStore, RequestTerms } from '@api/modules/core/monitor/interfaces/report-request-store.interface';
import type { ReportRequest } from '@api/modules/core/monitor/models/report-request.model';
import { collated } from '../collation';
import { violatesUniqueIndex } from '../sql-state';
import { TenantRepository } from '../tenant-repository';
import {
  BOUND,
  REPORT_REQUEST_COLUMNS,
  REPORT_REQUEST_FROM,
  UNNAMED,
  toReportRequest,
  type ReportRequestRow,
} from './report-request-row';

/** One open request per relationship and year (`architecture.md` §12.5.6's task-247 row (b)). */
const OPEN_KEY = 'monitor_report_request_open_key';

const MONITORS = `q.organization_id = ${BOUND}`;

/**
 * `REPORT_REQUEST_STORE` — the monitor's report requests on the request's transaction (task 247.1). The policy admits
 * either side's rows, so every statement names the monitor's side; the insert policy refuses a relationship that is not
 * the monitor's, active, to that very client, and the update trigger refuses the monitor setting a naming — both below
 * the use case that already judged them.
 */
@Injectable()
export class ReportRequestStoreRepository extends TenantRepository<never> implements ReportRequestStore {
  protected readonly entity = 'core.monitor_report_request' as never;

  async list(): Promise<readonly ReportRequest[]> {
    const rows = await this.manager.query<ReportRequestRow[]>(
      `SELECT ${REPORT_REQUEST_COLUMNS} FROM ${REPORT_REQUEST_FROM}
        WHERE ${MONITORS} AND q.withdrawn_at IS NULL
        ORDER BY q.due_date, ${collated('r.client_name')}, q.id`,
    );
    return rows.map(toReportRequest);
  }

  async lockMonitors(input: { readonly id: string }): Promise<ReportRequest | null> {
    const rows = await this.manager.query<ReportRequestRow[]>(
      `SELECT ${REPORT_REQUEST_COLUMNS} FROM ${REPORT_REQUEST_FROM}
        WHERE q.id = $1 AND ${MONITORS} FOR UPDATE OF q`,
      [input.id],
    );
    return rows.length > 0 ? toReportRequest(rows[0]) : null;
  }

  async create(input: Parameters<ReportRequestStore['create']>[0]): Promise<readonly ReportRequest[]> {
    if (input.relationships.length === 0) return [];
    try {
      const rows = await this.manager.query<ReportRequestRow[]>(
        `WITH q AS (
           INSERT INTO core.monitor_report_request
             (organization_id, relationship_id, client_organization_id, fiscal_year, scope, due_date, due_date_tz, requested_by)
           SELECT ${BOUND}, asked.relationship_id, asked.client_organization_id, $3, $4, $5::date, $6, $7
             FROM unnest($1::uuid[], $2::uuid[]) AS asked (relationship_id, client_organization_id)
           RETURNING *
         )
         SELECT ${REPORT_REQUEST_COLUMNS} FROM q JOIN core.org_relationship r ON r.id = q.relationship_id
          ORDER BY ${collated('r.client_name')}, q.id`,
        [
          input.relationships.map((asked) => asked.relationshipId),
          input.relationships.map((asked) => asked.clientOrganizationId),
          ...termsOf(input.terms),
          input.requestedBy,
        ],
      );
      return rows.map(toReportRequest);
    } catch (error) {
      if (violatesUniqueIndex({ error, index: OPEN_KEY })) throw new ReportRequestOpenError();
      throw error;
    }
  }

  async change(input: { readonly id: string; readonly terms: RequestTerms; readonly keepNaming: boolean }): Promise<ReportRequest> {
    try {
      await this.manager.query(
        `UPDATE core.monitor_report_request q
            SET fiscal_year = $2, scope = $3, due_date = $4::date, due_date_tz = $5, updated_at = now()
                ${input.keepNaming ? '' : `, ${UNNAMED}`}
          WHERE q.id = $1 AND ${MONITORS}`,
        [input.id, ...termsOf(input.terms)],
      );
    } catch (error) {
      if (violatesUniqueIndex({ error, index: OPEN_KEY })) throw new ReportRequestOpenError();
      throw error;
    }
    return this.reread(input.id);
  }

  async withdraw(input: { readonly id: string }): Promise<ReportRequest> {
    await this.manager.query(
      `UPDATE core.monitor_report_request q SET withdrawn_at = now(), ${UNNAMED}, updated_at = now()
        WHERE q.id = $1 AND ${MONITORS}`,
      [input.id],
    );
    return this.reread(input.id);
  }

  /** The row an update just wrote, read back with its relationship — locked by the read before it, so it is there. */
  private async reread(id: string): Promise<ReportRequest> {
    const [row] = await this.manager.query<ReportRequestRow[]>(
      `SELECT ${REPORT_REQUEST_COLUMNS} FROM ${REPORT_REQUEST_FROM} WHERE q.id = $1 AND ${MONITORS}`,
      [id],
    );
    return toReportRequest(row);
  }
}

const termsOf = (terms: RequestTerms): [number, string, string, string] => [
  terms.fiscalYear,
  terms.scope,
  terms.dueDate.date,
  terms.dueDate.timezone,
];
