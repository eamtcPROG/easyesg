import { SUPPORT_TIME_ZONE } from '@/i18n/formats';
import { todayIn } from '@/lib/legal-date';

/**
 * The parts of what support promises that wording needs (task 228; FR-212; `architecture.md` §12.5.6's task-227 row
 * (5)) — the working days as runs, the reply-within in the unit a person reads it in, and which day the expected reply
 * falls on. **Pure, and read by S-32 and S-34**, so in the help's `shared/` on the admission test; the api computes the
 * expected reply itself, so nothing here counts working hours.
 */

/** A run of consecutive ISO weekdays, Monday `1` to Sunday `7` — *Mon–Fri* is one run, *Mon, Wed* two. */
export interface WeekdayRun {
  readonly from: number;
  readonly to: number;
}

/** The working days as runs, in the order given — the api serves them ascending, each once. */
export const weekdayRunsOf = (days: readonly number[]): readonly WeekdayRun[] =>
  days.reduce<WeekdayRun[]>((runs, day) => {
    const last = runs.at(-1);
    if (last !== undefined && day === last.to + 1) return [...runs.slice(0, -1), { from: last.from, to: day }];
    return [...runs, { from: day, to: day }];
  }, []);

/** The unit a reply-within is worded in. */
export const REPLY_UNIT = { DAY: 'day', HOUR: 'hour' } as const;

export type ReplyUnit = (typeof REPLY_UNIT)[keyof typeof REPLY_UNIT];

const minutesOf = (wallClock: string): number => {
  const [hours, minutes] = wallClock.split(':').map(Number);
  return hours * 60 + minutes;
};

/**
 * The reply-within as a person reads it: **in working days where it is a whole number of the channel's days**, as the
 * artboard's *within one working day* is, and in working hours otherwise (the owner's answer, 1 Dec 2026).
 */
export const replyWithinOf = (input: {
  readonly replyWithinHours: number;
  readonly opensAt: string;
  readonly closesAt: string;
}): { readonly unit: ReplyUnit; readonly count: number } => {
  const day = minutesOf(input.closesAt) - minutesOf(input.opensAt);
  const within = input.replyWithinHours * 60;
  return day > 0 && within % day === 0
    ? { unit: REPLY_UNIT.DAY, count: within / day }
    : { unit: REPLY_UNIT.HOUR, count: input.replyWithinHours };
};

/**
 * Which day the expected reply falls on, as the sentence names it: today, tomorrow, a weekday within the week, or a
 * date past it — each counted in Chișinău's calendar, which is the one support's hours are kept in.
 */
export const REPLY_DAY = { TODAY: 'today', TOMORROW: 'tomorrow', WEEK: 'week', LATER: 'later' } as const;

export type ReplyDay = (typeof REPLY_DAY)[keyof typeof REPLY_DAY];

/**
 * The day an instant falls on in Chișinău, as a count of days — `todayIn`'s calendar day, read as a number to subtract.
 * Exported for S-34's earlier requests (task 239), which name a change's day by the same calendar.
 */
export const dayNumberIn = (instant: Date): number => Date.parse(`${todayIn(SUPPORT_TIME_ZONE, instant)}T00:00:00Z`) / 86_400_000;

export const replyDayOf = (input: { readonly by: Date; readonly now: Date }): ReplyDay => {
  const days = dayNumberIn(input.by) - dayNumberIn(input.now);
  if (days <= 0) return REPLY_DAY.TODAY;
  if (days === 1) return REPLY_DAY.TOMORROW;
  return days < 7 ? REPLY_DAY.WEEK : REPLY_DAY.LATER;
};

/**
 * The ISO weekday as the key a catalogue selects on — for a language whose weekday changes form in the sentence, as
 * Russian's *в среду* does, which `Intl`'s name for the day cannot give.
 */
export const ISO_WEEKDAY_KEY = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

export type IsoWeekdayKey = (typeof ISO_WEEKDAY_KEY)[number];

export const weekdayKeyOf = (instant: Date): IsoWeekdayKey => {
  const weekday = new Date(dayNumberIn(instant) * 86_400_000).getUTCDay();
  return ISO_WEEKDAY_KEY[(weekday + 6) % 7];
};
