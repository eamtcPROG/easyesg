/**
 * The keys of FR-164's and FR-165's notices (task 51.2; `architecture.md` §12.5.6's task-51.2 row, (c)).
 *
 * **One spelling for the three places that name them**: the scheduled check raises and cancels them (`core/validation`),
 * the write that answers the last outstanding field cancels one (`core/disclosure`), and a lock cancels both
 * (`core/period`). A cancellation names the raise's key exactly (FR-167), so a second spelling anywhere is a notice that
 * is never withdrawn — beside the port, in the one surface those modules share.
 */

/** The outstanding-report notice: one per report, its audience the default. */
export const outstandingReportSubject = (reportId: string): string => `report:${reportId}:outstanding`;

/** A deadline notice: one per period and lead time, each its own notice (182/132). */
export const reportDeadlineSubject = (input: { readonly periodId: string; readonly leadTimeDays: number }): string =>
  `period:${input.periodId}:deadline:${input.leadTimeDays}`;

/**
 * A monitor's due date served by the deadline notice (task 251.1; FR-228 behaviour 3; §12.5.6's task-251 row (3)): raised
 * in the client, keyed by the request and the lead time, so a filing, a withdrawal or the end of access withdraws exactly
 * the request's, and a sweep run twice on a day folds into the notice it opened.
 */
export const monitorRequestDeadlineSubject = (input: { readonly requestId: string; readonly leadTimeDays: number }): string =>
  `monitor-request:${input.requestId}:deadline:${input.leadTimeDays}`;

/**
 * Whose due date a deadline notice counts down to — the wording's `source` select: the period's own (task 51.2), or a
 * date a monitoring organization asked for (task 251.1), which the wording names.
 */
export const REPORT_DEADLINE_SOURCE = { OWN: 'own', MONITOR: 'monitor' } as const;

export type ReportDeadlineSource = (typeof REPORT_DEADLINE_SOURCE)[keyof typeof REPORT_DEADLINE_SOURCE];

/**
 * Whether the report a deadline notice counts down to was begun — the wording's `started` select, one word as every
 * select the catalogues word is. The period's check (task 51.2) and a monitor's sweep (task 251.1) both write it.
 */
export const REPORT_DEADLINE_STARTED = { YES: 'yes', NO: 'no' } as const;

export type ReportDeadlineStarted = (typeof REPORT_DEADLINE_STARTED)[keyof typeof REPORT_DEADLINE_STARTED];
