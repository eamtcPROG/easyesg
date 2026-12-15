import { REPORT_SCOPE, type ReportScope } from '@api/modules/core/disclosure/models/report.model';

/** What a request asks, or what a report is: a fiscal year and a scope. */
export interface YearAndScope {
  readonly fiscalYear: number;
  readonly scope: ReportScope;
}

/**
 * Whether a report answers a request (OQ-12; `architecture.md` §12.5.6's task-247 row (2)): **its fiscal year is the
 * request's, and its scope the requested one or wider** — the Comprehensive scope answers a Basic request, being
 * additive over it (FR-177). The naming dialogue's list and the naming's refusal read this; the client's update policy
 * states it again in SQL, where it is the floor rather than the rule's home.
 */
export const answersRequest = (input: { readonly request: YearAndScope; readonly report: YearAndScope }): boolean =>
  input.report.fiscalYear === input.request.fiscalYear &&
  (input.report.scope === REPORT_SCOPE.BASIC_AND_COMPREHENSIVE || input.request.scope === REPORT_SCOPE.BASIC);

/**
 * Whether a named report still answers a request the monitor changes (row (2)): the named report's year is the one the
 * request asked before the change — the triggers on the report and its period keep that true — and its scope is the one
 * the naming carries. A change of the due date alone always keeps it.
 */
export const keepsNaming = (input: {
  readonly before: YearAndScope;
  readonly after: YearAndScope;
  readonly namedScope: ReportScope;
}): boolean =>
  answersRequest({ request: input.after, report: { fiscalYear: input.before.fiscalYear, scope: input.namedScope } });
