/**
 * Appending to FR-105's stream, `audit.metering_event` (tasks 62.1, 62.4, 62.5; `architecture.md` §12.5.6's task-62 and
 * task-69 rows, §9.6).
 *
 * **In `contracts/` because the stream's writers are the core's modules and its owner is `platform/metering`** —
 * `system-audit-log.port.ts`'s reason. Its writers: `core/disclosure`'s wizard writes, for a report's first value and
 * each module it reaches; `core/validation`'s run, for a module completed, a report ready to file and a rule fired;
 * `core/export`'s settlement, for a successful export; and `platform/support`, for a member's request. Task 62.2 adds
 * the seams 54.2 enumerated.
 *
 * **The event commits with the action, on the caller's own transaction** (the task-62 row (4)) — the opposite of the
 * system audit log's contract, and on purpose: an access log records refusals, which roll back, while a metered action
 * that rolled back did not happen and must not be counted. Called with no tenant transaction it throws rather than
 * open one.
 *
 * **Recording an event twice records it once.** The writer holds a lock on the event key and appends only where no
 * event carries it, which is FR-105 behaviour 3's de-duplication — so a caller may record without first asking
 * whether it already did, and a report's *first* value saved is simply recorded on every write that stores one.
 */

/** The actions metered — a closed vocabulary, the table's `CHECK` constraints its database copy. */
export const METERED_ACTION = {
  /** A report's first value saved through S-07 — where FR-83's completion time starts (row (1)). Not billable-shaped. */
  FIRST_VALUE_SAVED: 'report.first_value_saved',
  /** An export's file produced and its record settled — FR-83's exports by format, and the completion it ends. */
  EXPORT_COMPLETED: 'report.export_completed',
  /** A module's first answer saved — where the funnel's row starts (the task-69 row (2)). */
  MODULE_REACHED: 'report.module_reached',
  /** A module first read with nothing outstanding by a validation run — the funnel row's *Completed*. */
  MODULE_COMPLETED: 'report.module_completed',
  /** A report first read ready to file by a validation run — where *Review → filed* starts. */
  READY_TO_FILE: 'report.ready_to_file',
  /** A rule's findings in a check a person asked for, its quantity the findings (the task-69 row (4)). */
  RULE_FIRED: 'validation.rule_fired',
  /** A member's support request, with the module it names (the task-69 row (3)). */
  SUPPORT_REQUEST_RECEIVED: 'support.request_received',
} as const;

export type MeteredAction = (typeof METERED_ACTION)[keyof typeof METERED_ACTION];

/** What every event names: its action, what it counts, who acted and what it says beyond the four attributes. */
interface MeteredEvent {
  readonly action: MeteredAction;
  /** The thing counted, whose id keys the event with its action — `<action>/<subjectId>`. */
  readonly subjectId: string;
  /**
   * The member who acted, whose interface locale the event records (182/54) — the export's requester for an export.
   * `null` where nobody is known, a run on the worker above all; the event then records no locale.
   */
  readonly actorId: string | null;
  /** Units of the action; one where absent. A rule's firing counts its findings. */
  readonly quantity?: number;
  /** The module the event is about, `B1` … `C9`. */
  readonly moduleKey?: string;
  /** The rule the event is about, as the rule set names it. */
  readonly ruleKey?: string;
}

/** An action about one report, which is what every event but a support request is. */
export interface MeteredReportAction extends MeteredEvent {
  readonly reportId: string;
  /** The file's format, for an export's event; absent for any other. */
  readonly exportFormat?: string;
}

/** An action about the bound organization and no report — a member's support request. */
export type MeteredOrganizationAction = MeteredEvent;

export interface MeteringStream {
  /**
   * Appends the event, with the segment the report and the actor stand in now (the task-62 row (2)): the actor's
   * interface locale, the report's entity's legal form and its scope. The organization is the report's, under the bound
   * organization's row security, so a report the transaction cannot see records nothing.
   */
  record(event: MeteredReportAction): Promise<void>;

  /**
   * Appends an event of the bound organization that names no report, with the actor's interface locale and the legal
   * form of the organization's first entity — the one A-02 lists (the task-69 row, *How it is built*).
   */
  recordForOrganization(event: MeteredOrganizationAction): Promise<void>;
}

/** DI token beside the interface, so a consumer imports one thing (CLAUDE.md, P-7). */
export const METERING_STREAM = Symbol('METERING_STREAM');

/** The event key: what de-duplicates the stream, one per action and subject. */
export function meteringEventKey(event: Pick<MeteredEvent, 'action' | 'subjectId'>): string {
  return `${event.action}/${event.subjectId}`;
}
