import { isBeforeToday } from '@api/modules/core/advisor/domain/relationship-expiry';
import { COMPLETION_STATUS } from '@api/modules/core/validation/models/roll-up.model';
import {
  PROGRESS_STATE,
  PROGRESS_STATES,
  type ProgressBoard,
  type ProgressEntry,
  type ProgressState,
} from '../models/portfolio.model';
import type { ReportRequest } from '../models/report-request.model';
import { reminderRefusal } from './reminder';
import { SHARED_REPORT_STATE, type SharedReport } from '../models/shared-copy.model';

/**
 * One request's place on S-47's board (FR-223 behaviour 1, 4; OQ-12; `architecture.md` §12.5.6's task-250 row (2)).
 *
 * **Overdue first**: a due date past in Chișinău and no filing is overdue whether or not the client has answered
 * (OQ-12). Then *awaiting answer* where no report is named, *filed* where the progress row says so, *in progress* where
 * its completion is under way — complete but not filed included, the report not being in — and *not started* otherwise,
 * which covers a naming whose progress row the worker has not written yet (NFR-111's seconds). The percentage is the
 * progress row's wherever one is held, marked with the state of the report it comes from. Since task 251.2, when the
 * client was last reminded and whether it may be reminded now (`reminderRefusal`).
 */
export const progressOf = (input: {
  readonly request: ReportRequest;
  readonly shared: SharedReport | null;
  readonly now: Date;
  /** When the request was last reminded; none where omitted. */
  readonly remindedAt?: Date | null;
}): ProgressEntry => {
  const { request, now } = input;
  const remindedAt = input.remindedAt ?? null;
  // A copy outliving its naming for the seconds the worker takes to remove it says nothing about this request.
  const shared = request.named === null ? null : input.shared;
  const filed = shared?.state === SHARED_REPORT_STATE.FILED;
  const state = stateOf({ request, shared, filed, now });
  return {
    request,
    state,
    completionPercent: shared?.completionPercent ?? null,
    figuresFrom: shared === null || shared.completionPercent === null ? null : shared.state,
    filedOn: shared?.filedOn ?? null,
    remindedAt,
    remindable: reminderRefusal({ state, remindedAt, now }) === null,
  };
};

const stateOf = (input: {
  readonly request: ReportRequest;
  readonly shared: SharedReport | null;
  readonly filed: boolean;
  readonly now: Date;
}): ProgressState => {
  if (input.filed) return PROGRESS_STATE.FILED;
  if (isBeforeToday({ expiresOn: input.request.dueDate, now: input.now })) return PROGRESS_STATE.OVERDUE;
  if (input.request.named === null) return PROGRESS_STATE.AWAITING_ANSWER;
  if (input.shared === null || input.shared.completionStatus === COMPLETION_STATUS.NOT_STARTED) {
    return PROGRESS_STATE.NOT_STARTED;
  }
  return PROGRESS_STATE.IN_PROGRESS;
};

/** The board: each entry in the order given, and how many are in each state — every state counted, zero included. */
export const progressBoard = (entries: readonly ProgressEntry[]): ProgressBoard => {
  const counts = Object.fromEntries(PROGRESS_STATES.map((state) => [state, 0])) as Record<ProgressState, number>;
  for (const entry of entries) counts[entry.state] += 1;
  return { entries, counts };
};
