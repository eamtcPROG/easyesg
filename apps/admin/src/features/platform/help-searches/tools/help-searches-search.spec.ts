import { describe, expect, it } from 'vitest';
import { helpSearchesLocaleOf, readHelpSearchesSearch } from './help-searches-search';

describe('A-23’s address (task 232)', () => {
  it('keeps a language the platform builds and reads anything else as none', () => {
    expect(readHelpSearchesSearch({ locale: 'ru' })).toEqual({ locale: 'ru' });
    expect(readHelpSearchesSearch({ locale: 'de' })).toEqual({});
    expect(readHelpSearchesSearch({ locale: 3 })).toEqual({});
    expect(readHelpSearchesSearch({})).toEqual({});
  });

  it('reads Romanian where the address names no language', () => {
    expect(helpSearchesLocaleOf({})).toBe('ro');
    expect(helpSearchesLocaleOf({ locale: 'en' })).toBe('en');
  });
});
