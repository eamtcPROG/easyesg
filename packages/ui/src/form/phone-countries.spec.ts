import { describe, expect, it } from 'vitest';
import { CALLING_CODES_DROPPING_ZERO, CALLING_CODE_COUNTRIES } from './calling-codes';
import { phoneCountries } from './phone-countries';

describe('the calling-code table', () => {
  const codes = Object.keys(CALLING_CODE_COUNTRIES);
  const countries = codes.flatMap((code) => (CALLING_CODE_COUNTRIES[code] ?? '').split(' '));

  it('lists every country once', () => {
    expect(new Set(countries).size).toBe(countries.length);
    expect(countries.every((code) => /^[A-Z]{2}$/u.test(code))).toBe(true);
  });

  // `splitAtCode` takes the first code a number starts with, which is only right while no code begins another.
  it('holds no code that another begins with', () => {
    const clashes = codes.filter((code) => codes.some((other) => other !== code && other.startsWith(code)));
    expect(clashes).toEqual([]);
  });

  it('names no zero-dropping code it does not hold', () => {
    expect([...CALLING_CODES_DROPPING_ZERO].filter((code) => !codes.includes(code))).toEqual([]);
  });
});

describe('phoneCountries', () => {
  it.each(['ro', 'en', 'ru'])('names and sorts every country in %s', (locale) => {
    const list = phoneCountries(locale);

    expect(list.length).toBeGreaterThan(200);
    // A code left as its two letters is a country this runtime could not name.
    expect(list.filter(({ code, name }) => name === code)).toEqual([]);
    expect(list.map(({ name }) => name)).toEqual([...list.map(({ name }) => name)].sort((a, b) => a.localeCompare(b, locale)));
  });

  it('gives Moldova its code', () => {
    expect(phoneCountries('en').find(({ code }) => code === 'MD')).toMatchObject({ callingCode: '373' });
  });
});
