import { describe, expect, it } from 'vitest';
import { holdsDraft, restoredDraftOf, storedDraftOf } from './contact-draft';
import type { ContactReport } from './contact-reports';
import type { ContactFields } from './contact-request';

const DRAFT: ContactFields = {
  topic: 'reporting',
  question: 'Chiria include energia.',
  replyLocale: 'ru',
  name: '',
  email: '',
  report: 'report-1',
  module: 'C3',
};

const report = (id: string, scope: ContactReport['scope']): ContactReport => ({
  id,
  entityName: 'Brutăria Lina SRL',
  fiscalYear: 2026,
  scope,
  taxonomyVersion: '2026-05-01',
  factorSet: Promise.resolve(null),
});

describe('storedDraftOf (S-34; task 236)', () => {
  it('reads a draft whole, and nothing from what is not one', () => {
    expect(storedDraftOf(DRAFT)).toEqual(DRAFT);
    expect(storedDraftOf({ ...DRAFT, replyLocale: 'de' })).toBeNull();
    expect(storedDraftOf({ ...DRAFT, question: 7 })).toBeNull();
    expect(storedDraftOf('a draft')).toBeNull();
    expect(storedDraftOf(null)).toBeNull();
  });
});

describe('restoredDraftOf (task 236)', () => {
  it('keeps a report still offered and a section its scope asks', () => {
    expect(restoredDraftOf({ draft: DRAFT, reports: [report('report-1', 'basic_and_comprehensive')] })).toEqual(DRAFT);
  });

  it('drops a section the report’s scope no longer asks, and keeps the report', () => {
    expect(restoredDraftOf({ draft: DRAFT, reports: [report('report-1', 'basic')] })).toMatchObject({
      report: 'report-1',
      module: '',
    });
  });

  it('drops a report the reader no longer sees, with its section, and keeps what was written', () => {
    expect(restoredDraftOf({ draft: DRAFT, reports: [] })).toEqual({ ...DRAFT, report: '', module: '' });
  });
});

describe('holdsDraft (task 236)', () => {
  const EMPTY: ContactFields = { topic: '', question: ' ', replyLocale: 'ro', name: '', email: '', report: '', module: '' };

  it('holds nothing for an untouched form, and something once a field moved', () => {
    expect(holdsDraft({ fields: EMPTY, startedIn: 'ro' })).toBe(false);
    expect(holdsDraft({ fields: { ...EMPTY, question: 'De ce?' }, startedIn: 'ro' })).toBe(true);
    expect(holdsDraft({ fields: { ...EMPTY, replyLocale: 'en' }, startedIn: 'ro' })).toBe(true);
  });
});
