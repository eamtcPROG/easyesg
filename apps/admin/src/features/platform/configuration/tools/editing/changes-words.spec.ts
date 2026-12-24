import { createTranslator } from 'use-intl/core';
import { describe, expect, it } from 'vitest';
import { CONSOLE_LOCALE } from '~/i18n';
import { ro } from '~/test/whole-catalogue';

/**
 * The sentence that counts a draft's changes reads two numbers — how many, and since which revision (task 295). Inside a
 * plural of one within a plural of the other, `#` is the inner one's: written the other way round it said *9 regulă
 * schimbată față de revizia 9* of one change, and read right on every set whose revision happened to be its count. So
 * the two are never equal here.
 */
describe('how many rows a draft changes', () => {
  const t = createTranslator({ locale: CONSOLE_LOCALE, messages: ro, namespace: 'platform.rules' });

  it('counts the changes, whichever revision they are since', () => {
    expect(t('set.changes', { count: 1, revision: 9 })).toBe('1 regulă schimbată față de revizia 9.');
    expect(t('set.changes', { count: 3, revision: 1 })).toBe('3 reguli schimbate față de revizia 1.');
    expect(t('set.changes', { count: 24, revision: 2 })).toBe('24 de reguli schimbate față de revizia 2.');
    expect(t('factors.changes', { count: 1, revision: 9 })).toBe('1 factor schimbat față de revizia 9.');
    expect(t('factors.changes', { count: 3, revision: 1 })).toBe('3 factori schimbați față de revizia 1.');
  });

  it('counts what is new where nothing is in force yet, and says there is nothing', () => {
    expect(t('set.changes', { count: 2, revision: 0 })).toBe('2 reguli noi.');
    expect(t('factors.changes', { count: 1, revision: 0 })).toBe('1 factor nou.');
    expect(t('set.changes', { count: 0, revision: 9 })).toBe('Nicio schimbare încă.');
    expect(t('factors.changes', { count: 0, revision: 0 })).toBe('Niciun factor schimbat încă.');
  });
});
