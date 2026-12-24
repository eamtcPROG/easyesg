import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LOCALES, SOURCE_LOCALE, type Locale } from '@easyesg/i18n';
import { isCalendarDateParam } from '@api/contracts/notice-params';
import { NOTIFICATION_SPECIMEN } from '@api/contracts/notification-specimens';
import { paramsForLocale } from './notice-params';

/**
 * A notice's sentence that closes on a date does not end twice (21 Dec 2026).
 *
 * Russian's long date closes on an abbreviation — *30 апреля 2027 г.* — so a sentence whose wording adds its own full stop
 * after one reads *г..*, which twenty-one arms of three categories did in every mail and in the centre. **Read from the
 * catalogue's text rather than rendered**: a category's specimen fills one arm of a `select`, and the fault sat in the arms
 * no specimen reaches. The specimen says which values are dates; whether a locale's date ends in a full stop is asked of the
 * formatter the notices use, so the rule holds whichever locale's does.
 */
const CATALOGUES_ROOT = join(__dirname, '../../../../../../../packages/i18n/catalogues');

/** The day each category's date is written as here; any day ends the same way. */
const SOME_DAY = { calendarDate: '2027-04-30' };

const dateEndsInFullStop = (locale: Locale): boolean =>
  String(paramsForLocale({ params: { day: SOME_DAY }, locale, labelOf: () => null }).day).endsWith('.');

/** Every category with a date among its values, and those values' names. */
const DATED = Object.entries(NOTIFICATION_SPECIMEN)
  .map(([category, params]) => ({
    category,
    dates: Object.entries(params)
      .filter(([, value]) => isCalendarDateParam(value))
      .map(([name]) => name),
  }))
  .filter(({ dates }) => dates.length > 0);

/** Every string beneath a node, by its key. */
const wordsBeneath = (node: unknown, key: string): { readonly key: string; readonly text: string }[] =>
  typeof node === 'string'
    ? [{ key, text: node }]
    : Object.entries((node ?? {}) as Record<string, unknown>).flatMap(([part, child]) => wordsBeneath(child, `${key}.${part}`));

const wordingOf = (input: { readonly locale: Locale; readonly category: string }) => {
  const messages = JSON.parse(readFileSync(join(CATALOGUES_ROOT, `${input.locale}.json`), 'utf8')) as Record<string, unknown>;
  const key = `notification.${input.category}`;
  const node = key
    .split('.')
    .reduce<unknown>((parent, part) => (parent as Record<string, unknown> | undefined)?.[part], messages);
  return wordsBeneath(node, key);
};

describe('a notice that closes on a date', () => {
  // A rule that matches nothing passes: the categories are found, and so is the locale the rule is for.
  it('finds the dated categories, and that Russian’s date ends in a full stop where the source’s does not', () => {
    expect(DATED.map(({ category }) => category).sort()).toEqual([
      'advisor.relationship',
      'monitoring.relationship',
      'reporting.report_deadline',
    ]);
    expect(dateEndsInFullStop('ru')).toBe(true);
    expect(dateEndsInFullStop(SOURCE_LOCALE)).toBe(false);
  });

  it.each(LOCALES)('ends its sentence once in %s', (locale) => {
    const closed = dateEndsInFullStop(locale);
    const wrong = DATED.flatMap(({ category, dates }) =>
      wordingOf({ locale, category }).flatMap(({ key, text }) =>
        dates.filter((name) => closed && text.includes(`{${name}}.`)).map((name) => `${key} · {${name}}`),
      ),
    );

    expect(wrong).toEqual([]);
  });
});
