import type { useFormatter } from 'next-intl';
import type { formats } from '@/i18n/formats';

/**
 * Two dates as one range — *1 ian. – 31 dec. 2025* — in one of the catalogue's date formats.
 *
 * **Every range in the app is written here, because the server and the browser do not write it alike** (task 288). Both
 * ask ICU, and its data sets a range's dash between thin spaces; Chromium ships that data with ordinary ones. A list
 * drawn on the server and hydrated in the browser then held two different texts, which React reports as a failed
 * hydration and repairs by drawing the page again. So the thin space becomes an ordinary one, on both sides.
 *
 * Which day an instant falls on is the format's affair, never this function's: a legal date takes `calendar` or
 * `calendarShort`, which name UTC (`legal-date.ts`, NFR-34).
 */
export function dateRange({
  format,
  from,
  to,
  as,
}: {
  readonly format: Pick<ReturnType<typeof useFormatter>, 'dateTimeRange'>;
  readonly from: Date;
  readonly to: Date;
  /** The format's name in `i18n/formats.ts` (NFR-26). */
  readonly as: keyof typeof formats.dateTime;
}): string {
  return format.dateTimeRange(from, to, as).replace(/\u2009/gu, ' ');
}
