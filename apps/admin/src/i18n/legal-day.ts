import type { LegalDate } from '@easyesg/contracts';
import { instantOfWallClock, wallClockOf } from '@easyesg/i18n';
import { CONSOLE_TIME_ZONE } from './index';

/** Noon, which no clock change moves to another day. */
const NOON_MINUTES = 12 * 60;

/**
 * A calendar day as an instant the console's formatter prints that same day for (task 196; NFR-34): noon of it where the
 * console renders. A day parsed as a UTC midnight would print as the day before in any zone behind it.
 *
 * **Beside the console's formats, whose zone it is counted in**: any screen may print a day, and two domains do — the
 * data-subject request and, since task 295, the periods a factor revision applies to.
 */
export const instantOfLegalDay = ({ date }: Pick<LegalDate, 'date'>): number =>
  instantOfWallClock({ day: date, minutes: NOON_MINUTES, timeZone: CONSOLE_TIME_ZONE }).getTime();

/** Today where the platform keeps its days, as a date field holds one — the last day a request can have been carried out. */
export const legalToday = (now: Date): string => wallClockOf({ instant: now, timeZone: CONSOLE_TIME_ZONE }).day;
