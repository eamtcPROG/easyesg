/**
 * How the taxonomy names a country as an answer: `country:` before its ISO 3166 code. Its own file since task 316, when
 * a choice's control came to turn on it as well as a site's map and search.
 */
export const COUNTRY_MEMBER = 'country:';

/** The ISO code of an answered country, or `''` — what the map and the search know a country by. */
export const countryCodeOf = (member: string): string => member.replace(COUNTRY_MEMBER, '');

export const isCountryMember = (member: string): boolean => member.startsWith(COUNTRY_MEMBER);
