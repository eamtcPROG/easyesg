import { APPLICABILITY_CONDITION, type ApplicabilityCause } from '@easyesg/contracts';
import { createFormatter, createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';
import { formats } from '@/i18n/formats';
import en from '@/messages/en.json';
import ro from '@/messages/ro.json';
import ru from '@/messages/ru.json';
import type { ApplicabilityNote } from './applicability-notes';
import { hiddenReason, keptWords, noteWords } from './applicability-words';
import { KEPT_ANSWER } from './kept-answer';

const LOCALES = [
  ['en', en],
  ['ro', ro],
  ['ru', ru],
] as const;

const words = (locale: 'en' | 'ro' | 'ru', messages: typeof ro) => ({
  t: createTranslator({ locale, messages, namespace: 'organization.wizard.applicability' }),
  format: createFormatter({ locale, formats, timeZone: 'Europe/Chisinau' }),
});

const headcount = (answer: string | null): ApplicabilityCause => ({
  condition: APPLICABILITY_CONDITION.NUMERIC_AT_LEAST,
  drivers: [{ elementKey: 'NumberOfEmployees', label: 'Number of employees', module: 'B1' }],
  threshold: '50',
  answer,
});

const sites: ApplicabilityCause = {
  condition: APPLICABILITY_CONDITION.ANY_ROW_ANSWERED,
  drivers: [
    { elementKey: 'AddressOfSite', label: 'Address of site', module: 'B1' },
    { elementKey: 'CityOfSite', label: 'City of site', module: 'B1' },
  ],
  threshold: null,
  answer: null,
};

const sector = (answer: string | null): ApplicabilityCause => ({
  condition: APPLICABILITY_CONDITION.MEMBER_WITHIN,
  drivers: [{ elementKey: 'NaceSectorClassificationCodes', label: 'NACE sector classification codes', module: 'B1' }],
  threshold: null,
  answer,
});

/** A step none of whose fields is a driver — every cause is answered on another step, B1's until task 80.1. */
const ELSEWHERE: ReadonlySet<string> = new Set();

const note = (cause: ApplicabilityCause, labels: string[]): ApplicabilityNote => ({
  key: 'k',
  cause,
  elementKeys: labels.map((_, index) => `Element${String(index)}`),
  labels,
});

describe('noteWords', () => {
  const { t, format } = words('en', en);

  it('counts the questions in its title and names where the answer is', () => {
    expect(noteWords(t, format, note(headcount('52'), ['Employee turnover rate']), ELSEWHERE).title).toBe(
      '1 more question, because of an answer in B1',
    );
    expect(noteWords(t, format, note(sites, ['In the area', 'Area']), ELSEWHERE).title).toBe(
      '2 more questions, because of an answer in B1',
    );
  });

  it('quotes the headcount and its threshold, and lists every question the cause brought', () => {
    const { reason, questions } = noteWords(t, format, note(headcount('52'), ['Employee turnover rate']), ELSEWHERE);
    expect(reason).toBe('You answered 52 to “Number of employees” in B1. At 50 or more, this step also asks for:');
    expect(questions).toEqual(['Employee turnover rate']);
    expect(noteWords(t, format, note(sites, ['In the area', 'Area']), ELSEWHERE)).toMatchObject({
      reason: 'You answered Address of site or City of site in B1, so this step also asks for:',
      questions: ['In the area', 'Area'],
    });
  });

  it('never quotes a sector, whose stored form is an XBRL name', () => {
    const { reason } = noteWords(t, format, note(sector('nace:NACE_C1071'), ['Water withdrawn']), ELSEWHERE);
    expect(reason).toBe('Because of your answer to “NACE sector classification codes” in B1, this step also asks for:');
    expect(reason).not.toContain('NACE_C');
  });

  it('falls back to neutral words, never a key, where the catalogue named nothing', () => {
    const unnamed: ApplicabilityCause = { ...headcount('52'), drivers: [{ elementKey: 'NumberOfEmployees', label: null, module: 'B1' }] };
    const { reason, questions } = noteWords(t, format, { ...note(unnamed, []), elementKeys: ['One'] }, ELSEWHERE);
    expect(reason).toContain('another question');
    expect(questions).toEqual(['a further question']);
    expect(reason).not.toContain('NumberOfEmployees');
  });

  it.each(LOCALES)('words every kind, and says what a change does, in %s', (locale, messages) => {
    const local = words(locale, messages);
    const rendered = [headcount('52'), sites, sector('nace:NACE_C')].map((cause) =>
      noteWords(local.t, local.format, note(cause, ['X']), ELSEWHERE),
    );
    // `request.ts`'s fallback renders a missing message as '' — so a non-empty, distinct sentence per kind is the check.
    expect(new Set(rendered.map((words) => words.reason)).size).toBe(3);
    expect(rendered.every((words) => words.title.includes('B1') && words.reason !== '' && words.body !== '')).toBe(true);
  });
});

describe('hiddenReason', () => {
  const { t, format } = words('en', en);

  it('says the headcount is below the threshold', () => {
    expect(hiddenReason(t, format, headcount('12'), ELSEWHERE)).toBe(
      'This question is hidden because you answered 12 to “Number of employees” in B1, which is below 50.',
    );
  });

  it('says the question waits on B1 where its driver is unanswered, rather than naming a value', () => {
    expect(hiddenReason(t, format, headcount(null), ELSEWHERE)).toBe(
      'This question is hidden until “Number of employees” is answered in B1.',
    );
    expect(hiddenReason(t, format, sector(null), ELSEWHERE)).toBe(
      'This question is hidden until “NACE sector classification codes” is answered in B1.',
    );
  });

  it('says no site is listed, naming the site questions as alternatives', () => {
    expect(hiddenReason(t, format, sites, ELSEWHERE)).toBe(
      'This question is hidden because B1 has no answer to Address of site or City of site.',
    );
  });

  it.each(LOCALES)('words every reason distinctly in %s', (locale, messages) => {
    const local = words(locale, messages);
    const reasons = [headcount('12'), headcount(null), sites, sector('nace:NACE_G')].map((cause) =>
      hiddenReason(local.t, local.format, cause, ELSEWHERE),
    );
    expect(new Set(reasons).size).toBe(4);
    expect(reasons.every((reason) => reason !== '')).toBe(true);
  });
});

/** A follow-on's question (task 80.1): a yes/no, on the step it governs or on an earlier one. */
describe('a follow-on’s cause', () => {
  const published = (answer: string | null, module = 'B4'): ApplicabilityCause => ({
    condition: APPLICABILITY_CONDITION.IS_TRUE,
    drivers: [{ elementKey: 'PubliclyAvailableDisclosure', label: 'Publicly available disclosure', module }],
    threshold: null,
    answer,
  });
  const HERE: ReadonlySet<string> = new Set(['PubliclyAvailableDisclosure']);
  const { t, format } = words('en', en);

  it('says the yes brought it, naming no module where the question is on this very step', () => {
    expect(noteWords(t, format, note(published('true'), ['URL']), HERE)).toMatchObject({
      title: '1 more question, because of an answer on this step',
      reason: 'You answered Yes to “Publicly available disclosure”, so this step also asks for:',
    });
  });

  it('names the module where the question is another step’s — C2’s target after B2’s', () => {
    expect(noteWords(t, format, note(published('true', 'B2'), ['Target']), ELSEWHERE)).toMatchObject({
      title: '1 more question, because of an answer in B2',
      reason: 'You answered Yes to “Publicly available disclosure” in B2, so this step also asks for:',
    });
  });

  it('hides it after a no, and waits for a yes while unanswered', () => {
    expect(hiddenReason(t, format, published('false'), HERE)).toBe(
      'This question is hidden because you answered No to “Publicly available disclosure”.',
    );
    expect(hiddenReason(t, format, published(null), HERE)).toBe(
      'This question appears once you answer Yes to “Publicly available disclosure”.',
    );
  });

  it.each(LOCALES)('words the note and both reasons, here and elsewhere, in %s', (locale, messages) => {
    const local = words(locale, messages);
    const sentences = [
      noteWords(local.t, local.format, note(published('true'), ['X']), HERE).reason,
      noteWords(local.t, local.format, note(published('true', 'B2'), ['X']), ELSEWHERE).reason,
      hiddenReason(local.t, local.format, published('false'), HERE),
      hiddenReason(local.t, local.format, published(null), HERE),
      hiddenReason(local.t, local.format, published(null), ELSEWHERE),
    ];
    expect(new Set(sentences).size).toBe(sentences.length);
    expect(sentences.every((sentence) => sentence !== '' && !sentence.includes('{'))).toBe(true);
    // The module is named where it is another step, and not where it is this one.
    expect(sentences[1]).toContain('B2');
    expect(sentences[0]).not.toContain('B4');
  });
});

describe('keptWords', () => {
  const units = { m3: 'm³', ha: 'ha' };
  const kept = (locale: 'en' | 'ro', messages: typeof ro, answer: Parameters<typeof keptWords>[0]['kept']) => {
    const local = words(locale, messages);
    return keptWords({ t: local.t, format: local.format, kept: answer, units, yes: 'Yes', no: 'No' });
  };

  it('writes a quantity as the reader writes numbers, with its unit’s symbol', () => {
    expect(kept('ro', ro, { kind: KEPT_ANSWER.NUMBER, value: '250.5', unitCode: 'm3' })).toBe('250,5 m³');
    expect(kept('en', en, { kind: KEPT_ANSWER.NUMBER, value: '250.5', unitCode: 'm3' })).toBe('250.5 m³');
  });

  it('writes the unit code itself where no symbol is known, a published reference rather than nothing', () => {
    expect(kept('en', en, { kind: KEPT_ANSWER.NUMBER, value: '4', unitCode: 'sqkm' })).toBe('4 sqkm');
  });

  it('writes a figure the platform worked out as its field shows it — a share as a percentage (task 211)', () => {
    const share = { kind: KEPT_ANSWER.COMPUTED, figure: { value: '0.125', places: 2, share: true }, unitCode: null } as const;
    expect(kept('ro', ro, share)).toBe('12,50\u00a0%');
    expect(kept('en', en, share)).toBe('12.50%');
    expect(
      kept('en', en, { kind: KEPT_ANSWER.COMPUTED, figure: { value: '250.456', places: 2, share: false }, unitCode: 'm3' }),
    ).toBe('250.46 m³');
  });

  it('writes an amount with its currency, a boolean and a declaration', () => {
    expect(kept('en', en, { kind: KEPT_ANSWER.AMOUNT, value: '900', currency: 'MDL' })).toBe('900 MDL');
    expect(kept('en', en, { kind: KEPT_ANSWER.BOOLEAN, value: false })).toBe('No');
    expect(kept('en', en, { kind: KEPT_ANSWER.NOT_AVAILABLE })).toBe('declared not available');
  });

  it('writes a legal date as the day that went in', () => {
    expect(kept('en', en, { kind: KEPT_ANSWER.DATE, value: '2026-12-31' })).toBe('December 31, 2026');
  });

  it('lists the chosen members by their labels', () => {
    expect(kept('en', en, { kind: KEPT_ANSWER.CHOICES, labels: ['Pollution', 'Climate change'] })).toBe(
      'Pollution and Climate change',
    );
  });
});
