import { SUPPORT_TOPIC, type SupportRequest } from '../models/support-request.model';
import { supportMailParams } from './support-mail-params';

const VISITOR: SupportRequest = {
  id: '0192f000-0000-7000-8000-000000000042',
  reference: 'SR-000042',
  sender: { accountId: null, name: 'Ion Rusu', email: 'ion@exemplu.md', organizationName: null },
  topic: SUPPORT_TOPIC.OTHER,
  question: 'Cât costă?',
  replyLocale: 'ro',
  moduleKey: null,
  attachments: [],
  context: { report: null, role: null, interfaceLocale: null, browser: null, grantsSupportAccess: false },
};

describe('supportMailParams (task 236; FR-212 AC-8)', () => {
  it('words a member’s request whole — the report, its versions, the role, the language and the browser', () => {
    expect(
      supportMailParams({
        ...VISITOR,
        sender: { accountId: 'account-1', name: 'Ana Ceban', email: 'ana@lina.md', organizationName: 'Grupul Lina' },
        topic: SUPPORT_TOPIC.REPORTING,
        moduleKey: 'B3',
        context: {
          report: {
            reportId: 'report-1',
            entityName: 'Brutăria Lina SRL',
            fiscalYear: 2026,
            taxonomyVersion: '2026-05-01',
            factorSet: 'MD 2026 · revision 2',
          },
          role: 'editor',
          interfaceLocale: 'en',
          browser: 'Chrome 141 · Windows',
          grantsSupportAccess: true,
        },
      }),
    ).toEqual({
      reference: 'SR-000042',
      senderName: 'Ana Ceban',
      senderEmail: 'ana@lina.md',
      senderOrigin: 'organization',
      organizationName: 'Grupul Lina',
      topic: 'reporting',
      replyLocale: 'ro',
      question: 'Cât costă?',
      module: 'B3',
      reportNamed: 'yes',
      reportEntity: 'Brutăria Lina SRL',
      reportYear: '2026',
      taxonomyVersion: '2026-05-01',
      factorSet: 'MD 2026 · revision 2',
      role: 'editor',
      interfaceLocale: 'en',
      browser: 'Chrome 141 · Windows',
      supportAccess: 'granted',
    });
  });

  it('answers the word every fact reads as nothing where a visitor sent nothing beyond their question', () => {
    expect(supportMailParams(VISITOR)).toMatchObject({
      senderOrigin: 'visitor',
      organizationName: '',
      module: 'none',
      reportNamed: 'no',
      reportEntity: '',
      reportYear: '',
      factorSet: 'none',
      role: 'none',
      interfaceLocale: 'none',
      browser: 'none',
      supportAccess: 'none',
    });
  });

  it('reads a report whose factor set could not be read as named, its set as nothing', () => {
    const report = { reportId: 'r', entityName: 'Lina', fiscalYear: 2025, taxonomyVersion: '2026-05-01', factorSet: null };
    expect(supportMailParams({ ...VISITOR, context: { ...VISITOR.context, report } })).toMatchObject({
      reportNamed: 'yes',
      reportYear: '2025',
      factorSet: 'none',
    });
  });

  it('chooses the administrator’s fact by a word of the mail’s own, never the snake_case wire value', () => {
    const context = { ...VISITOR.context, role: 'organization_administrator' as const };
    expect(supportMailParams({ ...VISITOR, context })).toMatchObject({ role: 'administrator' });
  });
});
