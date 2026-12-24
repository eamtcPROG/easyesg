import { APPEARANCE } from '@api/modules/identity/account/models/account.model';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { CHANGED_RECORD, CHANGE_ACTION, type MemberData } from '../models/member-export.model';

/** A person who left one organization, works in another, and changed something in a third since deleted (task 198). */
export const MEMBER: MemberData = {
  profile: {
    email: 'ana@exemplu.md',
    givenName: 'Ana',
    familyName: 'Rusu',
    jobTitle: 'Contabil',
    phone: null,
    locale: 'ru',
    emailLocale: 'ro',
    exportLocale: 'en',
    appearance: APPEARANCE.DARK,
    registeredAt: new Date('2026-09-01T07:00:00Z'),
    emailConfirmedAt: new Date('2026-09-01T07:05:12Z'),
  },
  memberships: [
    {
      organizationName: 'Alfa SRL',
      role: MEMBERSHIP_ROLE.EDITOR,
      from: new Date('2026-09-02T08:11:40Z'),
      until: new Date('2026-11-30T16:00:00Z'),
    },
    {
      organizationName: 'Beta SRL',
      role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
      from: new Date('2026-12-01T09:00:00Z'),
      until: null,
    },
  ],
  changes: [
    {
      at: new Date('2026-10-05T13:20:08Z'),
      organizationName: 'Alfa SRL',
      record: CHANGED_RECORD.REPORT_ANSWER,
      action: CHANGE_ACTION.CHANGED,
    },
    {
      at: new Date('2026-10-06T10:00:00Z'),
      organizationName: null,
      record: CHANGED_RECORD.SITE,
      action: CHANGE_ACTION.REMOVED,
    },
  ],
};
