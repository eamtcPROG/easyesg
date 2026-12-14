import type { JobRetry } from '@api/infrastructure/queue/retries-with';
/**
 * The support request's fixed values (task 77; FR-212; `architecture.md` §12.5.6's task-77 row (1) … (6)).
 */

/**
 * Where the support address lives in the configuration store — seeded from `config/seed/support-channel.global.json`,
 * the loader folding the dash into an underscore. **One scope, `global`**: the platform has one support mailbox.
 */
export const SUPPORT_CHANNEL_CONFIG_KIND = 'support_channel';

export const SUPPORT_CHANNEL_CONFIG_SCOPE = 'global';

/**
 * The zone support's hours, days and holidays are read in, and the expected reply computed in (task 228; §12.5.6's
 * task-227 row (5)): support works in Chișinău, wherever the reader is.
 */
export const SUPPORT_TIMEZONE = 'Europe/Chisinau';

/**
 * The longest reply promise the store admits, in working hours — about two months of nine-hour days. Past it the value
 * is a typo rather than a promise, and the bound keeps the walk to the expected reply short (`expected-reply.ts`).
 */
export const SUPPORT_REPLY_WITHIN_MAX_HOURS = 400;

/**
 * The outbox event a recorded request writes, on its own transaction (P-8), which the worker's handler turns into the
 * mail to support — its job name, keyed by the request's id so a redelivery mails nothing twice.
 */
export const SUPPORT_REQUEST_RECEIVED = 'support.request_received';

/**
 * The outbox event that mails the sender their copy (task 236; §12.5.6's task-236 row (6)), written beside
 * `SUPPORT_REQUEST_RECEIVED` on the request's transaction — a job of its own, so a copy that fails retries alone and
 * support's mail is never sent twice for it.
 */
export const SUPPORT_REQUEST_COPY = 'support.request_copy';

/**
 * The outbox event a request carrying files writes **in place of** the two mails' (task 237; §12.5.6's task-237 row
 * (1)): the worker scans each file and only then writes `SUPPORT_REQUEST_RECEIVED` and `SUPPORT_REQUEST_COPY`, so
 * neither mail goes before every file is judged.
 */
export const SUPPORT_ATTACHMENTS_RECEIVED = 'support.attachments_received';

/**
 * The scan's retry (task 237; row (6)): six attempts on an exponential backoff from a minute — the fifth wait ends
 * about half an hour after the first — and on the sixth a file the scanner still cannot judge is marked not checked and
 * the mails go. Support is not held from a request for longer than that for want of a scanner.
 */
export const SUPPORT_ATTACHMENT_SCAN_RETRY: JobRetry = { attempts: 6, backoff: { type: 'exponential', delay: 60_000 } };

/** How long support's link to a file works once the mail is written (row (3)): seven days, in milliseconds. */
export const SUPPORT_ATTACHMENT_LINK_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

/** The nightly purge's job name — its outbox row's `event_type`, and the `@HandlesJob` that claims it. */
export const SUPPORT_REQUEST_PURGE = 'support.request_purge';

/**
 * 03:30 in Chișinău: half an hour after the cookie purge (task 223), so the two night jobs never open in the same
 * minute. Nobody waits on it — a request a night past its 24 months harms nothing.
 */
export const SUPPORT_REQUEST_PURGE_SLOT = { at: '03:30', timezone: SUPPORT_TIMEZONE } as const;

/** How long a request is kept, in calendar months (§12.5.7; row (4)). */
export const SUPPORT_REQUEST_KEPT_MONTHS = 24;

/** The cost bounds the DTO and the table's `CHECK`s share — a name, and the question a person writes (row (3)). */
export const SUPPORT_NAME_MAX_LENGTH = 200;

export const SUPPORT_QUESTION_MAX_LENGTH = 5000;

/** The longest module key a request may name — `B11` (task 69.5); which keys exist is the taxonomy's to say. */
export const SUPPORT_MODULE_MAX_LENGTH = 3;

/** The longest browser summary a request carries (task 236) — `Chrome 141 · Windows` is twenty; the table's `CHECK`. */
export const SUPPORT_BROWSER_MAX_LENGTH = 120;

/** The days a data subject's request may take, from the day its ticket was sent (NFR-28; task 196, §12.5.6's task-196 row (4)). */
export const DATA_SUBJECT_REQUEST_RESPONSE_DAYS = 30;

/**
 * The outbox event an erasure writes on its own transaction (task 197; §12.5.6's task-197 row (5)) — its job name, and
 * a payload of the finished jobs to forget, by id alone. Keyed by the erasure's record.
 */
export const REQUESTER_ERASED = 'support.requester_erased';
