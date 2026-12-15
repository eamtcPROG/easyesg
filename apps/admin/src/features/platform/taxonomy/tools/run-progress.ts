import { REPORT_MIGRATION_STATUS, type MigrationRunSummary, type MigrationTallyEntry, type ReportMigrationStatus } from '@easyesg/contracts';

/**
 * A run's progress as A-04 reads it (tasks 67.23, 67.7, 264) — pure, so the poll's stop, the counts drawn and the
 * retry's offer are each one function with a spec.
 */

/**
 * How long the page follows a run after its operator presses retry or revert (task 264; §12.5.6's task-67.23 row): one
 * minute, twenty reads at the page's poll. The run read cannot say when the worker has carried an act out, and a retry
 * that fails again or a revert held by a locked report leaves the run as it was, so only a bound ends the poll there.
 */
export const ACT_FOLLOWED_MS = 60_000;

/** Whether the worker is still moving the run — what keeps its read polling. A reverted run is moving no further. */
export const runIsMoving = (run: Pick<MigrationRunSummary, 'pending' | 'revertedAt'>): boolean =>
  run.revertedAt === null && run.pending > 0;

/** One status's count from a tally, zero where the api answered none. */
export const reportsIn = (tally: readonly MigrationTallyEntry[], status: ReportMigrationStatus): number =>
  tally.find((entry) => entry.status === status)?.reports ?? 0;

/**
 * Whether the run shows the worker's last act carried out whole: a standing run with nothing failed, which is what a
 * retry leaves, and a reverted run with nothing left migrated or awaiting review, which is what a revert leaves.
 */
export const runShowsActDone = (run: Pick<MigrationRunSummary, 'tally' | 'revertedAt'>): boolean =>
  run.revertedAt === null
    ? reportsIn(run.tally, REPORT_MIGRATION_STATUS.FAILED) === 0
    : reportsIn(run.tally, REPORT_MIGRATION_STATUS.MIGRATED) + reportsIn(run.tally, REPORT_MIGRATION_STATUS.AWAITING_REVIEW) === 0;

/**
 * Whether the run's read polls (task 264): while the worker moves it, and for `ACT_FOLLOWED_MS` after any press of retry
 * or revert on it, `presses` being each press's instant, until the run shows the act done. A press the api refused
 * leaves a run that already shows it done, or one the minute bounds.
 */
export const runIsFollowed = (input: {
  readonly run: Pick<MigrationRunSummary, 'pending' | 'tally' | 'revertedAt'>;
  readonly presses: readonly number[];
  readonly now: number;
}): boolean =>
  runIsMoving(input.run) ||
  (input.presses.some((pressedAt) => input.now - pressedAt < ACT_FOLLOWED_MS) && !runShowsActDone(input.run));

/** A retry moves only failed reports, so it is offered while some failed and the run stands — the api's own rule. */
export const retryOffered = (run: Pick<MigrationRunSummary, 'tally' | 'revertedAt'>): boolean =>
  run.revertedAt === null && reportsIn(run.tally, REPORT_MIGRATION_STATUS.FAILED) > 0;

/** A revert is offered once per run, while it stands. */
export const revertOffered = (run: Pick<MigrationRunSummary, 'revertedAt'>): boolean => run.revertedAt === null;

/** The statuses a run's table shows, in the vocabulary's order, leaving out the ones no report holds. */
export const shownStatuses = (tally: readonly MigrationTallyEntry[]): readonly ReportMigrationStatus[] =>
  Object.values(REPORT_MIGRATION_STATUS).filter((status) => reportsIn(tally, status) > 0);
