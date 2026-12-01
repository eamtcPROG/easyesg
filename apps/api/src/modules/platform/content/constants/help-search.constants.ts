/**
 * S-32's searches, recorded, and the chips A-23 chooses from them (task 232; `architecture.md` §12.5.6's task-232 row).
 */

/**
 * **The two kinds of row a search leaves** — the table's `CHECK` is the database's copy. A `search` is the library
 * narrowed by words, with how many articles it kept; a `report` is what a reader typed into *Nothing here answered it?*,
 * which kept nothing to count (row (3)).
 */
export const HELP_SEARCH_KIND = {
  SEARCH: 'search',
  REPORT: 'report',
} as const;

export type HelpSearchKind = (typeof HELP_SEARCH_KIND)[keyof typeof HELP_SEARCH_KIND];

/** The longest a search or a chip's label may be, in characters — S-32's field's own bound (row (1)). */
export const HELP_SEARCH_WORDS_MAX = 200;

/** Calendar months a search is kept before the worker's purge deletes it (row (1)). */
export const HELP_SEARCH_KEPT_MONTHS = 12;

/** The zone A-23's window is reckoned in — Chișinău's, as every day the help centre names. */
export const HELP_SEARCH_TIMEZONE = 'Europe/Chisinau';

/** A-23's window: today and the days before it, thirty in all, as *Asked most this month* reads (row (4)). */
export const HELP_SEARCH_WINDOW_DAYS = 30;

/** How many rows each of A-23's two lists holds at most (row (4)). */
export const HELP_SEARCHES_LISTED = 50;

/** How many chips S-32's *Others searched for* shows in one language at most — the five artboard 01 draws (row (4)). */
export const HELP_SEARCH_CHIPS_MAX = 5;

/** The nightly purge's job name — its outbox row's `event_type`, and the `@HandlesJob` that claims it. */
export const HELP_SEARCH_PURGE = 'content.help_search_purge';

/**
 * 05:00 in Chișinău: still the night's quiet, and clear of the five daily jobs before it — the cookie answers at 03:00,
 * support requests at 03:30, notices at 04:00, lapsed accounts at 04:30 and the notices' sweep at 07:00. Nobody waits on
 * it: a search a day past its twelve months harms nothing.
 */
export const HELP_SEARCH_PURGE_SLOT = { at: '05:00', timezone: HELP_SEARCH_TIMEZONE } as const;
