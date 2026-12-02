import { describe, expect, it } from 'vitest';
import { countdownOf, minutesLeft } from './countdown';

const MINUTE = 60 * 1000;
const expiresAt = 1_000 * MINUTE;

describe('the grant countdown (task 67.9)', () => {
  it('reads a fresh grant as 60 minutes, and a part minute as the whole one it is in', () => {
    expect(minutesLeft({ expiresAt, now: expiresAt - 60 * MINUTE })).toBe(60);
    expect(minutesLeft({ expiresAt, now: expiresAt - 59 * MINUTE - 1 })).toBe(60);
    expect(minutesLeft({ expiresAt, now: expiresAt - 59 * MINUTE })).toBe(59);
  });

  it('keeps the last minute at 1 while the grant still admits a read, and never goes below 0', () => {
    expect(minutesLeft({ expiresAt, now: expiresAt - 1 })).toBe(1);
    expect(minutesLeft({ expiresAt, now: expiresAt })).toBe(0);
    expect(minutesLeft({ expiresAt, now: expiresAt + 5 * MINUTE })).toBe(0);
  });

  it('counts a grant given with a request in hours past two, and in minutes from there (task 238)', () => {
    expect(countdownOf({ expiresAt, now: expiresAt - 24 * 60 * MINUTE })).toEqual({ unit: 'hours', value: 24 });
    expect(countdownOf({ expiresAt, now: expiresAt - 121 * MINUTE })).toEqual({ unit: 'hours', value: 3 });
    expect(countdownOf({ expiresAt, now: expiresAt - 120 * MINUTE })).toEqual({ unit: 'minutes', value: 120 });
    expect(countdownOf({ expiresAt, now: expiresAt - 60 * MINUTE })).toEqual({ unit: 'minutes', value: 60 });
  });
});
