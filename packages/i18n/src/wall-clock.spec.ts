import { describe, expect, it } from 'vitest';
import { instantOfWallClock, wallClockOf } from './wall-clock.js';

const CHISINAU = 'Europe/Chisinau';

describe('a wall clock in a zone', () => {
  it('names the instant in summer and in winter, Chișinău being UTC+3 and UTC+2', () => {
    expect(instantOfWallClock({ day: '2026-08-23', minutes: 2 * 60, timeZone: CHISINAU }).toISOString()).toBe(
      '2026-08-22T23:00:00.000Z',
    );
    expect(instantOfWallClock({ day: '2026-12-01', minutes: 9 * 60, timeZone: CHISINAU }).toISOString()).toBe(
      '2026-12-01T07:00:00.000Z',
    );
  });

  it('crosses a clock change from a guess on the other side of it', () => {
    // Chișinău moves to summer time at 03:00 on 29 March 2026 (01:00 UTC); 04:30 that morning is already UTC+3.
    expect(instantOfWallClock({ day: '2026-03-29', minutes: 4 * 60 + 30, timeZone: CHISINAU }).toISOString()).toBe(
      '2026-03-29T01:30:00.000Z',
    );
    // 03:30 never shows on that clock; it names the instant an hour on.
    expect(instantOfWallClock({ day: '2026-03-29', minutes: 3 * 60 + 30, timeZone: CHISINAU }).toISOString()).toBe(
      '2026-03-29T01:30:00.000Z',
    );
  });

  it('reads an instant back as the wall clock that names it', () => {
    const instant = new Date('2026-08-22T23:00:00Z');
    expect(wallClockOf({ instant, timeZone: CHISINAU })).toEqual({ day: '2026-08-23', minutes: 120 });
    expect(instantOfWallClock({ ...wallClockOf({ instant, timeZone: CHISINAU }), timeZone: CHISINAU })).toEqual(instant);
  });

  it('takes the next midnight as minute 1,440', () => {
    expect(instantOfWallClock({ day: '2026-12-01', minutes: 1440, timeZone: CHISINAU })).toEqual(
      instantOfWallClock({ day: '2026-12-02', minutes: 0, timeZone: CHISINAU }),
    );
  });
});
