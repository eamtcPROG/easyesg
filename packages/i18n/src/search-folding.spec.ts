import { describe, expect, it } from 'vitest';
import { searchFolded } from './search-folding.js';

describe('searchFolded', () => {
  it('strips the marks a reader’s keyboard may not have', () => {
    expect(searchFolded({ text: 'Întreprindere șțăâî', locale: 'ro' })).toBe('intreprindere staai');
  });

  it('cases the words in the language the help is read in', () => {
    expect(searchFolded({ text: 'ОТЧЁТ Scope', locale: 'ru' })).toBe('отчет scope');
    expect(searchFolded({ text: 'İstanbul', locale: 'en' })).toBe('istanbul');
  });

  it('makes every run of space one, with none at either end', () => {
    expect(searchFolded({ text: '  what   counts\tas\n scope 2 ', locale: 'en' })).toBe('what counts as scope 2');
  });

  it('folds nothing but space to nothing', () => {
    expect(searchFolded({ text: ' \t ', locale: 'ro' })).toBe('');
  });
});
