import type { LegalDate } from '@api/contracts/types/time';
import type { ReportScope } from '@api/modules/core/disclosure/models/report.model';
import type { ReportRequest } from '../models/report-request.model';

/** What an ask or a change states (FR-221 behaviour 1, 4). */
export interface RequestTerms {
  readonly fiscalYear: number;
  readonly scope: ReportScope;
  readonly dueDate: LegalDate;
}

/**
 * The monitor's report requests, on the request's transaction bound to the monitor (task 247.1; FR-221). Only the
 * monitor's own — `organization_id` the bound organization — whatever their state; which are open is the use case's
 * (`isOpenRequest`).
 */
export interface ReportRequestStore {
  /** The monitor's requests not withdrawn, soonest due first, then by client name. */
  list(): Promise<readonly ReportRequest[]>;

  /** The monitor's request by id, locked for the change that follows; null where it is not the monitor's. */
  lockMonitors(input: { readonly id: string }): Promise<ReportRequest | null>;

  /**
   * Records one request per relationship, in one statement. Throws `ReportRequestOpenError` where any of them already
   * has an open request for that year (row (b)), so none is recorded.
   */
  create(input: {
    readonly terms: RequestTerms;
    readonly relationships: readonly { readonly relationshipId: string; readonly clientOrganizationId: string }[];
    /** Who asked — the request's account. */
    readonly requestedBy: string;
  }): Promise<readonly ReportRequest[]>;

  /**
   * Writes new terms and, where `keepNaming` is false, clears the naming in the same statement (row (2)). Throws
   * `ReportRequestOpenError` where the new year is already open for that client.
   */
  change(input: { readonly id: string; readonly terms: RequestTerms; readonly keepNaming: boolean }): Promise<ReportRequest>;

  /** Marks the request withdrawn and clears its naming. */
  withdraw(input: { readonly id: string }): Promise<ReportRequest>;
}

export const REPORT_REQUEST_STORE = Symbol('REPORT_REQUEST_STORE');
