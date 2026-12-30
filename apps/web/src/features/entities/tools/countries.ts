import { SITE_COUNTRY_CODES } from '@easyesg/validation';

/**
 * The countries a site may be in, named in the reader's language (tasks 180.1, 316).
 *
 * **The same list B1's `CountryOfSite` offers**, declared once in `packages/validation`: a country S-13 accepted and B1
 * could not name would be a site whose country never reaches the report. It is not the countries an organization may be
 * founded in, which S-04 asks. A code with no wording yet shows as its code, S-04's trade.
 */
export interface CountryOption {
  readonly value: string;
  readonly label: string;
}

/** **The organization's own country first**, since most of its sites are there and a new one starts in it. */
export const countryOptions = (input: {
  /** Where the organization is founded, or `null` where that could not be read. */
  readonly home: string | null;
  readonly labels: Readonly<Record<string, string>>;
}): readonly CountryOption[] => {
  const isHome = (code: string): boolean => code === input.home;
  return [...SITE_COUNTRY_CODES.filter(isHome), ...SITE_COUNTRY_CODES.filter((code) => !isHome(code))].map((code) => ({
    value: code,
    label: input.labels[code] ?? code,
  }));
};

/** The country a new site starts in, which the reader changes for the one abroad. */
export const defaultCountry = (options: readonly CountryOption[]): string => options[0]?.value ?? '';
