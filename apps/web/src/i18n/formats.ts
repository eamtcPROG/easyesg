import type { Formats } from 'next-intl';

/**
 * The zone support's promise is kept in (task 228; `architecture.md` §12.5.6's task-227 row (5)) — its hours and the
 * reply a request can expect are Chișinău's whatever the reader's, so the formats below name it rather than inherit the
 * configured zone, which may one day follow the organization (`request.ts`).
 */
export const SUPPORT_TIME_ZONE = 'Europe/Chisinau';

/**
 * The named format set — **this file is how NFR-26 is satisfied.**
 *
 * NFR-26: "format all dates, numbers, units and currency values from the active locale, using
 * no hardcoded format pattern", verified by "a static analysis rule in CI". Declaring every
 * format here and referencing it *by name* from components means there is nowhere else to put
 * a pattern; the lint rule enforces what this file makes natural.
 *
 *     const format = useFormatter();
 *     format.number(consumption, 'decimal');   // ✅ named
 *     value.toFixed(2);                        // ❌ lint error
 *
 * The Moldovan conventions the design set specifies — space thousands separator, comma decimal
 * (`1 240,50`) — are the OUTPUT of the `ro` locale applied to these options, never a pattern
 * typed anywhere. Switching to `en` yields `1,240.50` from the same declaration, which is the
 * whole point: §7.8 compares golden reports "after locale normalisation … of values, not bytes".
 *
 * Note what is deliberately absent: no format for tCO2e or MWh. `tonne` and `megawatt-hour`
 * are not sanctioned Intl units, and a unit label is translatable content that belongs in the
 * message catalogue (FR-61) beside the number, not baked into a formatter.
 */
export const formats = {
  dateTime: {
    // A calendar date a user reads. Instants arrive as epoch milliseconds and become strings
    // only here — apps/web is the single place that conversion happens (§6.8).
    short: { day: 'numeric', month: 'short', year: 'numeric' },
    long: { day: 'numeric', month: 'long', year: 'numeric' },
    // Audit surfaces: S-12 field change history, provenance, delivery records.
    stamp: { dateStyle: 'medium', timeStyle: 'short' },
    // The time of day alone — S-26's "Today, 09:02" (task 50.2.1), where the day is already said in words.
    clock: { timeStyle: 'short' },
    /**
     * A **legal** calendar day — a period's start or end — from `calendarDay()` in `lib/legal-date.ts` (task 179.1).
     * **In UTC, and that is the point**: `calendarDay` makes midnight UTC of the day, so formatting it anywhere else
     * could print the day before. Its own `timeZone` outranks the configured one (next-intl applies the global zone only
     * to a format that names none). S-07's bar formats a period with it as a range — *1 January – 31 December 2025*.
     */
    calendar: { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' },
    /** `calendar` with the month short — a period's dates in a list's one line, *1 ian. – 31 dec. 2025* (task 288). */
    calendarShort: { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' },
    /**
     * A calendar **month** — S-09's monthly form and a line's span, *ian. 2026 – dec. 2026* (task 39.1). In UTC for
     * `calendar`'s reason: a month is written as its first day at midnight UTC, which no zone may move (NFR-34).
     */
    calendarMonth: { month: 'short', year: 'numeric', timeZone: 'UTC' },
    /**
     * A bare year — the copyright notice, and later any year-only label.
     *
     * It exists as a *date* format rather than being interpolated as a number on purpose: ICU
     * formats a plain `{year}` argument holding a number, so `2026` renders as "2,026" in `en`
     * and "2 026" in `ro`/`ru`, where the space thousands separator is exactly the convention
     * §11 asked for everywhere else. Formatting the date yields "2026" in every locale, which
     * is what a year is.
     */
    year: { year: 'numeric' },
    /**
     * Support's promise (task 228): a weekday's short name, from a reference day in UTC (`help/shared/support-words.ts`);
     * an office hour, a wall-clock time written as that time on 1 January 1970 in UTC, so no zone moves it; and the
     * expected reply's time, weekday and day, in Chișinău.
     */
    weekdayName: { weekday: 'short', timeZone: 'UTC' },
    wallClock: { timeStyle: 'short', timeZone: 'UTC' },
    supportClock: { timeStyle: 'short', timeZone: SUPPORT_TIME_ZONE },
    supportWeekday: { weekday: 'long', timeZone: SUPPORT_TIME_ZONE },
    supportDay: { day: 'numeric', month: 'long', timeZone: SUPPORT_TIME_ZONE },
    /**
     * The platform's status (task 233): a maintenance window as a range in Chișinău — *23 August, 02:00–04:00*, the day
     * named twice only where the window crosses midnight — which `dateTimeRange` collapses from these fields.
     */
    statusWindow: { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: SUPPORT_TIME_ZONE },
  },
  number: {
    // Headcount, site counts, anything countable.
    integer: { maximumFractionDigits: 0 },
    // Consumption and emissions figures. Two places is the reporting convention; the unit
    // label comes from the catalogue.
    decimal: { minimumFractionDigits: 2, maximumFractionDigits: 2 },
    /**
     * A published figure with its every digit — an emission factor, a conversion rate, an invoice figure as typed
     * (task 39.2; UX-42: the factor shown is the one an auditor finds in the published set). **Fifteen significant
     * digits** is what a double carries back exactly from any decimal of that many digits, so a decimal string read into a
     * number prints as itself, `0.0095773` and not its binary neighbour. A computed figure is not shown this way: it is
     * rounded once to the places `presentation_precision` gives its unit (`lib/figure-format.ts`).
     */
    exact: { maximumSignificantDigits: 15 },
    /**
     * A share with its every digit, as a percentage — what a computed share is shown as where the configuration gives it
     * no places (task 211; `lib/figure-format.ts`'s `formatShare`), on `exact`'s fifteen significant digits.
     */
    exactShare: { style: 'percent', maximumSignificantDigits: 15 },
    // Gender pay gap (B10), turnover rate (B8), completeness.
    percent: { style: 'percent', maximumFractionDigits: 1 },
    // MDL is the ledger currency (D-14). A document issued in EUR or USD passes its own
    // currency explicitly — that is data off the invoice record, not a hardcoded pattern.
    money: { style: 'currency', currency: 'MDL' },
  },
  list: {
    // "Romanian, English and Russian" — never assembled by concatenation. UX-95 prohibits
    // concatenated sentence fragments: every message is a whole, translatable unit.
    enumeration: { style: 'long', type: 'conjunction' },
    // "address, city or postal code" — the questions any one of which satisfies a rule (task 95: B1's site questions,
    // any of which brings B5's site disclosures). Intl's disjunction, never a hand-joined "or".
    alternatives: { style: 'long', type: 'disjunction' },
  },
} satisfies Formats;
