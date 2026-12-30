import { SITE_COUNTRY_CODES } from '@easyesg/validation';
import { describe, expect, it } from 'vitest';
import { countryOptions, defaultCountry } from './countries';

describe('countryOptions', () => {
  it('offers the countries a site may be in, named, and a code with no wording by its code (task 316)', () => {
    expect(countryOptions({ home: 'MD', labels: { MD: 'Republica Moldova' } })).toEqual([
      { value: 'MD', label: 'Republica Moldova' },
      { value: 'RO', label: 'RO' },
    ]);
  });

  it('puts the organization’s own country first, whichever it is, and leaves the rest in their order', () => {
    const codes = (home: string | null) => countryOptions({ home, labels: {} }).map(({ value }) => value);
    expect(codes('RO')).toEqual(['RO', 'MD']);
    expect(codes(null)).toEqual(SITE_COUNTRY_CODES);
    // A country no site may be in is not added by being the organization's.
    expect(codes('BG')).toEqual(SITE_COUNTRY_CODES);
  });
});

describe('defaultCountry', () => {
  it('starts a new site in the first country offered, which is the organization’s own', () => {
    expect(defaultCountry(countryOptions({ home: 'RO', labels: {} }))).toBe('RO');
    expect(defaultCountry([])).toBe('');
  });
});
