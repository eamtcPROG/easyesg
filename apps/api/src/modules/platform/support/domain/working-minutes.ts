import { calendarDateIn } from '@api/contracts/types/time';
import { SUPPORT_TIMEZONE } from '../constants/support.constants';
import { isoWeekday, nextDay } from './expected-reply';
import { wallClockMinutes, type SupportChannel } from './support-channel';

/**
 * How many of support's working minutes lie between two instants (task 239; `architecture.md` §12.5.6's task-239 row
 * (3)): the channel's office hours on its working days that are not its holidays, **on Chișinău's wall clock** — the
 * calendar `expectedReply` counts forward on, here counted between two points, so the median a reader is shown and the
 * promise beside it are measured alike. Exact, in fractional minutes; the median rounds. `0` where `to` is not after
 * `from`.
 */
export const workingMinutesBetween = (input: {
  readonly channel: SupportChannel;
  readonly from: Date;
  readonly to: Date;
}): number => {
  if (input.to.getTime() <= input.from.getTime()) return 0;
  const { channel } = input;
  const opens = wallClockMinutes(channel.opensAt) ?? 0;
  const closes = wallClockMinutes(channel.closesAt) ?? 0;
  const holidays = new Set(channel.holidays);
  const working = new Set(channel.workingDays);

  const lastDay = calendarDateIn({ instant: input.to, timezone: SUPPORT_TIMEZONE });
  const lastMinute = exactMinutesIntoDay(input.to);
  let day = calendarDateIn({ instant: input.from, timezone: SUPPORT_TIMEZONE });
  let from = exactMinutesIntoDay(input.from);
  let total = 0;
  for (;;) {
    const until = day === lastDay ? lastMinute : DAY_MINUTES;
    if (working.has(isoWeekday(day)) && !holidays.has(day)) {
      total += Math.max(0, Math.min(until, closes) - Math.max(from, opens));
    }
    if (day === lastDay) return total;
    day = nextDay(day);
    from = 0;
  }
};

const DAY_MINUTES = 24 * 60;

/** Minutes past midnight `instant` is in Chișinău, its seconds and milliseconds as a fraction. */
const exactMinutesIntoDay = (instant: Date): number => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: SUPPORT_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes): number => Number(parts.find((p) => p.type === type)?.value);
  return part('hour') * 60 + part('minute') + (part('second') + instant.getUTCMilliseconds() / 1000) / 60;
};
