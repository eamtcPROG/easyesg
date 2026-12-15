import { RELATIONSHIP_NOTICE } from '@api/contracts/advisor-relationship-notice';
import { RELATIONSHIP_ACT } from './relationship-transition';
import { NOTICE_OF_ACT, SIDES_OF_NOTICE, dueLeadTime } from './relationship-notice';

const CHISINAU = 'Europe/Chisinau';
// 00:05 in Chișinău on 3 December, which is 22:05 UTC on the 2nd — the night's slot.
const NIGHT = new Date('2026-12-02T22:05:00.000Z');

describe('FR-203’s notices of a relationship (task 121.1)', () => {
  it('tells each act by its own notice', () => {
    expect(NOTICE_OF_ACT).toEqual({
      [RELATIONSHIP_ACT.GRANT]: 'granted',
      [RELATIONSHIP_ACT.CHANGE]: 'changed',
      [RELATIONSHIP_ACT.DECLINE]: 'declined',
      [RELATIONSHIP_ACT.REVOKE]: 'revoked',
      [RELATIONSHIP_ACT.END]: 'ended',
      [RELATIONSHIP_ACT.EXPIRE]: 'expired',
    });
  });

  it('reaches the side that did not act, and both sides of an expiry (182/154)', () => {
    expect(SIDES_OF_NOTICE).toEqual({
      [RELATIONSHIP_NOTICE.REQUESTED]: ['client'],
      [RELATIONSHIP_NOTICE.GRANTED]: ['firm'],
      [RELATIONSHIP_NOTICE.CHANGED]: ['firm'],
      [RELATIONSHIP_NOTICE.DECLINED]: ['firm'],
      [RELATIONSHIP_NOTICE.REVOKED]: ['firm'],
      [RELATIONSHIP_NOTICE.ENDED]: ['client'],
      [RELATIONSHIP_NOTICE.EXPIRING]: ['client', 'firm'],
      [RELATIONSHIP_NOTICE.EXPIRED]: ['client', 'firm'],
    });
  });

  describe('dueLeadTime', () => {
    const due = (date: string, timezone = CHISINAU) =>
      dueLeadTime({ expiresOn: { date, timezone }, asOf: NIGHT, leadTimesDays: [14, 1] });

    it('answers the lead time a last day falls at today, counted in the date’s own zone', () => {
      expect(due('2026-12-17')).toBe(14);
      expect(due('2026-12-04')).toBe(1);
    });

    it('answers nothing between the lead times, on the last day itself and after it', () => {
      expect(due('2026-12-16')).toBeNull();
      expect(due('2026-12-03')).toBeNull();
      expect(due('2026-12-02')).toBeNull();
    });

    it('reads today in the zone recorded with the date, not the night’s', () => {
      // At 22:05 UTC it is still the 2nd in UTC, so a UTC date two days on is two days away, not one.
      expect(due('2026-12-03', 'UTC')).toBe(1);
      expect(due('2026-12-04', 'UTC')).toBeNull();
    });
  });
});
