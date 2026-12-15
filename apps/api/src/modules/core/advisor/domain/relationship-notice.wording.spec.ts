import { LOCALES } from '@easyesg/i18n';
import { initialiseCatalogue, translate } from '@api/app/messages/catalogue';
import {
  RELATIONSHIP_LAST_DAY,
  RELATIONSHIP_NOTICE,
  RELATIONSHIP_NOTICE_SIDE,
  type RelationshipNotice,
  type RelationshipNoticeSide,
} from '@api/contracts/advisor-relationship-notice';
import { NOTIFICATION_CATEGORY } from '@api/contracts/notification.port';

/**
 * The advisor relationship notices' words (task 121.1), read from the real catalogue in every language.
 *
 * **Each notice is an arm of one ICU `select` on `notice`**, whose spellings are `RELATIONSHIP_NOTICE`'s — two copies of
 * one vocabulary, which this binds. The last notice is the select's `other` arm, so a member misspelled or added without
 * an arm renders silently as *access has ended*: the only thing that can see it is that two notices read alike.
 */
const category = `notification.${NOTIFICATION_CATEGORY.ADVISOR_RELATIONSHIP}`;
const KEYS = ['in_app.title', 'email.subject', 'email.heading'] as const;

const words = (input: { readonly locale: (typeof LOCALES)[number]; readonly notice: RelationshipNotice; readonly side: RelationshipNoticeSide; readonly key: string }) =>
  translate(input.locale, `${category}.${input.key}`, {
    notice: input.notice,
    side: input.side,
    firmName: 'Consult SRL',
    clientName: 'Brutăria Lina',
    hasLastDay: RELATIONSHIP_LAST_DAY.YES,
    lastDay: '31 mai 2027',
    daysRemaining: 14,
  });

describe('the advisor relationship notices’ words (task 121.1)', () => {
  beforeAll(async () => {
    await initialiseCatalogue();
  });

  describe.each(LOCALES)('in %s', (locale) => {
    it.each(KEYS)('words each notice’s %s apart from every other, for each side', (key) => {
      for (const side of Object.values(RELATIONSHIP_NOTICE_SIDE)) {
        const rendered = Object.values(RELATIONSHIP_NOTICE).map((notice) => words({ locale, notice, side, key }));
        expect(rendered.every((text) => text !== undefined && text.length > 0 && !/[{}]/u.test(text))).toBe(true);
        expect(new Set(rendered).size).toBe(Object.values(RELATIONSHIP_NOTICE).length);
      }
    });
  });
});
