import { Injectable } from '@nestjs/common';
import { ENTITY_STATUS } from '@api/modules/core/entity/models/reporting-entity.model';
import type { ClientReads } from '@api/modules/core/advisor/interfaces/client-reads.interface';
import type { ClientPeriod } from '@api/modules/core/advisor/models/board.model';
import type { NamedEntity } from '@api/modules/core/advisor/models/roster.model';
import { collated } from '../collation';
import { TenantRepository } from '../tenant-repository';

interface PeriodRow {
  entity_id: string;
  entity_name: string;
  period_id: string;
  fiscal_year: number;
  period_start: string;
  period_start_tz: string;
  period_end: string;
  period_end_tz: string;
  due_date: string | null;
  due_date_tz: string | null;
  resolved: number | null;
  reasoned: number | null;
  outstanding: number | null;
}

/**
 * `CLIENT_READS` (task 118) — on the transaction `CLIENT_WORK` opened inside one client, so **no statement names an
 * organization or an entity**: the organization's policies answer for the client, and 117's restrictive entity policy
 * on every table read here answers for the grant (§12.5.6's task-117 row (1)). An entity outside the grant is simply
 * absent, as is a deleted report (`report_not_deleted`).
 *
 * The counts are the run's stored roll-up (`core.validation_run`, task 41.3), read as it left them. Dates as `::text`,
 * as every legal date in this repository is read (NFR-34).
 */
@Injectable()
export class AdvisorClientReadsRepository extends TenantRepository<never> implements ClientReads {
  protected readonly entity = 'core.reporting_entity' as never;

  async grantedEntities(): Promise<readonly NamedEntity[]> {
    return this.manager.query<NamedEntity[]>(
      `SELECT e.id, e.name FROM core.reporting_entity e ORDER BY ${collated('e.name')}, e.id`,
    );
  }

  async openPeriods(): Promise<readonly ClientPeriod[]> {
    const rows = await this.manager.query<PeriodRow[]>(
      `SELECT e.id AS entity_id, e.name AS entity_name, p.id AS period_id, p.fiscal_year,
              p.period_start::text AS period_start, p.period_start_tz, p.period_end::text AS period_end, p.period_end_tz,
              p.due_date::text AS due_date, p.due_date_tz, v.resolved, v.reasoned, v.outstanding
         FROM core.reporting_period p
         JOIN core.reporting_entity e ON e.id = p.reporting_entity_id
         LEFT JOIN core.report r ON r.reporting_period_id = p.id
         LEFT JOIN core.validation_run v ON v.report_id = r.id
        WHERE p.locked_at IS NULL AND e.status <> $1
        ORDER BY ${collated('e.name')}, e.id, p.period_start, p.id`,
      [ENTITY_STATUS.ARCHIVED],
    );
    return rows.map((row) => ({
      entityId: row.entity_id,
      entityName: row.entity_name,
      periodId: row.period_id,
      fiscalYear: row.fiscal_year,
      periodStart: { date: row.period_start, timezone: row.period_start_tz },
      periodEnd: { date: row.period_end, timezone: row.period_end_tz },
      dueDate: row.due_date === null || row.due_date_tz === null ? null : { date: row.due_date, timezone: row.due_date_tz },
      counts:
        row.resolved === null || row.reasoned === null || row.outstanding === null
          ? null
          : { resolved: row.resolved, reasoned: row.reasoned, outstanding: row.outstanding },
    }));
  }
}
