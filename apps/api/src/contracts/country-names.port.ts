import type { Locale } from '@easyesg/i18n';

/**
 * What a country is called, in a language, by its ISO 3166 alpha-2 code (task 260; `architecture.md` §12.5.6's task-260
 * row (2)) — the shared catalogue's `vocabulary.countries`, which the browser reads too, so the step read names a
 * country as S-04 and S-13 do and the PDF, which has no browser, prints it as the screen shows it.
 *
 * **In `contracts/` for the reason `entity-field-names.port.ts` is**: `platform/localization` owns the words, and the
 * reader is `core/disclosure`'s step read, which the exports read through.
 */
export interface CountryNames {
  /** The country's name, or `null` where this locale's catalogue does not word it — never the code itself. */
  nameOf(query: { readonly locale: Locale; readonly code: string }): string | null;
}

export const COUNTRY_NAMES = Symbol('COUNTRY_NAMES');
