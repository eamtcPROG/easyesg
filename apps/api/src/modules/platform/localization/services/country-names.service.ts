import { Injectable } from '@nestjs/common';
import type { Locale } from '@easyesg/i18n';
import { translate } from '@api/app/messages/catalogue';
import type { CountryNames } from '@api/contracts/country-names.port';

/** Where the names sit in the shared catalogues — the namespace the browser reads countries from too. */
const NAMESPACE = 'vocabulary.countries';

/**
 * `CountryNames` over the committed catalogues (task 260). A code the locale does not word answers `null`, so a reader
 * falls back to the code as a code — a reference a reader can cite — rather than to a key (UX-97).
 */
@Injectable()
export class CountryNamesService implements CountryNames {
  nameOf(query: { readonly locale: Locale; readonly code: string }): string | null {
    return translate(query.locale, `${NAMESPACE}.${query.code}`) ?? null;
  }
}
