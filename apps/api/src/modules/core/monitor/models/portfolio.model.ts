import type { DisclosureKind } from '@easyesg/vsme';
import type { LegalDate } from '@api/contracts/types/time';
import type { ReportRequest } from './report-request.model';
import type { SharedReportState } from './shared-copy.model';

/**
 * The monitoring workspace (task 250; FR-223, FR-224, FR-227; `architecture.md` §12.5.6's task-250 row): what S-47's
 * board and S-48's table read, every row of it from the monitor's own tenant (D-18).
 */

/**
 * A request's place on the board (FR-223 behaviour 1; OQ-12; the task-250 row (2)) — exactly one of five.
 */
export const PROGRESS_STATE = {
  AWAITING_ANSWER: 'awaiting_answer',
  NOT_STARTED: 'not_started',
  IN_PROGRESS: 'in_progress',
  FILED: 'filed',
  OVERDUE: 'overdue',
} as const;

export type ProgressState = (typeof PROGRESS_STATE)[keyof typeof PROGRESS_STATE];

export const PROGRESS_STATES: readonly ProgressState[] = Object.values(PROGRESS_STATE);

/** One row of the board: the request, its state, and the completion with the state of the report it is read from. */
export interface ProgressEntry {
  readonly request: ReportRequest;
  readonly state: ProgressState;
  /** The whole percent the shared progress row holds, or `null` where it holds none. */
  readonly completionPercent: number | null;
  /** Whether that percent comes from a draft or a filed report; `null` beside no percent's source. */
  readonly figuresFrom: SharedReportState | null;
  readonly filedOn: LegalDate | null;
  /** When the monitor last reminded the client about this request, or `null` (task 251.2). */
  readonly remindedAt: Date | null;
  /** Whether a reminder may be sent now — overdue, and not reminded in the last day (`reminderRefusal`). */
  readonly remindable: boolean;
}

export interface ProgressBoard {
  readonly entries: readonly ProgressEntry[];
  /** How many of the entries are in each state — the portfolio's counts (FR-223 behaviour 3). */
  readonly counts: Readonly<Record<ProgressState, number>>;
}

/** A column of the combined figures: an element at one member, `''` its default (the task-250 row (4)). */
export interface FigureColumn {
  readonly element: string;
  readonly member: string;
}

/** A column as offered and shown: its words and whether its figures add up across clients (row (7)). */
export interface OfferedColumn extends FigureColumn {
  readonly label: string;
  /** The member's words, `null` for the default member. */
  readonly memberLabel: string | null;
  readonly additive: boolean;
  /** The element's kind: a share is stored as a fraction and shown as a percentage (FR-29 behaviour 4). */
  readonly kind: DisclosureKind;
  /** The units the element admits — one, several or none — which say what a figure stored with no unit is in (row (6)). */
  readonly unitCodes: readonly string[];
}

/** An amount in a unit, a decimal string — never a float, these are summed (NFR-58). */
export interface Amount {
  readonly value: string;
  readonly unit: string | null;
}

/**
 * One figure on a row: the client's sum at the column, in the column's unit where the conversion is exact (row (6)), with
 * what the client reported where it was converted.
 */
export interface RowFigure extends Amount {
  /** How many decimals a surface rounds it to (`presentedPlaces`), or `null` for every digit; a share's, of the percent. */
  readonly places: number | null;
  readonly reported: Amount | null;
}

/** One row of the table: a named request of the year, its client and the state its figures share. */
export interface FigureRow {
  readonly requestId: string;
  readonly relationshipId: string;
  readonly clientOrganizationId: string;
  readonly clientName: string;
  readonly fiscalYear: number;
  readonly figuresFrom: SharedReportState;
  /** Per column, by its position in `columns`: the figure, or `null` where the report holds none. */
  readonly figures: readonly (RowFigure | null)[];
}

/** A column's total in one unit, with what it covers (FR-224 behaviour 3; row (8)). */
export interface FigureTotal {
  readonly unit: string | null;
  /** The sum, or `null` for a column whose figures do not add up (row (7)). */
  readonly value: string | null;
  /** The places both sums are rounded to **once added up**, or `null` for every digit. */
  readonly places: number | null;
  /** How many rows hold the figure in this unit. */
  readonly rows: number;
  /** How many of those rows are drafts. */
  readonly draftRows: number;
  /** How much of the sum comes from drafts; `null` beside no sum. */
  readonly fromDrafts: string | null;
}

export interface CombinedFigures {
  /** The years a shared report of the reader's has, newest first. */
  readonly years: readonly number[];
  /** The year shown, or `null` where nothing is shared. */
  readonly year: number | null;
  readonly columns: readonly OfferedColumn[];
  /** Every column the reader may add, the shown ones among them. */
  readonly offered: readonly OfferedColumn[];
  readonly rows: readonly FigureRow[];
  /** Per column, by position: one total per unit, in the column's unit first. */
  readonly totals: readonly (readonly FigureTotal[])[];
}
