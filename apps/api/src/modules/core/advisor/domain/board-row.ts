import { daysRemaining } from '@api/modules/core/validation/domain/notice-days';
import { COMPLETION_STATUS, completionPercent, completionStatus } from '@api/modules/core/validation/models/roll-up.model';
import type { BoardRow, ClientPeriod } from '../models/board.model';

/**
 * A board row from a period as the client's scoped query read it (task 118.3; FR-200; §12.5.6's task-118 row, *the
 * board's rows*). **Nothing is recomputed**: the counts are the report's stored roll-up (task 41.3), the status is its
 * own derivation (182/18), and the days are FR-165's one count (182/133) — this only lays them out.
 *
 * **Completion is `completionPercent`** (OQ-26 (8)), the roll-up's own reading. With no roll-up — no report yet, or one never validated — there is no
 * percentage and the state reads *not started*.
 */
export function boardRow(input: { readonly period: ClientPeriod; readonly now: Date }): BoardRow {
  const { counts, ...period } = input.period;
  return {
    ...period,
    daysRemaining: period.dueDate === null ? null : daysRemaining({ asOf: input.now, dueDate: period.dueDate }),
    completionPercent: counts === null ? null : completionPercent(counts),
    validation: counts === null ? COMPLETION_STATUS.NOT_STARTED : completionStatus(counts),
  };
}
