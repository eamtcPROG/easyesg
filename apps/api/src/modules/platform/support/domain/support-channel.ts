import { isEmail } from 'class-validator';
import { isLegalDate } from '@api/contracts/types/time';
import { SUPPORT_REPLY_WITHIN_MAX_HOURS, SUPPORT_TIMEZONE } from '../constants/support.constants';

/**
 * Where a support request is delivered, and what support promises (task 77; FR-212; `architecture.md` §12.5.6's
 * task-77 row (5) and, since task 228, the task-227 row (5)) — the platform's support mailbox, the hours a person
 * reads it, the days they do, Moldova's public holidays, and how many of those working hours a reply takes. **Facts,
 * not wording**, so they may be configuration: changed without a deploy, the way the legal controller's facts are.
 *
 * - **`workingDays`** are ISO weekdays, Monday `1` to Sunday `7`, ascending and without a repeat.
 * - **`opensAt`** and **`closesAt`** are one wall-clock pair, `HH:MM`, for every working day, in Chișinău.
 * - **`holidays`** are calendar dates, `YYYY-MM-DD`, in Chișinău (NFR-34): explicit days rather than rules, because
 *   Orthodox Easter moves and the government moves days off — an operator adds next year's.
 * - **`replyWithinHours`** is counted in working hours only, so a request sent on Friday evening is not late on Monday.
 */
export interface SupportChannel {
  readonly address: string;
  readonly workingDays: readonly number[];
  readonly opensAt: string;
  readonly closesAt: string;
  readonly holidays: readonly string[];
  readonly replyWithinHours: number;
}

const WALL_CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/u;

/** Minutes past midnight a `HH:MM` names, or `null` for anything else. */
export const wallClockMinutes = (value: string): number | null => {
  const match = WALL_CLOCK.exec(value);
  return match === null ? null : Number(match[1]) * 60 + Number(match[2]);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isIsoWeekday = (value: unknown): value is number => Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 7;

const ascendingOnce = (values: readonly number[]): boolean => values.every((value, i) => i === 0 || value > values[i - 1]);

const isHoliday = (value: unknown): value is string =>
  typeof value === 'string' && isLegalDate({ date: value, timezone: SUPPORT_TIMEZONE });

/**
 * Why a payload is no channel — the first fault, in the order the artefact lays its fields out — or `null`. Read by the
 * store before it writes, the seed loader included, so a malformed promise is refused where an operator can correct
 * it rather than found by a reader's S-34. The words are an operator's, never a reader's.
 */
export const supportChannelRefusal = (payload: unknown): string | null => {
  if (!isRecord(payload)) return 'a support channel is an object';
  const { address, workingDays, opensAt, closesAt, holidays, replyWithinHours } = payload;
  if (typeof address !== 'string' || !isEmail(address.trim())) return 'a support channel names one email address';
  if (!Array.isArray(workingDays) || workingDays.length === 0 || !workingDays.every(isIsoWeekday)) {
    return 'workingDays lists ISO weekdays, Monday 1 to Sunday 7, at least one';
  }
  if (!ascendingOnce(workingDays)) return 'workingDays lists each weekday once, in ascending order';
  const opens = typeof opensAt === 'string' ? wallClockMinutes(opensAt) : null;
  const closes = typeof closesAt === 'string' ? wallClockMinutes(closesAt) : null;
  if (opens === null || closes === null) return 'opensAt and closesAt are each a 24-hour HH:MM';
  if (opens >= closes) return 'opensAt comes before closesAt on the same day';
  if (!Array.isArray(holidays) || !holidays.every(isHoliday)) return 'holidays lists calendar days, YYYY-MM-DD';
  if (new Set(holidays).size !== holidays.length) return 'holidays lists each day once';
  if (
    typeof replyWithinHours !== 'number' ||
    !Number.isInteger(replyWithinHours) ||
    replyWithinHours < 1 ||
    replyWithinHours > SUPPORT_REPLY_WITHIN_MAX_HOURS
  ) {
    return `replyWithinHours is a whole number of working hours, 1 to ${SUPPORT_REPLY_WITHIN_MAX_HOURS}`;
  }
  return null;
};

/**
 * A payload read as the channel, its address trimmed, or `null` — **read whole or not at all**: a promise missing its
 * hours is no promise, and a reader shown half of one is told something false. The address is judged by
 * `class-validator`'s `isEmail`, the function the api's DTOs judge an address with.
 */
export const readSupportChannel = (payload: unknown): SupportChannel | null => {
  if (supportChannelRefusal(payload) !== null) return null;
  const channel = payload as SupportChannel;
  return {
    address: channel.address.trim(),
    workingDays: [...channel.workingDays],
    opensAt: channel.opensAt,
    closesAt: channel.closesAt,
    holidays: [...channel.holidays],
    replyWithinHours: channel.replyWithinHours,
  };
};
