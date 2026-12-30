import { describe, expect, it } from 'vitest';
import { countryCodeOf, isCountryMember } from './country-member';

describe('country members', () => {
  it('knows a country by its code, and none by none', () => {
    expect([countryCodeOf('country:MD'), countryCodeOf('')]).toEqual(['MD', '']);
  });

  it('tells a country from another domain’s member', () => {
    expect([isCountryMember('country:RO'), isCountryMember('nace:NACE_C1071'), isCountryMember('')]).toEqual([true, false, false]);
  });
});
