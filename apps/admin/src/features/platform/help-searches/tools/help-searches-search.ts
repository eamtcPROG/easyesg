import { SOURCE_LOCALE, isLocale, type Locale } from '@easyesg/i18n';

/**
 * A-23's address (task 232; UX-4): the help language read, in the URL — absent meaning Romanian, the source every other
 * is translated from.
 */
export interface HelpSearchesSearch {
  readonly locale?: Locale;
}

/** Only a language the platform builds survives; anything else reads as none. */
export const readHelpSearchesSearch = (search: Record<string, unknown>): HelpSearchesSearch =>
  isLocale(search.locale) ? { locale: search.locale } : {};

/** The language the screen reads — the address's, or Romanian. */
export const helpSearchesLocaleOf = (search: HelpSearchesSearch): Locale => search.locale ?? SOURCE_LOCALE;
