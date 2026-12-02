import type { CalcReport, CalcReports } from '../interfaces/calc-report.interface';
import type { CalcRunStore } from '../interfaces/calc-run-store.interface';
import type { FactorSets } from '../interfaces/factor-sets.interface';
import type { FactorSet } from '../models/factor-set.model';

/**
 * **The factor set a report's figures use** (task 236; `architecture.md` §12.5.6's task-236 row (3)): the set the
 * report's latest calculator run is pinned to, and with no run yet the set in force for the period's start — the one a
 * run would use (the task-37 row). What S-34 shows before a support request is sent and what the request records, one
 * function read by both, so the two cannot disagree.
 *
 * **A run whose pin no longer reads answers no set, never the set in force**: that run's figures were computed under the
 * pinned set, and naming another would tell support the wrong factors. `null` for a report the bound organization's row
 * security does not let it read — unknown and another tenant's are one answer.
 */
export class ReadReportFactorSet {
  constructor(
    private readonly reports: CalcReports,
    private readonly runs: CalcRunStore,
    private readonly factorSets: FactorSets,
  ) {}

  async execute(query: {
    readonly reportId: string;
  }): Promise<{ readonly report: CalcReport; readonly factorSet: FactorSet | null } | null> {
    const report = await this.reports.find({ reportId: query.reportId });
    if (report === null) return null;
    const latest = await this.runs.latest({ reportId: query.reportId });
    const factorSet =
      latest === null
        ? this.factorSets.inForce({ country: report.countryCode, periodStart: report.periodStart.date })
        : await this.factorSets.pinned(latest.factorSet);
    return { report, factorSet };
  }
}
