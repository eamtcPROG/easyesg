import { accessEndsAt, hasExpired, isBeforeToday, isEnterable } from './relationship-expiry';

describe('a grant’s expiry, one definition (182/142)', () => {
  const ON_THE_30TH = { date: '2026-12-30', timezone: 'Europe/Chisinau' };

  it('ends access at the start of the day after the date, on the zone’s own clock', () => {
    // Chișinău is UTC+2 in December, so its midnight of the 31st is 22:00 UTC on the 30th.
    expect(accessEndsAt(ON_THE_30TH).toISOString()).toBe('2026-12-30T22:00:00.000Z');
  });

  it('counts the last day in, and nothing after it', () => {
    expect(hasExpired({ expiresOn: ON_THE_30TH, now: new Date('2026-12-30T21:59:59.999Z') })).toBe(false);
    expect(hasExpired({ expiresOn: ON_THE_30TH, now: new Date('2026-12-30T22:00:00.000Z') })).toBe(true);
  });

  it('reads the zone recorded with the date, not Chișinău’s', () => {
    expect(accessEndsAt({ date: '2026-12-30', timezone: 'UTC' }).toISOString()).toBe('2026-12-31T00:00:00.000Z');
  });

  it('crosses a clock change by the wall clock, not by twenty-four hours', () => {
    // Chișinău moves to summer time on 29 March 2026; the midnight after the 29th is 21:00 UTC.
    expect(accessEndsAt({ date: '2026-03-29', timezone: 'Europe/Chisinau' }).toISOString()).toBe(
      '2026-03-29T21:00:00.000Z',
    );
  });

  it('never ends a grant with no date', () => {
    expect(hasExpired({ expiresOn: null, now: new Date('2099-01-01T00:00:00Z') })).toBe(false);
  });

  it('refuses a date before today in its zone and admits today', () => {
    // 23:30 UTC on the 30th is already the 31st in Chișinău.
    const now = new Date('2026-12-30T23:30:00Z');
    expect(isBeforeToday({ expiresOn: ON_THE_30TH, now })).toBe(true);
    expect(isBeforeToday({ expiresOn: { date: '2026-12-31', timezone: 'Europe/Chisinau' }, now })).toBe(false);
    expect(isBeforeToday({ expiresOn: { date: '2026-12-30', timezone: 'UTC' }, now })).toBe(false);
  });

  it('enters only an active relationship whose date has not run out', () => {
    const now = new Date('2026-12-30T12:00:00Z');
    expect(isEnterable({ relationship: { state: 'active', expiresOn: ON_THE_30TH }, now })).toBe(true);
    expect(isEnterable({ relationship: { state: 'active', expiresOn: null }, now })).toBe(true);
    expect(
      isEnterable({ relationship: { state: 'active', expiresOn: ON_THE_30TH }, now: new Date('2026-12-31T00:00:00Z') }),
    ).toBe(false);
    for (const state of ['pending', 'revoked', 'expired', 'declined', 'ended'] as const) {
      expect(isEnterable({ relationship: { state, expiresOn: null }, now })).toBe(false);
    }
  });
});
