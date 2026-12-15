import { createFormatter } from 'use-intl/core';
import { describe, expect, it } from 'vitest';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats } from '~/i18n';
import { instantOfLegalDay, legalToday } from './legal-day';

const format = createFormatter({ locale: CONSOLE_LOCALE, formats, timeZone: CONSOLE_TIME_ZONE });

describe('a legal day in the console (task 196; NFR-34)', () => {
  // An ordinary day, a year's two ends, and the two days Chișinău's clocks change.
  it.each([
    ['2026-12-14', '14 dec. 2026'],
    ['2026-01-01', '1 ian. 2026'],
    ['2026-12-31', '31 dec. 2026'],
    ['2026-03-29', '29 mar. 2026'],
    ['2026-10-25', '25 oct. 2026'],
  ])('prints %s as %s', (date, printed) => {
    expect(format.dateTime(instantOfLegalDay({ date, timezone: CONSOLE_TIME_ZONE }), 'short')).toBe(printed);
  });

  it('reads today on Chișinău’s calendar, which turns before UTC’s does', () => {
    expect(legalToday(new Date('2026-12-14T21:59:00Z'))).toBe('2026-12-14');
    expect(legalToday(new Date('2026-12-14T22:00:00Z'))).toBe('2026-12-15');
  });
});
