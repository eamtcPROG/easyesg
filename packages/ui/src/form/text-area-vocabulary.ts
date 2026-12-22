/**
 * Where a Textarea's label and its help stand (task 294).
 *
 * In a directive-free module, this package's rule for a vocabulary: the control is a client module, and an `as const`
 * read through one is `undefined` in a Server Component.
 */
export const TEXT_AREA_LABEL = {
  /** Over the box — a question and its answer. */
  ABOVE: 'above',
  /** At the box's leading edge — one of several boxes that answer the same thing, a language each. */
  BESIDE: 'beside',
} as const;

export type TextAreaLabel = (typeof TEXT_AREA_LABEL)[keyof typeof TEXT_AREA_LABEL];
