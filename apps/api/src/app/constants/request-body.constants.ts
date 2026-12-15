/**
 * The request-body limit every JSON route takes unless it states its own (task 259; §12.5.6's task-259 row).
 *
 * **Express's own default, 100 KiB, stated rather than inherited**, so that a reader of `configureHttpApp` sees the
 * bound and a dependency update cannot move it. A body past it is answered 413 as a problem document
 * (`ProblemDetailsFilter`), never read.
 *
 * **A route whose DTO admits a larger body states its own**, sized from that DTO's bounds and registered in
 * `configureHttpApp` beside the disclosure write's: the disclosure write (`VALUES_WRITE_BODY_LIMIT`, task 259), and a
 * reporting entity's create and save (`ENTITY_WRITE_BODY_LIMIT`) and A-04's mapping publication
 * (`MAPPING_WRITE_BODY_LIMIT`), task 261. A-03's draft save is the one write whose DTO bounds nothing, and this is its
 * bound (§12.5.6's task-261 row (3)).
 *
 * Body parsing runs before any guard, so this bounds what anyone may make the api read, signed in or not; the edge's
 * limits (task 71) are the defence against volume, and this is the api's own floor beneath them.
 */
export const DEFAULT_JSON_BODY_LIMIT = 100 * 1_024;

/**
 * The most bytes JSON spends on one UTF-16 code unit of a text a person writes: three, for a character from U+0800 up
 * in UTF-8 — Romanian's and Russian's typographic quotes and dashes among them. Cyrillic and the Romanian diacritics
 * take two, a character outside the Basic Multilingual Plane four for its two units, and a quote, a backslash or a line
 * break two as escaped. Only the other control characters take six, as `\u00XX`, and no text is written in them.
 * What a route's own limit multiplies its DTO's text bounds by (tasks 259, 261).
 */
export const JSON_BYTES_PER_TEXT_UNIT = 3;
