/**
 * Badge's tones (task 50.2.1) — a directive-free sibling module, this package's standing shape for a vocabulary,
 * so a Server Component reading one gets the value and not a client reference.
 *
 * **Semantic rather than chromatic**, as `STATUS_MEANING` is: a caller says what the count is for, never which colour.
 */
export const BADGE_TONE = {
  /** A count to notice and not to worry about — how many notices wait unread. The band's light plate. */
  QUIET: 'quiet',
  /** A count that asks for attention where it stands — the same number beside S-26's own heading. */
  ALERT: 'alert',
  /** How many things wait for the reader's own answer (task 289) — the waiting status's blue, in a ring of its own. */
  WAITING: 'waiting',
  /** How many things a place holds that want reading before it is relied on (task 291) — the attention state's amber. */
  ATTENTION: 'attention',
  /** How many of something a heading holds (task 289): a fact, so neutral. */
  PLAIN: 'plain',
} as const;

export type BadgeTone = (typeof BADGE_TONE)[keyof typeof BADGE_TONE];
