import { Injectable } from '@nestjs/common';
import type { PortfolioReads } from '@api/modules/core/monitor/interfaces/portfolio-reads.interface';
import type { FigureColumn } from '@api/modules/core/monitor/models/portfolio.model';
import type { SharedFigure, SharedReport } from '@api/modules/core/monitor/models/shared-copy.model';
import { TenantRepository } from '../tenant-repository';
import { toSharedFigure, type SharedFigureRow } from './shared-figure-row';

interface ProgressRow {
  request_id: string;
  report_state: SharedReport['state'];
  completion_status: SharedReport['completionStatus'];
  completion_percent: number | null;
  filed_on: string | null;
  filed_on_tz: string | null;
}

/**
 * `PORTFOLIO_READS` — S-47's and S-48's reads of the monitor's own copy, on the request's transaction as `esg_app`
 * (task 250; FR-223, FR-224; D-18). **No statement names an organization or a client's table**: the two copy tables'
 * tenant policies admit the bound monitor's rows and nothing else, so the reads are ordinary tenant-scoped queries
 * (FR-223 AC-4, FR-224 AC-4) — `test/monitor-portfolio.e2e-spec.ts` reads them bound to a client and finds none.
 */
@Injectable()
export class MonitorPortfolioRepository extends TenantRepository<never> implements PortfolioReads {
  protected readonly entity = 'core.monitor_shared_report' as never;

  async progress(): Promise<ReadonlyMap<string, SharedReport>> {
    const rows = await this.manager.query<ProgressRow[]>(
      `SELECT request_id, report_state, completion_status, completion_percent, filed_on::text AS filed_on, filed_on_tz
         FROM core.monitor_shared_report`,
    );
    return new Map(
      rows.map((row) => [
        row.request_id,
        {
          state: row.report_state,
          completionStatus: row.completion_status,
          completionPercent: row.completion_percent,
          filedOn: row.filed_on === null || row.filed_on_tz === null ? null : { date: row.filed_on, timezone: row.filed_on_tz },
        },
      ]),
    );
  }

  async reminders(): Promise<ReadonlyMap<string, Date>> {
    // The monitor's own record (task 251.2), under the reminder table's tenant policy.
    const rows = await this.manager.query<{ request_id: string; sent_at: Date }[]>(
      `SELECT request_id, max(sent_at) AS sent_at FROM core.monitor_request_reminder GROUP BY request_id`,
    );
    return new Map(rows.map((row) => [row.request_id, row.sent_at]));
  }

  async figures(input: {
    readonly requestIds: readonly string[];
  }): Promise<readonly { readonly requestId: string; readonly figure: SharedFigure }[]> {
    const rows = await this.manager.query<(SharedFigureRow & { request_id: string })[]>(
      `SELECT request_id, element_key, dimension_key, ordinal, value_numeric::text AS value, unit_code
         FROM core.monitor_shared_figure
        WHERE request_id = ANY($1::uuid[])
        ORDER BY request_id, element_key, dimension_key, ordinal`,
      [[...input.requestIds]],
    );
    return rows.map((row) => ({ requestId: row.request_id, figure: toSharedFigure(row) }));
  }

  async heldMembers(): Promise<readonly FigureColumn[]> {
    const rows = await this.manager.query<{ element_key: string; dimension_key: string }[]>(
      `SELECT DISTINCT element_key, dimension_key FROM core.monitor_shared_figure
        WHERE dimension_key <> '' ORDER BY element_key, dimension_key`,
    );
    return rows.map((row) => ({ element: row.element_key, member: row.dimension_key }));
  }
}
