import { REPORT_STATUS } from '@api/modules/core/disclosure/models/report.model';

/**
 * **Which open reports a factor set leaving force reaches** (FR-71, FR-166; `architecture.md` §12.5.6's task-37.3/37.4
 * row (3), its task-295 row (4)) — those whose latest run used it and, where it only ended on a day, whose period starts
 * from that day. A `FROM` and its `WHERE`: the notice names the reports it finds, and A-05's preview counts them (task
 * 296), so what an operator confirms over is what the notice then tells.
 *
 * **A report's latest run is the one recorded last**, `recorded_at` and then the id for two in one instant — the figure
 * B3 holds is that run's (task 38.4), and an earlier run of the report is history.
 *
 * **A deleted report is left out by name.** The worker's row security hides one already; the preview's role bypasses
 * row security, so for it this clause is the only thing that does (task 192).
 */
export const REPORTS_ON_FACTOR_SET = `
         FROM core.report r
         JOIN core.reporting_period p ON p.id = r.reporting_period_id
         JOIN core.reporting_entity e ON e.id = p.reporting_entity_id
         JOIN LATERAL (
           SELECT c.factor_set_country, c.factor_set_revision
             FROM core.calc_run c
            WHERE c.report_id = r.id
            ORDER BY c.recorded_at DESC, c.id DESC
            LIMIT 1
         ) latest ON true
        WHERE r.status = $1 AND r.deleted_at IS NULL
          AND latest.factor_set_country = $2 AND latest.factor_set_revision = $3
          AND ($4::date IS NULL OR p.period_start >= $4::date)`;

/** The statement's four parameters, in its order. */
export const factorSetParameters = (query: {
  readonly country: string;
  readonly revision: number;
  /** The day the set left force; null where it left its whole window. */
  readonly periodsFrom: string | null;
}): readonly unknown[] => [REPORT_STATUS.OPEN, query.country, query.revision, query.periodsFrom];
