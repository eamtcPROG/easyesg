import { calendarDaysBefore } from '@api/contracts/types/time';

/**
 * A-23's window (task 232; §12.5.6's task-232 row (4)): today and the days before it, `days` in all — *Asked most this
 * month*'s thirty (the task-230 row (3)). `today` is the caller's, in Chișinău, so the window is a pure function of its
 * inputs.
 */
export const helpSearchWindow = (input: { readonly today: string; readonly days: number }): { readonly from: string; readonly to: string } => ({
  from: calendarDaysBefore({ date: input.today, days: input.days - 1 }),
  to: input.today,
});
