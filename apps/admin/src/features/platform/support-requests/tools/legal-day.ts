import type { LegalDate } from '@easyesg/contracts';
import { instantOfWallClock, wallClockOf } from '@easyesg/i18n';
import { CONSOLE_TIME_ZONE } from '~/i18n';

/** Noon, which no clock change moves to another day. */
const NOON_MINUTES = 12 * 60;

/**
 * A calendar day as an instant the console's formatter prints that same day for (task 196; NFR-34): noon of it where the
 * console renders. A day parsed as a UTC midnight would print as the day before in any zone behind it.
 */
export const instantOfLegalDay = ({ date }: LegalDate): number =>
  instantOfWallClock({ day: date, minutes: NOON_MINUTES, timeZone: CONSOLE_TIME_ZONE }).getTime();

/** Today where the platform keeps its days, as a date field holds one — the last day a request can have been carried out. */
export const legalToday = (now: Date): string => wallClockOf({ instant: now, timeZone: CONSOLE_TIME_ZONE }).day;
