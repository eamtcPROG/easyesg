import { describe, expect, it } from 'vitest';
import { languageChoices } from './language-choices';

describe('languageChoices', () => {
  it('lists the offered locales', () => {
    expect(languageChoices({ offered: ['ro', 'en'], stored: 'en' })).toEqual(['ro', 'en']);
  });

  it('keeps a stored locale that is no longer offered, in the registry’s order', () => {
    expect(languageChoices({ offered: ['ro', 'en'], stored: 'ru' })).toEqual(['ro', 'en', 'ru']);
    expect(languageChoices({ offered: ['ro', 'ru'], stored: 'en' })).toEqual(['ro', 'en', 'ru']);
  });
});
