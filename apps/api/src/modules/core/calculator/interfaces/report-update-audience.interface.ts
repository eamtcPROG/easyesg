import type { FactorSetPin } from '../models/factor-set.model';
import type { AffectedReport } from '../models/report-update.model';

/**
 * What one organization's notice is about and who it reaches (task 37.3) — read **bound to that organization**, inside
 * `TENANT_WORK`, so row-level security is what scopes both answers.
 */
export interface ReportUpdateAudience {
  /**
   * The organization's open reports whose latest run is pinned to the revision (row (3)): a locked, ready-to-file or
   * filed report cannot be recalculated (FR-22, FR-73), and an earlier run of a report is history. `periodsFrom` keeps
   * those whose period starts on or after it — a set that still serves the periods before that day (task 295).
   */
  affectedReports(query: {
    readonly pin: FactorSetPin;
    readonly periodsFrom: string | null;
  }): Promise<readonly AffectedReport[]>;

  /**
   * The accounts with edit access to the reports — its Editors and Organization Administrator (182/135) — and, since task 121.2, the firm members holding it through an advisor relationship whose grant names one
   * of the reports' entities (`editAudience`).
   */
  editors(query: { readonly reportIds: readonly string[] }): Promise<readonly string[]>;
}

export const REPORT_UPDATE_AUDIENCE = Symbol('REPORT_UPDATE_AUDIENCE');
