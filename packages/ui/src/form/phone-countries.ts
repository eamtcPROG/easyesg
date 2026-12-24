import { CALLING_CODE_COUNTRIES } from './calling-codes';

/** One line of the Phone field's list. */
export interface PhoneCountry {
  /** ISO 3166-1's two letters — *MD*. */
  readonly code: string;
  /** The calling code's digits, with no `+` — *373*. */
  readonly callingCode: string;
  /** The country's name in the reader's language, from the runtime's own locale data. */
  readonly name: string;
}

const COUNTRIES = Object.entries(CALLING_CODE_COUNTRIES).flatMap(([callingCode, codes]) =>
  codes.split(' ').map((code) => ({ code, callingCode })),
);

/**
 * Every country and territory with a calling code, named in `locale` and sorted as that language sorts (task 286).
 *
 * **The names are CLDR's, read from the runtime**, so this package still owns no text and no country is translated by
 * anyone here. Two runtimes may carry two releases of it — *Moldova* in one, *Republica Moldova* in the other — so a
 * server-rendered screen works the list out **once, on the server, and hands it down**; working it out again in the
 * browser is how the two would disagree.
 */
export function phoneCountries(locale: string): readonly PhoneCountry[] {
  const names = new Intl.DisplayNames([locale], { type: 'region' });

  return COUNTRIES.map((country) => ({ ...country, name: names.of(country.code) ?? country.code })).sort((a, b) =>
    a.name.localeCompare(b.name, locale),
  );
}
