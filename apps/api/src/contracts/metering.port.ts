/**
 * Appending to FR-105's stream, `audit.metering_event` (tasks 62.1, 62.4; `architecture.md` §12.5.6's task-62 row, §9.6).
 *
 * **In `contracts/` because the stream's writers are the core's modules and its owner is `platform/metering`** —
 * `system-audit-log.port.ts`'s reason. Since task 62.4 two writers: `core/disclosure`'s wizard writes, for a report's
 * first value saved, and `core/export`'s settlement, for a successful export. Task 62.2 adds the seams 54.2 enumerated.
 *
 * **The event commits with the action, on the caller's own transaction** (row (4)) — the opposite of the system audit
 * log's contract, and on purpose: an access log records refusals, which roll back, while a metered action that rolled
 * back did not happen and must not be counted. Called with no tenant transaction it throws rather than open one.
 *
 * **Recording an event twice records it once.** The writer holds a lock on the event key and appends only where no
 * event carries it, which is FR-105 behaviour 3's de-duplication — so a caller may record without first asking
 * whether it already did, and a report's *first* value saved is simply recorded on every write that stores one.
 */

/** The actions metered since task 62.4 — a closed vocabulary, the table's `CHECK` constraints its database copy. */
export const METERED_ACTION = {
  /** A report's first value saved through S-07 — where FR-83's completion time starts (row (1)). Not billable-shaped. */
  FIRST_VALUE_SAVED: 'report.first_value_saved',
  /** An export's file produced and its record settled — FR-83's exports by format, and the completion it ends. */
  EXPORT_COMPLETED: 'report.export_completed',
} as const;

export type MeteredAction = (typeof METERED_ACTION)[keyof typeof METERED_ACTION];

/** An action about one report, which is what both of 62.4's events are. */
export interface MeteredReportAction {
  readonly action: MeteredAction;
  /** The thing counted, whose id keys the event: the report for its first value, the export for a completion. */
  readonly subjectId: string;
  readonly reportId: string;
  /**
   * The member who acted, whose interface locale the event records (182/54) — the export's requester for an export.
   * `null` where nobody is known; the event then records no locale.
   */
  readonly actorId: string | null;
  /** The file's format, for an export's event; absent for any other. */
  readonly exportFormat?: string;
}

export interface MeteringStream {
  /**
   * Appends the event for one unit of the action, keyed `<action>/<subjectId>`, with the segment the report and the
   * actor stand in now (row (2)): the actor's interface locale, the report's entity's legal form and its scope. The
   * organization is the report's, under the bound organization's row security, so a report the transaction cannot
   * see records nothing.
   */
  record(event: MeteredReportAction): Promise<void>;
}

/** DI token beside the interface, so a consumer imports one thing (CLAUDE.md, P-7). */
export const METERING_STREAM = Symbol('METERING_STREAM');

/** The event key: what de-duplicates the stream, one per action and subject. */
export function meteringEventKey(event: Pick<MeteredReportAction, 'action' | 'subjectId'>): string {
  return `${event.action}/${event.subjectId}`;
}
