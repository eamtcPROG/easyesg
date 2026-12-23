import type { ClientReport, ReportRequest } from '../models/report-request.model';

/**
 * The client's side of report requests, on the request's transaction bound to the client (task 247.1; FR-222). The
 * policy admits either side's rows, so every read names the client's side as a predicate.
 */
export interface ClientReportRequestStore {
  /** The requests asked of the bound organization and not withdrawn, soonest due first. */
  listClient(): Promise<readonly ReportRequest[]>;

  /**
   * Keeps a report's modules, its year and its being there as they stand until the caller's transaction ends (task 303;
   * `architecture.md` §12.5.6's task-303 row): a change of any of them waits, and then un-names what it no longer
   * answers. **Asked before `lockClients`**, since such a change writes the report first and the request after it, and
   * the other order would have each wait on the other. A report that is not the organization's is held by nobody.
   */
  holdReport(input: { readonly reportId: string }): Promise<void>;

  /** The request asked of the bound organization, locked for the naming that follows; null where there is none. */
  lockClients(input: { readonly id: string }): Promise<ReportRequest | null>;

  /** The bound organization's reports that are not deleted, with their entity, year and scope. */
  reports(): Promise<readonly ClientReport[]>;

  /** Names the report, with the scope it holds now; the client's update policy holds the match below this (row (2)). */
  name(input: { readonly id: string; readonly report: ClientReport }): Promise<ReportRequest>;

  /** Clears the naming. */
  unname(input: { readonly id: string }): Promise<ReportRequest>;

  /** The requests asked of the bound organization that name the report, not withdrawn. */
  naming(input: { readonly reportId: string }): Promise<readonly ReportRequest[]>;
}

export const CLIENT_REPORT_REQUEST_STORE = Symbol('CLIENT_REPORT_REQUEST_STORE');
