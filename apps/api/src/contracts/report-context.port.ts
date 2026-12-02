/**
 * A report as a support request names it (task 236; FR-212; `architecture.md` §12.5.6's task-236 row (2), (3)): its
 * entity and fiscal year, the taxonomy version it pins, and the factor set its figures use — the latest run's, else the
 * set in force for its period's start. In `contracts/` so `platform/support`, which records the request, reads what
 * `core/calculator` composes without importing it, `SUPPORT_TICKETS`' arrangement the other way round.
 *
 * **Read on the request's own tenant transaction**: `null` for a report the bound organization's row security does not
 * let it read, so another organization's report is never named — unknown and another tenant's are one answer.
 */
export interface ReportContext {
  readonly reportId: string;
  readonly entityName: string;
  readonly fiscalYear: number;
  readonly taxonomyVersion: string;
  /** The factor set's label, as S-09 names it — `null` where none is readable. */
  readonly factorSet: string | null;
}

export interface ReportContexts {
  find(query: { readonly reportId: string }): Promise<ReportContext | null>;
}

/** DI token beside the interface, so a consumer imports one thing (P-7). */
export const REPORT_CONTEXTS = Symbol('REPORT_CONTEXTS');
