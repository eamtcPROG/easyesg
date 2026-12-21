/**
 * What a state means to the reader — the one thing a screen says about a pill (`design_spec.md` §11.5, task 286).
 *
 * **Meanings, never colours.** A screen says that an invitation is *waiting* or a report *overdue*; which hue draws it
 * is the stylesheet's, so two screens naming the same thing cannot draw it differently and re-skinning edits tier 1
 * alone (UX-79). Until task 286 the set was four tones, one of which — *neutral* — held both an ended relationship and
 * a report under way.
 *
 * In a directive-free module, this package's rule for a vocabulary: read through a client module, an `as const` is
 * `undefined` in a Server Component. The Key figure takes the same set, for a tile that counts rows of one state.
 */
export const STATUS_MEANING = {
  /** The other side acts next: an invitation sent, a request to a client, a question put to support. */
  WAITING: 'waiting',
  /** Done, granted or in force: filed, active, access given, an export ready. */
  DONE: 'done',
  /** In progress, or wants a look: a report under way, two-step verification off, a figure of low confidence. */
  ATTENTION: 'attention',
  /** Still to be put right: overdue, failed, locked out. Not an ending — that is `INACTIVE`, whoever ended it. */
  PROBLEM: 'problem',
  /** Ended or not started, and a label that carries no standing: declined, withdrawn, expired, a category. */
  INACTIVE: 'inactive',
} as const;

export type StatusMeaning = (typeof STATUS_MEANING)[keyof typeof STATUS_MEANING];
