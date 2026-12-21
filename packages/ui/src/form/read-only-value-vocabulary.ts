/**
 * Why a value cannot be changed here (task 286) — the Read-only value's three kinds.
 *
 * In a directive-free module, this package's rule for a vocabulary.
 */
export const READ_ONLY_KIND = {
  /** The report is filed, or its period closed. */
  LOCKED: 'locked',
  /** It comes from the company's record and is changed there, so it carries no lock. */
  COMPANY_RECORD: 'company-record',
  /** Nothing was answered, and nothing can be any more. */
  NOT_ANSWERED: 'not-answered',
} as const;

export type ReadOnlyKind = (typeof READ_ONLY_KIND)[keyof typeof READ_ONLY_KIND];
