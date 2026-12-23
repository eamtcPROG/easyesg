import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LOCALES } from '@easyesg/i18n';
import { RULE_KIND, fillsMessage } from '@easyesg/validation';
import { initialiseCatalogue } from '@api/app/messages/catalogue';
import { RuleWordsService } from './rule-words.service';

/** What the release words for A-05 (task 295; OQ-43) — held to the artefacts a rule and a factor set name it from. */

const seeded = <T>(name: string): T => {
  const file = JSON.parse(readFileSync(join(__dirname, '../../../../../../../config/seed', name), 'utf8')) as { payload?: T } & T;
  return file.payload ?? file;
};

describe('RuleWordsService (task 295)', () => {
  const words = new RuleWordsService();
  beforeAll(() => initialiseCatalogue());

  it.each(LOCALES)('names every section of the classification reports store, in %s', (locale) => {
    const { members } = seeded<{ members: Record<string, { code: string; parent: string | null }> }>(
      'vsme-nace-classification.2026-05-01.json',
    );
    const sections = Object.values(members).filter((each) => each.parent === null);
    expect(sections.length).toBeGreaterThan(20);
    for (const { code } of sections) expect(words.section({ locale, code })).toEqual(expect.stringMatching(/\S/u));
  });

  it.each(LOCALES)('names each section as the classifier of that revision does, in sentence case, in %s', (locale) => {
    const { codes } = seeded<{ codes: Record<string, Record<string, string>> }>('nace-code.md.2.1.json');
    // The classifier prints its sections in capitals; an operator reads the same words B1 and the exports print (task 297).
    const plain = (text: string | null) => text?.toLocaleLowerCase(locale).replace(' –', '-');
    const sections = Object.entries(codes).filter(([code]) => /^[A-Z]$/u.test(code));
    expect(sections).toHaveLength(22);
    for (const [code, names] of sections) {
      expect(plain(words.section({ locale, code }))).toBe(plain(names[locale]));
    }
  });

  it('names a section by the revision reports store, not by the one before it', () => {
    // Rev. 2 calls M professional activities; Rev. 2.1, which B1 stores, calls it real estate.
    expect(words.section({ locale: 'en', code: 'M' })).toBe('Real estate activities');
    expect(words.section({ locale: 'ro', code: 'N' })).toBe('Activități profesionale, științifice și tehnice');
  });

  it('names every source and unit the seeded factor set carries, and offers no unit a result is stated in', () => {
    const { schedule } = seeded<{ schedule: { payload: { sources: { key: string; units: Record<string, string> }[] } }[] }>(
      'emission-factor-set.md.json',
    );
    const sources = schedule.flatMap((window) => window.payload.sources);
    expect(sources.length).toBeGreaterThan(0);
    const named = words.sources({ locale: 'ro' }).map((source) => source.key);
    const units = words.units({ locale: 'ro' }).map((unit) => unit.key);
    expect(named).toEqual(expect.arrayContaining(sources.map((source) => source.key)));
    expect(units).toEqual(expect.arrayContaining(sources.flatMap((source) => Object.keys(source.units))));
    expect(units).not.toContain('tCO2e');
  });

  it('offers every message the seeded rules name, in three parts and every language, to the check that names it', () => {
    const { rules } = seeded<{ rules: { kind: string; message: string }[] }>('validation-rule-set.vsme.json');
    const messages = new Map(words.messages({ locale: 'ro' }).map((message) => [message.key, message]));
    for (const rule of rules) {
      const message = messages.get(rule.message);
      expect(message).toBeDefined();
      if (message === undefined) continue;
      for (const part of [message.happened, message.consequence, message.action]) expect(part).toMatch(/\S/u);
      expect(message.locales).toEqual(LOCALES);
      expect(fillsMessage({ kind: rule.kind as (typeof RULE_KIND)[keyof typeof RULE_KIND], quotes: message.quotes })).toBe(true);
    }
  });

  it('shows a value a message quotes as a gap, and says which values it quotes', () => {
    const over = words.messages({ locale: 'ro' }).find((message) => message.key === 'validation.sum.over');
    expect(over?.quotes).toEqual(['parts', 'total']);
    expect(over?.happened).toContain('…');
    expect(over?.happened).not.toMatch(/[{}]/u);
  });
});
