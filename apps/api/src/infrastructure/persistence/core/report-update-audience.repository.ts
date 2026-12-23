import { Injectable } from '@nestjs/common';
import type { ReportUpdateAudience } from '@api/modules/core/calculator/interfaces/report-update-audience.interface';
import type { FactorSetPin } from '@api/modules/core/calculator/models/factor-set.model';
import type { AffectedReport } from '@api/modules/core/calculator/models/report-update.model';
import { TenantRepository } from '../tenant-repository';
import { editAudience, entitiesOfReports } from './edit-audience';
import { REPORTS_ON_FACTOR_SET, factorSetParameters } from './reports-on-factor-set';

/**
 * `REPORT_UPDATE_AUDIENCE` (task 37.3) — one organization's affected reports and its editors, **on the transaction
 * `TENANT_WORK` bound to it**, so row-level security scopes both reads to that organization and nothing here names it.
 * `esg_worker` reads the reports, the periods, the entities and the runs as every worker read does, and
 * `identity.membership` since the migration this task added.
 *
 * Which reports a set reaches is `REPORTS_ON_FACTOR_SET`'s, which A-05's preview counts by too (task 296).
 */
@Injectable()
export class ReportUpdateAudienceRepository extends TenantRepository<never> implements ReportUpdateAudience {
  protected readonly entity = 'core.report' as never;

  async affectedReports(query: {
    readonly pin: FactorSetPin;
    readonly periodsFrom: string | null;
  }): Promise<readonly AffectedReport[]> {
    const rows = await this.manager.query<{ id: string; entity_name: string; fiscal_year: number }[]>(
      `SELECT r.id, e.name AS entity_name, p.fiscal_year ${REPORTS_ON_FACTOR_SET}
        ORDER BY r.id`,
      [...factorSetParameters({ ...query.pin, periodsFrom: query.periodsFrom })],
    );
    return rows.map((row) => ({ reportId: row.id, entityName: row.entity_name, fiscalYear: row.fiscal_year }));
  }

  async editors(query: { readonly reportIds: readonly string[] }): Promise<readonly string[]> {
    return editAudience(this.manager, { entityIds: await entitiesOfReports(this.manager, query.reportIds) });
  }
}
