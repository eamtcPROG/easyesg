import { FakeRelationshipExpiryDirectory } from '../testing/advisor.fakes';
import { ExpireRelationships } from './expire-relationships.use-case';

const CHISINAU = 'Europe/Chisinau';

describe('ExpireRelationships (task 116.3)', () => {
  it('expires what ran out before the night’s slot, and nothing whose last day is still running', async () => {
    const directory = new FakeRelationshipExpiryDirectory([
      { id: 'ran-out', expiresOn: { date: '2026-12-02', timezone: CHISINAU } },
      { id: 'last-day-today', expiresOn: { date: '2026-12-03', timezone: CHISINAU } },
    ]);
    // 00:05 in Chișinău on 3 December, which is 22:05 UTC on the 2nd.
    const expired = await new ExpireRelationships(directory).execute({ asOf: new Date('2026-12-02T22:05:00.000Z') });
    expect(expired).toBe(1);
    expect(directory.expired).toEqual(['ran-out']);
  });

  it('reads each date in its own zone', async () => {
    const directory = new FakeRelationshipExpiryDirectory([
      { id: 'utc', expiresOn: { date: '2026-12-02', timezone: 'UTC' } },
    ]);
    // Chișinău's slot falls before UTC's midnight, so a grant dated in UTC is not yet over.
    await new ExpireRelationships(directory).execute({ asOf: new Date('2026-12-02T22:05:00.000Z') });
    expect(directory.expired).toEqual([]);
  });

  it('touches nothing where nothing is due', async () => {
    const directory = new FakeRelationshipExpiryDirectory([]);
    await expect(new ExpireRelationships(directory).execute({ asOf: new Date() })).resolves.toBe(0);
  });
});
