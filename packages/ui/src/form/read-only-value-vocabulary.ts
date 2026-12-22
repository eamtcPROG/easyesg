/**
 * Why a value cannot be changed here (task 286) — the Read-only value's three kinds.
 *
 * In a directive-free module, this package's rule for a vocabulary.
 */
export const READ_ONLY_KIND = {
  /** The report is filed, or its period closed. */
  LOCKED: 'locked',
  /** It is given somewhere else — the company's record, another module — and changed there, so it carries no lock. */
  ELSEWHERE: 'elsewhere',
  /** Nothing was answered: nothing can be any more, or the question is another page's. */
  NOT_ANSWERED: 'not-answered',
} as const;

export type ReadOnlyKind = (typeof READ_ONLY_KIND)[keyof typeof READ_ONLY_KIND];
