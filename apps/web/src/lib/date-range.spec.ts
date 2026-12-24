import type { Locale } from '@easyesg/i18n';
import { createFormatter } from 'next-intl';
import { describe, expect, it } from 'vitest';
import { formats } from '@/i18n/formats';
import { calendarDayOf } from './legal-date';
import { dateRange } from './date-range';

/** The range as Chromium writes it, whose dash stands between ordinary spaces in every language the app speaks. */
const WRITTEN: readonly { readonly locale: Locale; readonly written: string }[] = [
  { locale: 'ro', written: '1 ian. – 31 dec. 2025' },
  { locale: 'en', written: 'Jan 1 – Dec 31, 2025' },
  { locale: 'ru', written: '1 янв. – 31 дек. 2025 г.' },
];

describe('dateRange (task 288)', () => {
  it.each(WRITTEN)('writes the same characters the browser will, in $locale', ({ locale, written }) => {
    const format = createFormatter({ locale, formats, timeZone: 'America/Los_Angeles' });

    expect(
      dateRange({ format, from: calendarDayOf('2025-01-01'), to: calendarDayOf('2025-12-31'), as: 'calendarShort' }),
    ).toBe(written);
  });

  it('is given a range whose spaces are ICU’s thin ones, which is what makes the case above a case', () => {
    const format = createFormatter({ locale: 'ro', formats, timeZone: 'UTC' });

    expect(format.dateTimeRange(calendarDayOf('2025-01-01'), calendarDayOf('2025-12-31'), 'calendarShort')).toContain(
      '\u2009',
    );
  });
});
