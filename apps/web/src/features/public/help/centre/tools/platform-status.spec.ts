import { MAINTENANCE_PHASE, maintenancePhaseOf } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { PUBLISHED_DAY, publishedDayOf } from './platform-status';

describe('the platform status card’s time', () => {
  it('calls a publication today by Chișinău’s calendar, not UTC’s', () => {
    // 23:30 UTC on 22 August is 02:30 on the 23rd in Chișinău (UTC+3 in summer).
    const now = new Date('2026-08-23T09:00:00Z');
    expect(publishedDayOf({ publishedAt: new Date('2026-08-22T23:30:00Z'), now })).toBe(PUBLISHED_DAY.TODAY);
    expect(publishedDayOf({ publishedAt: new Date('2026-08-22T20:30:00Z'), now })).toBe(PUBLISHED_DAY.EARLIER);
  });

  it('calls a window under way from its start', () => {
    const startsAt = new Date('2026-08-22T23:00:00Z');
    expect(maintenancePhaseOf({ startsAt, now: new Date('2026-08-22T22:59:59Z') })).toBe(MAINTENANCE_PHASE.PLANNED);
    expect(maintenancePhaseOf({ startsAt, now: startsAt })).toBe(MAINTENANCE_PHASE.UNDER_WAY);
  });
});
