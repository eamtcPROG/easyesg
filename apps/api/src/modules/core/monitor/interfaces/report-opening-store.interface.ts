import type { ReportOpeningPage } from '../models/monitoring-access.model';

/**
 * The client's record of each opening of its report by a monitor's officer (task 246.1; FR-220 behaviour 3;
 * §12.5.6's task-246 row (2)), on the request's transaction bound to the client. Read only here: task 248's entry
 * writes it.
 */
export interface ReportOpeningStore {
  /** One page of the bound organization's openings, newest first, and how many there are in all. */
  page(input: { readonly skip: number; readonly take: number }): Promise<ReportOpeningPage>;
}

export const REPORT_OPENING_STORE = Symbol('REPORT_OPENING_STORE');
