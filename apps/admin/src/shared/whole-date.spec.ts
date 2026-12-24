import { describe, expect, it } from 'vitest';
import { dayWithMonth, wholeDate } from './whole-date';

describe('wholeDate', () => {
  it('joins the date and leaves the break before the time', () => {
    expect(wholeDate('22 dec. 2026, 20:01')).toBe('22\u00a0dec.\u00a02026, 20:01');
  });

  it('joins the whole of a date that has no time', () => {
    expect(wholeDate('22 dec. 2026')).toBe('22\u00a0dec.\u00a02026');
  });
});

describe('dayWithMonth', () => {
  it('leaves the break before the year', () => {
    expect(dayWithMonth('22 dec. 2026')).toBe('22\u00a0dec. 2026');
  });
});
