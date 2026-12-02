import { describe, expect, it } from 'vitest';
import { contactRequestOf, looksLikeEmail, type ContactFields } from './contact-request';

const FIELDS: ContactFields = {
  topic: 'exports',
  question: '  Raportul nu se descarcă.  ',
  replyLocale: 'ru',
  name: ' Ion Rusu ',
  email: ' ion@rusu.md ',
  report: '',
  module: '',
};

describe('contactRequestOf (S-34; task 77)', () => {
  it('sends a visitor’s name and address, trimmed', () => {
    expect(contactRequestOf({ fields: FIELDS, signedIn: false, browser: null, grantAccess: false })).toEqual({
      topic: 'exports',
      question: 'Raportul nu se descarcă.',
      replyLocale: 'ru',
      name: 'Ion Rusu',
      email: 'ion@rusu.md',
    });
  });

  it('never sends a signed-in reader’s, which the account supplies (UX-109)', () => {
    expect(contactRequestOf({ fields: FIELDS, signedIn: true, browser: null, grantAccess: false })).toEqual({
      topic: 'exports',
      question: 'Raportul nu se descarcă.',
      replyLocale: 'ru',
    });
  });

  it('sends the report a member chose with its section, and neither for a visitor (tasks 69.5, 236)', () => {
    const named = { ...FIELDS, report: 'report-1', module: 'B3' };
    expect(contactRequestOf({ fields: named, signedIn: true, browser: null, grantAccess: false })).toEqual({
      topic: 'exports',
      question: 'Raportul nu se descarcă.',
      replyLocale: 'ru',
      reportId: 'report-1',
      module: 'B3',
    });
    const visitor = contactRequestOf({ fields: named, signedIn: false, browser: null, grantAccess: false });
    expect(visitor).not.toHaveProperty('reportId');
    expect(visitor).not.toHaveProperty('module');
  });

  it('sends no section without a report, which is where a section is asked (task 236)', () => {
    expect(contactRequestOf({ fields: { ...FIELDS, module: 'B3' }, signedIn: true, browser: null, grantAccess: false })).not.toHaveProperty('module');
  });

  it('sends the browser’s summary for every sender, and nothing where none was recognised (task 236)', () => {
    expect(contactRequestOf({ fields: FIELDS, signedIn: false, browser: 'Firefox 144 · Linux', grantAccess: false })).toMatchObject({
      browser: 'Firefox 144 · Linux',
    });
    expect(contactRequestOf({ fields: FIELDS, signedIn: true, browser: null, grantAccess: false })).not.toHaveProperty('browser');
  });

  it('lets support into the named report only with a report, and never for a visitor (task 238)', () => {
    const named = { ...FIELDS, report: 'report-1' };
    expect(contactRequestOf({ fields: named, signedIn: true, browser: null, grantAccess: true })).toMatchObject({
      reportId: 'report-1',
      grantSupportAccess: true,
    });
    expect(contactRequestOf({ fields: FIELDS, signedIn: true, browser: null, grantAccess: true })).not.toHaveProperty(
      'grantSupportAccess',
    );
    expect(contactRequestOf({ fields: named, signedIn: false, browser: null, grantAccess: true })).not.toHaveProperty(
      'grantSupportAccess',
    );
    expect(contactRequestOf({ fields: named, signedIn: true, browser: null, grantAccess: false })).not.toHaveProperty(
      'grantSupportAccess',
    );
  });

  it('sends nothing for a topic outside the six', () => {
    expect(contactRequestOf({ fields: { ...FIELDS, topic: '' }, signedIn: false, browser: null, grantAccess: false })).toBeNull();
    expect(contactRequestOf({ fields: { ...FIELDS, topic: 'gossip' }, signedIn: false, browser: null, grantAccess: false })).toBeNull();
  });
});

describe('looksLikeEmail (task 77)', () => {
  it.each([['ion@rusu.md', true], [' ion@rusu.md ', true], ['ion', false], ['ion@rusu', false], ['a b@c.md', false]])(
    'reads %j as %s',
    (value, expected) => {
      expect(looksLikeEmail(value)).toBe(expected);
    },
  );
});
