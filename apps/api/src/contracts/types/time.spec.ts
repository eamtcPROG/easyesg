import { calendarDateIn, calendarDaysAfter, calendarDaysBefore } from './time';

describe('calendarDateIn', () => {
  it('answers the day the instant falls on in the zone asked, not in UTC', () => {
    // 22:30 UTC on 31 December is already 1 January in Chișinău (UTC+2) and still 31 December in New York.
    const instant = new Date('2026-12-31T22:30:00Z');
    expect(calendarDateIn({ instant, timezone: 'Europe/Chisinau' })).toBe('2027-01-01');
    expect(calendarDateIn({ instant, timezone: 'UTC' })).toBe('2026-12-31');
    expect(calendarDateIn({ instant, timezone: 'America/New_York' })).toBe('2026-12-31');
  });

  it('zero-pads the month and the day', () => {
    expect(calendarDateIn({ instant: new Date('2026-03-05T12:00:00Z'), timezone: 'UTC' })).toBe('2026-03-05');
  });
});

describe('calendarDaysBefore', () => {
  it('counts back across a month, a year and Chișinău’s spring-forward night alike', () => {
    expect(calendarDaysBefore({ date: '2026-12-01', days: 29 })).toBe('2026-11-02');
    expect(calendarDaysBefore({ date: '2027-01-05', days: 10 })).toBe('2026-12-26');
    expect(calendarDaysBefore({ date: '2026-03-30', days: 1 })).toBe('2026-03-29');
    expect(calendarDaysBefore({ date: '2026-03-01', days: 0 })).toBe('2026-03-01');
  });
});

describe('calendarDaysAfter', () => {
  it('counts calendar days across a month, a leap day and a clock change', () => {
    expect(calendarDaysAfter({ date: '2026-12-05', days: 30 })).toBe('2027-01-04');
    expect(calendarDaysAfter({ date: '2028-02-10', days: 30 })).toBe('2028-03-11');
    expect(calendarDaysAfter({ date: '2026-03-28', days: 2 })).toBe('2026-03-30');
  });
});
