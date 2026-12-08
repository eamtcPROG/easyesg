import { LOCALES } from '@easyesg/i18n';
import { initialiseCatalogue, translate } from '@api/app/messages/catalogue';
import {
  MONITORING_NOTE,
  MONITORING_NOTICE,
  MONITORING_NOTICE_SIDE,
  MONITORING_SCOPE_WORD,
  type MonitoringNoticeParams,
} from '@api/contracts/monitoring-notice';
import { NOTIFICATION_CATEGORY } from '@api/contracts/notification.port';

/**
 * FR-228's notices' words (task 251.1), read from the real catalogue in every language — the advisor's
 * `relationship-notice.wording.spec.ts` for the monitor.
 *
 * **Each notice is an arm of one ICU `select` on `notice`**, whose spellings are `MONITORING_NOTICE`'s — two copies of one
 * vocabulary, which this binds. The reminder is the select's `other` arm, so a member misspelled or added without an arm
 * renders silently as a reminder: the only thing that can see it is that two notices read alike. The `scope` and
 * `hasNote` selects are bound the same way, by rendering both of their arms apart.
 */
const category = `notification.${NOTIFICATION_CATEGORY.MONITORING_RELATIONSHIP}`;
const KEYS = ['in_app.title', 'email.subject', 'email.heading', 'email.intro'] as const;
const NOTICES = Object.values(MONITORING_NOTICE);

const words = (input: {
  readonly locale: (typeof LOCALES)[number];
  readonly key: string;
  readonly params: Partial<MonitoringNoticeParams>;
}) =>
  translate(input.locale, `${category}.${input.key}`, {
    notice: MONITORING_NOTICE.REPORT_REQUESTED,
    side: MONITORING_NOTICE_SIDE.CLIENT,
    monitorName: 'Banca Verde',
    clientName: 'Brutăria Lina',
    fiscalYear: '2026',
    scope: MONITORING_SCOPE_WORD.BASIC,
    dueDate: '31 mai 2027',
    hasNote: MONITORING_NOTE.NO,
    note: '',
    daysRemaining: 14,
    ...input.params,
  });

const isWords = (text: string | undefined): boolean => text !== undefined && text.length > 0 && !/[{}]/u.test(text);

describe('FR-228’s notices’ words (task 251.1)', () => {
  beforeAll(async () => {
    await initialiseCatalogue();
  });

  describe.each(LOCALES)('in %s', (locale) => {
    it.each(KEYS)('words each notice’s %s apart from every other, for each side', (key) => {
      for (const side of Object.values(MONITORING_NOTICE_SIDE)) {
        const rendered = NOTICES.map((notice) => words({ locale, key, params: { notice, side } }));
        expect(rendered.every(isWords)).toBe(true);
        expect(new Set(rendered).size).toBe(NOTICES.length);
      }
    });

    it('words an ending, an expiring and an expired grant apart for the client and the monitor', () => {
      for (const notice of [MONITORING_NOTICE.ENDED, MONITORING_NOTICE.EXPIRING, MONITORING_NOTICE.EXPIRED]) {
        const [client, monitor] = Object.values(MONITORING_NOTICE_SIDE).map((side) =>
          words({ locale, key: 'in_app.title', params: { notice, side } }),
        );
        expect(client).not.toBe(monitor);
      }
    });

    it('words a Comprehensive request apart from a Basic one', () => {
      const [basic, comprehensive] = Object.values(MONITORING_SCOPE_WORD).map((scope) =>
        words({ locale, key: 'email.intro', params: { scope } }),
      );
      expect(basic).not.toBe(comprehensive);
    });

    it('carries a reminder’s note where one was written, and the days left on an expiring notice', () => {
      const reminder = { notice: MONITORING_NOTICE.REMINDER, hasNote: MONITORING_NOTE.YES, note: 'Vă rugăm până vineri.' };
      expect(words({ locale, key: 'in_app.body', params: reminder })).toContain('Vă rugăm până vineri.');
      const [one, fourteen] = [1, 14].map((daysRemaining) =>
        words({ locale, key: 'in_app.title', params: { notice: MONITORING_NOTICE.EXPIRING, daysRemaining } }),
      );
      expect(fourteen).toContain('14');
      expect(one).not.toBe(fourteen);
    });
  });
});
