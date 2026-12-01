import { CONFIG_POLL_INTERVAL_MS } from '@api/infrastructure/configuration/configuration.constants';

/**
 * How S-32's *Asked most this month* is counted (task 230; `architecture.md` §12.5.6's task-230 row).
 *
 * **The write interval is the fallback queue's**, the store's own poll: a reading reaches the table within five seconds,
 * which a list over thirty days cannot tell from at once.
 */
export const HELP_READING_WRITE_INTERVAL_MS = CONFIG_POLL_INTERVAL_MS;

/** The zone a reading's day is reckoned in — Chișinău's, as every day the help centre names (row (1)). */
export const HELP_READING_TIMEZONE = 'Europe/Chisinau';

/** *This month*: today and the days before it, thirty in all (row (3)). */
export const MOST_READ_DAYS = 30;

/** How many articles *Asked most this month* lists at most — the five artboard 01 draws (row (3)). */
export const MOST_READ_LIMIT = 5;
