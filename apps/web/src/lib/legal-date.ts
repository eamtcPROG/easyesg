import type { LegalDate } from '@easyesg/contracts';

/**
 * The one place a calendar date becomes a **legal** one (NFR-34, task 32.1.2).
 *
 * Every date this product files against is `{ date, timezone }`, and `LegalDateDto`'s own comment
 * says why the pairing is an object: *"so the zone cannot be forgotten"* — two sibling fields are
 * two strings a caller can half-supply. This module is that guarantee on the screen side, where the
 * control emits only the date half by design (`DateField`'s header explains why `packages/ui` may
 * not read an ambient fact).
 *
 * **The zone is the reporter's browser** (`architecture.md` §12.5.6's task-32.1 row, project owner,
 * 31 Aug 2026). Two things about that decision belong here, where somebody will meet them:
 *
 * - **It is not the recommendation that was on record**, which was to derive the zone from the
 *   organization's country. NFR-34's own test is *would a different timezone change the answer to a
 *   legal question*, and a fiscal year is determined by the jurisdiction the undertaking files in
 *   rather than by where its bookkeeper is sitting.
 * - **So the accepted cost is real and worth stating at the call site**: a reporter working from
 *   another country records a period boundary in *their* zone, not the filing's — the exact failure
 *   NFR-34 exists to prevent, admitted at the one boundary NFR-34 does not reach. Reversing it is
 *   this function plus a backfill of whatever periods exist by then, which is cheap now and dearer
 *   every filing season.
 */

/**
 * The zone the platform will record against dates this reporter enters.
 *
 * `Intl` is available in every browser and on the Node server tier, and it answers an IANA name —
 * the same vocabulary the API's `*_tz` columns store. It can throw in a locked-down runtime, so the
 * fallback is explicit rather than an optional chain: **UTC is a real answer**, and a period stored
 * against UTC is wrong in a way somebody can find, where an empty string is refused by a `CHECK`
 * and reads to the reporter as a form that will not submit.
 */
export function reporterTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/**
 * Pair an ISO `YYYY-MM-DD` with the reporter's zone.
 *
 * Takes the date only, because that is what a `DateField` emits — and returns `null` for an empty
 * one, so an optional date (FR-21's due date) stays optional without every caller writing the same
 * ternary. An absent due date is a real state: it is what deadline notices count down to, and a
 * period may legitimately have none.
 */
export function legalDate(date: string | null | undefined): LegalDate | null {
  if (!date) return null;
  return { date, timezone: reporterTimezone() };
}

/**
 * The date half, for populating a `DateField` from a stored period.
 *
 * The inverse of `legalDate`, and deliberately **lossy**: the control shows a calendar day and the
 * zone travels beside it, so a form that read the zone back into a field would offer the reporter a
 * value they cannot edit. On save the zone is resolved fresh — which is the same rule as on create,
 * and means an edit made from a different country moves the zone with it. That follows from the
 * decision above rather than softening it.
 */
export function dateValue(legal: LegalDate | null | undefined): string {
  return legal?.date ?? '';
}

/**
 * The calendar day it is **in a given zone**, as ISO `YYYY-MM-DD` (task 32.4).
 *
 * **Here rather than beside its one caller**, per the root file's rule that an operation over a
 * type belongs with the type: this module is where a calendar date and its zone meet, and a
 * `formatToParts` call written inside a screen is the copy that later disagrees with this one.
 *
 * It exists so *"has the deadline passed"* can be asked the way NFR-34 requires it be asked.
 * A due date is a legal date, so the question is answered in **the period's own zone** and not the
 * reader's — a bookkeeper in another country must not see a different answer from the one the
 * filing is judged by. The comparison is then two ISO strings, which order lexicographically, and
 * that is the whole reason these dates are never turned into a `Date`.
 *
 * **`formatToParts`, not a locale that happens to format ISO.** `en-CA` produces `2026-09-07`
 * today and is a locale's presentation choice, which NFR-26 puts outside this file's control;
 * assembling the parts asks the formatter only for the numbers.
 *
 * `now` is a parameter so a caller's clock is visible and testable — the two arguments differ in
 * type, so the swap the root file's rule guards against cannot compile.
 */
export function todayIn(timezone: string, now: Date): string {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

/** How a day is named to its reader: today, yesterday, or by its date. */
export const NAMED_DAY = { TODAY: 'today', YESTERDAY: 'yesterday', EARLIER: 'earlier' } as const;

export type NamedDay = (typeof NAMED_DAY)[keyof typeof NAMED_DAY];

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Which name a day goes by, both days `YYYY-MM-DD` in the zone that settles them. Counted in UTC, where every day is 24
 * hours, so a clock change moves nothing; a day still to come is *today* to a reader whose clock is behind the server's.
 */
export function namedDayOf(input: { readonly day: string; readonly today: string }): NamedDay {
  const days = (calendarDayOf(input.today).getTime() - calendarDayOf(input.day).getTime()) / DAY_MS;
  if (days <= 0) return NAMED_DAY.TODAY;
  return days === 1 ? NAMED_DAY.YESTERDAY : NAMED_DAY.EARLIER;
}

/**
 * The calendar day as an instant **for display only** — midnight UTC of that date (task 179.1).
 *
 * A legal date is a day and its zone, and turning it into an instant is how *31 December* lands in the wrong year; so
 * this is never compared, stored or sent. It exists for one thing: `i18n/formats.ts`'s `calendar` format, which formats
 * **in UTC**, so the day that comes back out is the day that went in, whatever the reader's zone or the configured one.
 * The pair is the conversion; either half alone is the bug.
 */
export function calendarDay(legal: LegalDate): Date {
  return calendarDayOf(legal.date);
}

/**
 * `calendarDay` for an ISO day held without its zone — S-05's rows keep the due date as the day alone, since every
 * question they answer about it was already settled in its zone (task 255). The same conversion, for display only.
 */
export function calendarDayOf(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}
