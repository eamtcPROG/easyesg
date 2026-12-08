import type { LegalDate } from '@api/contracts/types/time';
import type { CompletionStatus, Counts } from '@api/modules/core/validation/models/roll-up.model';

/**
 * The shared-figures copy (task 249; FR-229; D-18; `architecture.md` §12.5.6's monitoring row (6) and the task-249 row):
 * what a monitoring organization holds, in its own tenant, of a report a client shares with it.
 */

/**
 * Whether a shared figure comes from a draft or from a filed report (monitoring row (2); FR-224 behaviour 2) — the
 * report's filed mark, read whole: a report is filed while its mark stands. Mirrors `monitor_shared_report_state_known`.
 */
export const SHARED_REPORT_STATE = {
  DRAFT: 'draft',
  FILED: 'filed',
} as const;

export type SharedReportState = (typeof SHARED_REPORT_STATE)[keyof typeof SHARED_REPORT_STATE];

/**
 * One numeric figure as the client's report holds it: the taxonomy element with the axis member and position that place
 * it, the value as a decimal string — never a float, these are summed into totals (NFR-58) — and its unit.
 */
export interface SharedFigure {
  readonly elementKey: string;
  /** An axis member, or `''` where the element is undimensioned — the disclosure store's own key. */
  readonly dimensionKey: string;
  /** Position within a repeating group; `0` where there is none. */
  readonly ordinal: number;
  readonly value: string;
  readonly unitCode: string | null;
}

/** A request whose named report is shared now: its relationship active, the request open and a report named. */
export interface SharedRequest {
  readonly requestId: string;
  readonly relationshipId: string;
  readonly clientOrganizationId: string;
  readonly reportId: string;
}

/** The client's report as the copy follows it, read bound to the client — or nothing, the report gone from its reach. */
export interface SharedReportSource {
  /** The filed mark's date, or `null` while the report is a draft. */
  readonly filedOn: LegalDate | null;
  /** The last validation run's roll-up (FR-41, task 41.3), or `null` for a report never validated. */
  readonly counts: Counts | null;
  readonly figures: readonly SharedFigure[];
}

/**
 * The progress row (`architecture.md` OQ-63, closed 17 Nov 2026): the report's state, its completion as FR-41 computes
 * it, and its filed date — what S-47's board reads in place of iterating its clients (task 250.1).
 */
export interface SharedReport {
  readonly state: SharedReportState;
  readonly completionStatus: CompletionStatus;
  /** A whole percent, or `null` for a report never validated. */
  readonly completionPercent: number | null;
  readonly filedOn: LegalDate | null;
}

/** What the monitor's copy holds for one request. */
export interface HeldCopy {
  readonly reportId: string;
  readonly report: SharedReport;
  readonly figures: readonly SharedFigure[];
}
