import type { Locale } from './locales.js';

/**
 * What one help-centre search is, as words (task 232; `architecture.md` §12.5.6's task-232 row (1)). **Here because both
 * tiers read it**: S-32 matches the library with it, and the api records a search folded by it — so the words a reader's
 * search kept articles for and the words A-23 groups it under are one set of words, not two copies free to disagree about
 * whether *Întreprindere* and *intreprindere* are the same search.
 *
 * Marks stripped — a reader types what their keyboard has, so *s* finds *ș* — cased in the language the help is read in,
 * and every run of space made one, with none at either end.
 */
export const searchFolded = (input: { readonly text: string; readonly locale: Locale }): string =>
  input.text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase(input.locale)
    .replace(/\s+/gu, ' ')
    .trim();
