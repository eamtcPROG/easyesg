/**
 * The glyphs a Choice card may carry (task 286) — named for what is chosen, since only this package holds the icon set.
 *
 * In a directive-free module, this package's rule for a vocabulary: the cards are a client module, and an `as const`
 * read through one is `undefined` in a Server Component.
 */
export const CHOICE_ICON = {
  /** A document to read — S-11's PDF. */
  DOCUMENT: 'document',
  /** A workbook — S-11's Excel. */
  SPREADSHEET: 'spreadsheet',
} as const;

export type ChoiceIcon = (typeof CHOICE_ICON)[keyof typeof CHOICE_ICON];
