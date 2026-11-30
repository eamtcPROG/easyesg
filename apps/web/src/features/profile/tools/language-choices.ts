import { LOCALES, type Locale } from '@easyesg/i18n';

/**
 * What one of S-27's three language selects lists (task 252; FR-10; `architecture.md` §12.5.6's task-252 row (4)): the
 * offered locales, **and the one this select has stored** where it is no longer offered — so a withdrawn locale never
 * leaves a select with no option for its own value, and the rest of the profile can still be saved. It stays listed
 * until the person chooses another; the save answers the profile it wrote, and the next listing leaves it out.
 * The build registry's order, whichever way a locale got onto the list.
 */
export const languageChoices = (input: {
  readonly offered: readonly Locale[];
  readonly stored: Locale;
}): readonly Locale[] => LOCALES.filter((code) => input.offered.includes(code) || code === input.stored);
