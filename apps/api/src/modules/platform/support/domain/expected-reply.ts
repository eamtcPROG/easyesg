import { instantOfWallClock } from '@easyesg/i18n';
import { calendarDateIn } from '@api/contracts/types/time';
import { SUPPORT_TIMEZONE } from '../constants/support.constants';
import { wallClockMinutes, type SupportChannel } from './support-channel';

/**
 * When a request sent at `now` can expect its reply (task 228; FR-212; `architecture.md` §12.5.6's task-227 row (5)):
 * the channel's working hours counted forward from `now`, skipping the hours support is closed, the days it does not
 * work and the holidays it lists, **in Chișinău's wall clock**, then **rounded up to the hour** (the owner's answer,
 * 1 Dec 2026), since *by 16:00* is the promise a person reads and *by 15:04* claims a precision nobody keeps.
 *
 * Counted on the wall clock rather than in elapsed milliseconds, because a working hour is one on the clock: a clock
 * change falls at night in Chișinău, outside any office hours, so the two only differ where a channel's hours would
 * span 03:00 — and then the wall clock is what support works by.
 */
export const expectedReply = (input: { readonly channel: SupportChannel; readonly now: Date }): Date => {
  const { channel } = input;
  const opens = wallClockMinutes(channel.opensAt) ?? 0;
  const closes = wallClockMinutes(channel.closesAt) ?? 0;
  const holidays = new Set(channel.holidays);
  const working = new Set(channel.workingDays);

  let day = calendarDateIn({ instant: input.now, timezone: SUPPORT_TIMEZONE });
  let from = minutesIntoDay(input.now);
  let remaining = channel.replyWithinHours * 60;
  for (;;) {
    if (working.has(isoWeekday(day)) && !holidays.has(day)) {
      const start = Math.max(from, opens);
      const open = Math.max(0, closes - start);
      if (remaining <= open) {
        return wallClockInstant({ day, minutes: Math.ceil((start + remaining) / 60) * 60 });
      }
      remaining -= open;
    }
    day = nextDay(day);
    from = 0;
  }
};

/** Minutes past midnight `instant` is in Chișinău, seconds counting toward the next minute. */
const minutesIntoDay = (instant: Date): number => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: SUPPORT_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes): number => Number(parts.find((p) => p.type === type)?.value);
  return part('hour') * 60 + part('minute') + (part('second') > 0 || instant.getUTCMilliseconds() > 0 ? 1 : 0);
};

/** The ISO weekday of a calendar day, Monday `1` to Sunday `7`. */
export const isoWeekday = (day: string): number => new Date(`${day}T00:00:00Z`).getUTCDay() || 7;

/** The calendar day after `day`. */
export const nextDay = (day: string): string => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
};

/**
 * The instant a Chișinău wall-clock time names — `@easyesg/i18n`'s one copy, which A-24 counts its maintenance window by
 * too (task 233). `minutes` may be 1,440, the next midnight.
 */
const wallClockInstant = (input: { readonly day: string; readonly minutes: number }): Date =>
  instantOfWallClock({ ...input, timeZone: SUPPORT_TIMEZONE });
