import { NOTIFICATION_CATEGORY } from '@api/contracts/notification.port';
import { ORGANIZATION_TYPE } from '@api/modules/core/organization/models/organization.model';
import type { NotificationCadences } from '@api/contracts/notification-cadence.port';
import { FakeRelationshipExpiryDirectory, anExpiringRelationship } from '../testing/advisor.fakes';
import { ExpireRelationships } from './expire-relationships.use-case';

const CHISINAU = 'Europe/Chisinau';
// 00:05 in Chișinău on 3 December, which is 22:05 UTC on the 2nd.
const NIGHT = new Date('2026-12-02T22:05:00.000Z');

/**
 * Each category's lead times as configuration answers them, or none where it cannot be read — every category the same
 * unless `byCategory` names it.
 */
const cadences = (
  leadTimesDays: readonly number[] | null = [14, 1],
  byCategory: Readonly<Record<string, readonly number[] | null>> = {},
) => {
  const asked: string[] = [];
  const port: NotificationCadences = {
    repeatIntervalDays: () => null,
    leadTimesDays: ({ categoryKey }) => {
      asked.push(categoryKey);
      return categoryKey in byCategory ? (byCategory[categoryKey] ?? null) : leadTimesDays;
    },
  };
  return { port, asked };
};

describe('ExpireRelationships (task 116.3, 121.1)', () => {
  it('expires what ran out before the night’s slot, and nothing whose last day is still running', async () => {
    const directory = new FakeRelationshipExpiryDirectory([
      anExpiringRelationship('ran-out', { date: '2026-12-02', timezone: CHISINAU }),
      anExpiringRelationship('last-day-today', { date: '2026-12-03', timezone: CHISINAU }),
    ]);
    const night = await new ExpireRelationships(directory, cadences().port).execute({ asOf: NIGHT });
    expect(night.expired).toBe(1);
    expect(directory.expired).toEqual(['ran-out']);
  });

  it('expires a monitoring relationship past its last day too, and announces its own category’s lead times before it (tasks 246.1, 251.1)', async () => {
    const directory = new FakeRelationshipExpiryDirectory([
      anExpiringRelationship('monitor-ran-out', { date: '2026-12-02', timezone: CHISINAU }, ORGANIZATION_TYPE.MONITOR),
      anExpiringRelationship('monitor-week', { date: '2026-12-10', timezone: CHISINAU }, ORGANIZATION_TYPE.MONITOR),
      anExpiringRelationship('advisor-week', { date: '2026-12-10', timezone: CHISINAU }),
    ]);
    // Seven days is the monitoring category's lead time alone: the advisor's is not read for a monitor, nor the reverse.
    const { port } = cadences([14, 1], { [NOTIFICATION_CATEGORY.MONITORING_RELATIONSHIP]: [7] });
    const night = await new ExpireRelationships(directory, port).execute({ asOf: NIGHT });
    expect(night).toEqual({ expired: 1, announcedExpiring: 1 });
    expect(directory.expired).toEqual(['monitor-ran-out']);
    expect([...directory.expiring.values()].map((n) => [n.relationship.id, n.daysRemaining])).toEqual([['monitor-week', 7]]);
  });

  it('reads each date in its own zone', async () => {
    const directory = new FakeRelationshipExpiryDirectory([
      anExpiringRelationship('utc', { date: '2026-12-02', timezone: 'UTC' }),
    ]);
    // Chișinău's slot falls before UTC's midnight, so a grant dated in UTC is not yet over.
    await new ExpireRelationships(directory, cadences().port).execute({ asOf: NIGHT });
    expect(directory.expired).toEqual([]);
  });

  it('touches nothing where nothing is due', async () => {
    const directory = new FakeRelationshipExpiryDirectory([]);
    await expect(new ExpireRelationships(directory, cadences().port).execute({ asOf: NIGHT })).resolves.toEqual({
      expired: 0,
      announcedExpiring: 0,
    });
  });

  it('announces a last day falling at each of the category’s lead times, and at no other', async () => {
    const directory = new FakeRelationshipExpiryDirectory([
      anExpiringRelationship('fortnight', { date: '2026-12-17', timezone: CHISINAU }),
      anExpiringRelationship('tomorrow', { date: '2026-12-04', timezone: CHISINAU }),
      anExpiringRelationship('thirteen-days', { date: '2026-12-16', timezone: CHISINAU }),
      anExpiringRelationship('today', { date: '2026-12-03', timezone: CHISINAU }),
    ]);
    const { port, asked } = cadences();
    const night = await new ExpireRelationships(directory, port).execute({ asOf: NIGHT });
    expect(new Set(asked)).toEqual(new Set([NOTIFICATION_CATEGORY.ADVISOR_RELATIONSHIP]));
    expect(night.announcedExpiring).toBe(2);
    expect([...directory.expiring.values()].map((n) => [n.relationship.id, n.daysRemaining])).toEqual([
      ['fortnight', 14],
      ['tomorrow', 1],
    ]);
  });

  it('announces each expiring notice once, however often the night runs', async () => {
    const directory = new FakeRelationshipExpiryDirectory([
      anExpiringRelationship('fortnight', { date: '2026-12-17', timezone: CHISINAU }),
    ]);
    const expire = new ExpireRelationships(directory, cadences().port);
    await expire.execute({ asOf: NIGHT });
    await expect(expire.execute({ asOf: NIGHT })).resolves.toEqual({ expired: 0, announcedExpiring: 0 });
    expect(directory.expiring.size).toBe(1);
  });

  it('announces no expiring notice for a relationship it expires', async () => {
    const directory = new FakeRelationshipExpiryDirectory([
      anExpiringRelationship('ran-out', { date: '2026-12-02', timezone: CHISINAU }),
    ]);
    // A lead time of −1 would name yesterday's last day: the expiry tells it, never an expiring notice.
    await new ExpireRelationships(directory, cadences([-1, 0]).port).execute({ asOf: NIGHT });
    expect(directory.expiring.size).toBe(0);
  });

  it('still expires what ran out where the lead times cannot be read', async () => {
    const directory = new FakeRelationshipExpiryDirectory([
      anExpiringRelationship('ran-out', { date: '2026-12-02', timezone: CHISINAU }),
      anExpiringRelationship('fortnight', { date: '2026-12-17', timezone: CHISINAU }),
    ]);
    await expect(new ExpireRelationships(directory, cadences(null).port).execute({ asOf: NIGHT })).resolves.toEqual({
      expired: 1,
      announcedExpiring: 0,
    });
  });
});
