import type { DisclosureField } from '@easyesg/contracts';
import { createFormatter } from 'next-intl';
import { describe, expect, it } from 'vitest';
import { formats } from '@/i18n/formats';
import { answerWords } from './answer-words';

/** One answer as a reader reads it — the locked report's value, and last year's beside this year's (task 290). */
const format = createFormatter({ locale: 'en', formats, timeZone: 'Europe/Chisinau' });
const words = { unnamed: 'Unnamed', yes: 'Yes', no: 'No' };
const say = (field: Partial<DisclosureField>, draft: string) =>
  answerWords({
    field: { kind: 'numeric', options: null, held: null, derived: false, origin: 'reported', places: null, ...field },
    draft,
    words,
    format,
  });

describe('answerWords', () => {
  it('says a yes/no in words, never as it is stored', () => {
    expect(say({ kind: 'boolean' }, 'yes')).toBe('Yes');
    expect(say({ kind: 'boolean' }, 'no')).toBe('No');
  });

  it('names a chosen member by its label, then its code, never its key', () => {
    const options = [
      { value: 'vsme:IndividualMember', label: 'Individual', code: null },
      { value: 'nace:NACE_C1071', label: null, code: '10.71' },
    ] as unknown as DisclosureField['options'];
    expect(say({ kind: 'enumeration', options }, 'vsme:IndividualMember')).toBe('Individual');
    expect(say({ kind: 'enumeration_set', options }, 'vsme:IndividualMember nace:NACE_C1071')).toBe('Individual, 10.71');
    expect(say({ kind: 'enumeration_set', options }, 'vsme:Withdrawn')).toBe('Unnamed');
  });

  it('writes a typed number in the reader’s format with every digit, and a worked-out share as a percentage', () => {
    expect(say({}, '1234.5678')).toBe('1,234.5678');
    expect(say({ kind: 'percent', derived: true, places: 2 }, '0.102')).toBe('10.20%');
  });

  it('writes a day as a day, and text as it was written', () => {
    expect(say({ kind: 'date' }, '2026-03-05')).toBe('March 5, 2026');
    expect(say({ kind: 'text' }, 'As written')).toBe('As written');
  });

  it('says nothing for nothing', () => {
    expect(say({}, '')).toBe('');
    expect(say({ kind: 'enumeration_set' }, '')).toBe('');
  });
});
