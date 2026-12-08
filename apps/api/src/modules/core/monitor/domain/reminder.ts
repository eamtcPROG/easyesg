import { MONITOR_REMINDER_WINDOW_MS } from '../constants/monitor.constants';
import { PROGRESS_STATE, type ProgressState } from '../models/portfolio.model';

/** Why a request cannot be reminded now, or `null` where it can. */
export const REMINDER_REFUSAL = {
  /** S-47 does not show it overdue — its due date is ahead, or the report is filed. */
  NOT_OVERDUE: 'not_overdue',
  /** It was reminded less than a day ago. */
  RECENT: 'recent',
} as const;

export type ReminderRefusal = (typeof REMINDER_REFUSAL)[keyof typeof REMINDER_REFUSAL];

/**
 * Whether a request may be reminded now (task 251.2; FR-228 behaviour 5; `architecture.md` §12.5.6's task-251 row (4)):
 * **overdue on S-47** — a due date past in Chișinău with no filing — **and not reminded in the last 24 hours**. One
 * answer for the board, which offers the reminder only where this admits it, and the act, which refuses where it does not.
 */
export const reminderRefusal = (input: {
  readonly state: ProgressState;
  readonly remindedAt: Date | null;
  readonly now: Date;
}): ReminderRefusal | null => {
  if (input.state !== PROGRESS_STATE.OVERDUE) return REMINDER_REFUSAL.NOT_OVERDUE;
  if (input.remindedAt !== null && input.now.getTime() - input.remindedAt.getTime() < MONITOR_REMINDER_WINDOW_MS) {
    return REMINDER_REFUSAL.RECENT;
  }
  return null;
};
