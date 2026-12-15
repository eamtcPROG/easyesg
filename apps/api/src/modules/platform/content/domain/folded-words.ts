import { searchFolded, type Locale } from '@easyesg/i18n';
import { HelpSearchWordsBlankError } from '../errors/content.errors';

/**
 * Words as a search is recorded under (task 232; §12.5.6's task-232 row (1)) — **folded here, whatever a caller sent**, so
 * what the table holds never depends on the web having folded first; and refused where nothing is left, since marks or
 * space alone are no search. A chip is chosen under the same words A-23 lists.
 */
export const foldedWords = (input: { readonly text: string; readonly locale: Locale }): string => {
  const words = searchFolded(input);
  if (words === '') throw new HelpSearchWordsBlankError();
  return words;
};
