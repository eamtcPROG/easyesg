import { describe, expect, it } from 'vitest';
import { phoneCountries } from './phone-countries';
import { editPhoneNumber, readPhone, writePhone } from './phone-number';

/** Where a number's country ends and what the form is given (task 286) — against the real table, not a stand-in. */
const countries = phoneCountries('en');
const read = (value: string) => readPhone({ value, countries, fallback: 'MD' });
const write = (country: string, number: string) => writePhone({ parts: { country, number }, countries });
const edit = (typed: string, country = 'MD') => editPhoneNumber({ typed, country, countries });

describe('readPhone', () => {
  it.each([
    ['+373 69 123 456', { country: 'MD', number: '69 123 456' }],
    ['+37369123456', { country: 'MD', number: '69123456' }],
    ['0040 721 123 456', { country: 'RO', number: '721 123 456' }],
    ['', { country: 'MD', number: '' }],
  ])('splits %s at its country’s code', (value, parts) => {
    expect(read(value)).toEqual(parts);
  });

  it('shows a number that names no country whole, under the default one', () => {
    expect(read('069 123 456')).toEqual({ country: 'MD', number: '069 123 456' });
  });

  it('reads a shared code back as the country it is mostly dialled for', () => {
    expect(read('+7 495 123 45 67').country).toBe('RU');
    expect(read('+1 212 555 0100').country).toBe('US');
    expect(read('+44 20 7946 0958').country).toBe('GB');
  });
});

describe('editPhoneNumber', () => {
  it('keeps the chosen country while a number carries no code of its own', () => {
    expect(edit('721 123', 'RO')).toEqual({ country: 'RO', number: '721 123' });
  });

  it('takes the country out of a number pasted whole', () => {
    expect(edit('+40 721 123 456')).toEqual({ country: 'RO', number: '721 123 456' });
  });

  it('waits for the last digit of a code typed by hand', () => {
    expect(edit('+37')).toEqual({ country: 'MD', number: '+37' });
    expect(edit('+380')).toEqual({ country: 'UA', number: '' });
  });
});

describe('writePhone', () => {
  it('joins the two parts into the one value the form keeps', () => {
    expect(write('MD', '69 123 456')).toBe('+373 69 123 456');
  });

  it('drops the zero a national number is written with, where that country drops it', () => {
    expect(write('MD', '069 123 456')).toBe('+373 69 123 456');
    expect(write('RO', '0721 123 456')).toBe('+40 721 123 456');
    // Italy's leading zero is part of the number.
    expect(write('IT', '06 698 1234')).toBe('+39 06 698 1234');
  });

  it('is nothing at all while there is no number, whichever country is chosen', () => {
    expect(write('RO', '')).toBe('');
    expect(write('MD', '  ')).toBe('');
    expect(write('MD', '0')).toBe('');
  });

  it('returns a stored number as it was stored', () => {
    for (const value of ['+373 69 123 456', '+39 06 698 1234', '+7 701 123 45 67']) {
      expect(writePhone({ parts: read(value), countries })).toBe(value);
    }
  });
});
