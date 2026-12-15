import type { FigureColumn } from '../models/portfolio.model';
import type { SharedFigure, SharedReport } from '../models/shared-copy.model';

/**
 * The monitor's own copy as the workspace reads it (task 250; FR-223, FR-224; D-18), on the request's transaction bound
 * to the monitor: `core.monitor_shared_report` and `core.monitor_shared_figure` under the four policies every core table
 * has, as `esg_app`. **Nothing here names a client's table**, and nothing selects across organizations (FR-223 AC-4,
 * FR-224 AC-4); which requests the reader may see is the use case's, from the requests' own read.
 */
export interface PortfolioReads {
  /** Each request's progress row the copy holds, by request. */
  progress(): Promise<ReadonlyMap<string, SharedReport>>;

  /** When each request was last reminded, by request — the monitor's own record (task 251.2). */
  reminders(): Promise<ReadonlyMap<string, Date>>;

  /** The figures the copy holds for these requests. */
  figures(input: { readonly requestIds: readonly string[] }): Promise<readonly { readonly requestId: string; readonly figure: SharedFigure }[]>;

  /** Every element and named member the copy holds a figure at — the members S-48 offers (the task-250 row (4)). */
  heldMembers(): Promise<readonly FigureColumn[]>;
}

export const PORTFOLIO_READS = Symbol('PORTFOLIO_READS');
