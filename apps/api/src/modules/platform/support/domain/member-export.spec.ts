import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LOCALES } from '@easyesg/i18n';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { PERSONAL_DATA_CATEGORY } from '../models/data-subject-request.model';
import { CHANGED_RECORD, CHANGE_ACTION } from '../models/member-export.model';
import { MEMBER } from '../testing/member-data.fixture';
import { exportedCategories, memberExportFile, memberExportFileName } from './member-export';

const { PROFILE, MEMBERSHIPS, CHANGE_HISTORY } = PERSONAL_DATA_CATEGORY;
const GENERATED_AT = new Date('2026-12-14T10:32:17Z');

describe('a member’s export (task 198)', () => {
  /** The whole file, because its names and its shape are what the person's next platform reads. */
  it('states the profile, the memberships and the changes under their published names', () => {
    expect(memberExportFile({ member: MEMBER, generatedAt: GENERATED_AT, say: (key) => `«${key}»` })).toEqual({
      generatedAt: '2026-12-14T10:32:17.000Z',
      language: 'ro',
      profile: {
        email: 'ana@exemplu.md',
        givenName: 'Ana',
        familyName: 'Rusu',
        jobTitle: 'Contabil',
        phone: null,
        interfaceLanguage: 'ru',
        messageLanguage: 'ro',
        exportLanguage: 'en',
        appearance: '«appearances.dark»',
        registeredAt: '2026-09-01T07:00:00.000Z',
        emailConfirmedAt: '2026-09-01T07:05:12.000Z',
      },
      memberships: [
        { organization: 'Alfa SRL', role: '«roles.editor»', from: '2026-09-02T08:11:40.000Z', until: '2026-11-30T16:00:00.000Z' },
        { organization: 'Beta SRL', role: '«roles.organization_administrator»', from: '2026-12-01T09:00:00.000Z', until: null },
      ],
      changes: [
        {
          at: '2026-10-05T13:20:08.000Z',
          organization: 'Alfa SRL',
          record: '«records.report_answer»',
          action: '«actions.changed»',
        },
        { at: '2026-10-06T10:00:00.000Z', organization: null, record: '«records.site»', action: '«actions.removed»' },
      ],
    });
  });

  it('names as exported only what the file holds, and the profile always', () => {
    expect(exportedCategories(MEMBER)).toEqual([PROFILE, MEMBERSHIPS, CHANGE_HISTORY]);
    expect(exportedCategories({ ...MEMBER, changes: [] })).toEqual([PROFILE, MEMBERSHIPS]);
    expect(exportedCategories({ ...MEMBER, memberships: [], changes: [] })).toEqual([PROFILE]);
  });

  it('is named by its ticket, and so by nobody', () => {
    expect(memberExportFileName('SR-000198')).toBe('easyesg-SR-000198.json');
  });

  /** The keys are built, so no scan of the source sees them: a word missing here would leave an empty value in a file. */
  it.each(LOCALES)('has a word for every role, kind and action in %s', (locale) => {
    const catalogue = JSON.parse(
      readFileSync(join(__dirname, `../../../../../../../packages/i18n/catalogues/${locale}.json`), 'utf8'),
    ) as { platform: { support: { member_export: Record<'roles' | 'records' | 'actions', Record<string, string>> } } };
    const { roles, records, actions } = catalogue.platform.support.member_export;
    expect(Object.keys(roles).sort()).toEqual(Object.values(MEMBERSHIP_ROLE).sort());
    expect(Object.keys(records).sort()).toEqual(Object.values(CHANGED_RECORD).sort());
    expect(Object.keys(actions).sort()).toEqual(Object.values(CHANGE_ACTION).sort());
  });
});
