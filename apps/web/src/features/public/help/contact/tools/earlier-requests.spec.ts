import { describe, expect, it } from 'vitest';
import { changedDayOf } from './earlier-requests';

const at = (local: string): Date => new Date(local);

describe('S-34’s earlier requests, the day a change is named by (task 239)', () => {
  const now = at('2026-12-02T09:00:00+02:00');

  it.each([
    ['earlier today', '2026-12-02T00:10:00+02:00', 'today'],
    ['yesterday evening', '2026-12-01T23:50:00+02:00', 'yesterday'],
    ['the day before', '2026-11-30T12:00:00+02:00', 'earlier'],
  ])('%s', (_case, changedAt, day) => {
    expect(changedDayOf({ changedAt: at(changedAt), now })).toBe(day);
  });

  it('counts Chișinău’s calendar, not the server’s', () => {
    // 23:30 in UTC on 1 December is 01:30 on the 2nd in Chișinău — today there, though yesterday in UTC.
    expect(changedDayOf({ changedAt: at('2026-12-01T23:30:00Z'), now })).toBe('today');
  });
});
