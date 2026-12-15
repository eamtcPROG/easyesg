import type { HeldCopy, SharedFigure, SharedReport, SharedRequest } from '../models/shared-copy.model';

/**
 * The monitor's half of the shared-figures copy (task 249; FR-229; D-18), on the worker **bound to the monitor**: its
 * own requests and its own copy, read and written through the policies every core table has. Nothing here names a
 * client's row — what a client's report holds is `SharedCopySource`'s, read in the client's own unit.
 */
export interface SharedCopyStore {
  /**
   * Holds the relationship's copy until the bound transaction ends, so two jobs for one relationship bring it in step one
   * after the other — the later reading the source after the earlier has written (the task-249 row (2)).
   */
  hold(input: { readonly relationshipId: string }): Promise<void>;
  /** The relationship's requests shared now: the relationship active, the request open and a report named. */
  shared(input: { readonly relationshipId: string }): Promise<readonly SharedRequest[]>;
  /** Every request of the bound monitor shared now, over all its relationships — the night's check. */
  everyShared(): Promise<readonly SharedRequest[]>;
  /** Every request the bound monitor's copy holds a report for — the night's check. */
  everyHeld(): Promise<readonly { readonly requestId: string; readonly relationshipId: string }[]>;
  /** What the copy holds for one request, or nothing. */
  held(input: { readonly requestId: string }): Promise<HeldCopy | null>;
  /** Removes the relationship's copy of every request but those kept, its figures with it; answers how many went. */
  removeExcept(input: { readonly relationshipId: string; readonly keep: readonly string[] }): Promise<number>;
  /** Writes one request's copy whole: its progress row, and exactly these figures. */
  write(input: {
    readonly request: SharedRequest;
    readonly report: SharedReport;
    readonly figures: readonly SharedFigure[];
  }): Promise<void>;
}

export const SHARED_COPY_STORE = Symbol('SHARED_COPY_STORE');
