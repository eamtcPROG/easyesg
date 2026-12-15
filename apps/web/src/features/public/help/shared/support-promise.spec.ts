import { describe, expect, it } from 'vitest';
import { REPLY_DAY, REPLY_UNIT, replyDayOf, replyWithinOf, weekdayKeyOf, weekdayRunsOf } from './support-promise';

describe('the parts of support’s promise (task 228)', () => {
  it.each([
    [[1, 2, 3, 4, 5], [{ from: 1, to: 5 }]],
    [[1, 3, 5], [{ from: 1, to: 1 }, { from: 3, to: 3 }, { from: 5, to: 5 }]],
    [[1, 2, 4, 5, 6], [{ from: 1, to: 2 }, { from: 4, to: 6 }]],
    [[7], [{ from: 7, to: 7 }]],
  ])('reads %j as runs of consecutive days', (days, runs) => {
    expect(weekdayRunsOf(days)).toEqual(runs);
  });

  it.each([
    [9, '09:00', '18:00', { unit: REPLY_UNIT.DAY, count: 1 }],
    [18, '09:00', '18:00', { unit: REPLY_UNIT.DAY, count: 2 }],
    [4, '09:00', '18:00', { unit: REPLY_UNIT.HOUR, count: 4 }],
    [9, '09:00', '17:00', { unit: REPLY_UNIT.HOUR, count: 9 }],
    // A day of eight and a half hours: seventeen hours are two of them.
    [17, '09:00', '17:30', { unit: REPLY_UNIT.DAY, count: 2 }],
  ])('words %i working hours over %s–%s as %j', (replyWithinHours, opensAt, closesAt, within) => {
    expect(replyWithinOf({ replyWithinHours, opensAt, closesAt })).toEqual(within);
  });

  describe('which day the reply falls on, in Chișinău', () => {
    const now = new Date('2026-07-17T15:04:00+03:00'); // a Friday afternoon

    it.each([
      ['later the same day', '2026-07-17T18:00:00+03:00', REPLY_DAY.TODAY],
      ['the next morning', '2026-07-18T10:00:00+03:00', REPLY_DAY.TOMORROW],
      ['Monday', '2026-07-20T16:00:00+03:00', REPLY_DAY.WEEK],
      ['the Thursday after', '2026-07-23T16:00:00+03:00', REPLY_DAY.WEEK],
      ['a week on', '2026-07-24T16:00:00+03:00', REPLY_DAY.LATER],
    ])('%s', (_case, by, day) => {
      expect(replyDayOf({ by: new Date(by), now })).toBe(day);
    });

    it('counts the day in Chișinău, not in UTC', () => {
      // 00:30 on Saturday in Chișinău is still Friday in UTC.
      expect(replyDayOf({ by: new Date('2026-07-18T00:30:00+03:00'), now })).toBe(REPLY_DAY.TOMORROW);
      expect(replyDayOf({ by: new Date('2026-07-17T23:30:00+03:00'), now })).toBe(REPLY_DAY.TODAY);
    });
  });

  it('keys the weekday in Chișinău', () => {
    expect(weekdayKeyOf(new Date('2026-07-20T16:00:00+03:00'))).toBe('mon');
    expect(weekdayKeyOf(new Date('2026-07-19T23:30:00+03:00'))).toBe('sun');
    // Monday 00:30 in Chișinău, Sunday in UTC.
    expect(weekdayKeyOf(new Date('2026-07-20T00:30:00+03:00'))).toBe('mon');
  });
});
