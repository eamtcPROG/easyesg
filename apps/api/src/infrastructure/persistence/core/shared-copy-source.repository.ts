import { Injectable } from '@nestjs/common';
import type { SharedCopySource } from '@api/modules/core/monitor/interfaces/shared-copy-source.interface';
import type { SharedReportSource } from '@api/modules/core/monitor/models/shared-copy.model';
import { TenantRepository } from '../tenant-repository';
import { toSharedFigure, type SharedFigureRow } from './shared-figure-row';

/**
 * `SHARED_COPY_SOURCE` on the worker, as `esg_worker` **bound to the client** by `TENANT_WORK` (task 249.1): one report's
 * filed mark, its last run's roll-up and its numeric figures, through the client's own policies — a report deleted, or
 * not the bound client's, reads as nothing. **Only figures holding a number are read** (the task-249 row (3); OQ-63's
 * assumption (c)): a text, a date, a yes or no, a not-available reason and a field cleared stay with the client.
 */
@Injectable()
export class SharedCopySourceRepository extends TenantRepository<never> implements SharedCopySource {
  protected readonly entity = 'core.report_disclosure_value' as never;

  async read(input: { readonly reportId: string }): Promise<SharedReportSource | null> {
    const [report] = await this.manager.query<
      {
        filed_on: string | null;
        filed_on_tz: string | null;
        validated: boolean;
        resolved: number | null;
        reasoned: number | null;
        outstanding: number | null;
      }[]
    >(
      `SELECT r.filed_on::text AS filed_on, r.filed_on_tz, v.report_id IS NOT NULL AS validated,
              v.resolved, v.reasoned, v.outstanding
         FROM core.report r
         LEFT JOIN core.validation_run v ON v.report_id = r.id
        WHERE r.id = $1`,
      [input.reportId],
    );
    if (report === undefined) return null;
    const figures = await this.manager.query<SharedFigureRow[]>(
      `SELECT element_key, dimension_key, ordinal, value_numeric::text AS value, unit_code
         FROM core.report_disclosure_value
        WHERE report_id = $1 AND value_numeric IS NOT NULL
        ORDER BY element_key, dimension_key, ordinal`,
      [input.reportId],
    );
    return {
      filedOn:
        report.filed_on === null || report.filed_on_tz === null
          ? null
          : { date: report.filed_on, timezone: report.filed_on_tz },
      counts: report.validated
        ? { resolved: report.resolved ?? 0, reasoned: report.reasoned ?? 0, outstanding: report.outstanding ?? 0 }
        : null,
      figures: figures.map(toSharedFigure),
    };
  }
}
