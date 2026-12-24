import type { NotificationItem as Notice } from '@easyesg/contracts';
import { namedDayOf, todayIn, type NamedDay } from '@/lib/legal-date';

/** One day of S-26's list and the notices that arrived on it. */
export interface NoticeDay {
  /** The day itself, `YYYY-MM-DD` in the zone asked about. */
  readonly date: string;
  readonly kind: NamedDay;
  readonly notices: readonly Notice[];
}

/**
 * S-26's page of notices, a group per day it arrived on (task 289; `design_spec.md` S-26) — in the order the page
 * already has, newest or oldest first, so the days run the way the notices do.
 *
 * **The day is the configured zone's**, which is what every time on the screen is written in: a notice of 00:30 in
 * Chișinău belongs to that day and not to the one still running in UTC, or its heading and its own time would disagree.
 *
 * Pure, with the clock handed in, because *yesterday* is what a spec has to be able to move.
 */
export function noticesByDay(input: {
  readonly notices: readonly Notice[];
  readonly now: Date;
  readonly timeZone: string;
}): readonly NoticeDay[] {
  const today = todayIn(input.timeZone, input.now);
  const days: { date: string; kind: NamedDay; notices: Notice[] }[] = [];

  for (const notice of input.notices) {
    const date = todayIn(input.timeZone, new Date(notice.receivedAt));
    const last = days.at(-1);
    if (last?.date === date) {
      last.notices.push(notice);
      continue;
    }
    days.push({ date, kind: namedDayOf({ day: date, today }), notices: [notice] });
  }
  return days;
}
