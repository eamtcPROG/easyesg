import { FakeEntitlement } from '@api/testing/fake-entitlement';
import type { AccessStore } from '../interfaces/access-store.interface';
import { ReadSeatConsumption } from './read-seat-consumption.use-case';

const ORGANIZATION = '01920000-0000-7000-8000-0000000000b1';

/** A store holding a fixed count. The list is not this use case's to read, and reading it fails. */
const storeHolding = (held: number): AccessStore => ({
  listAccess: () => Promise.reject(new Error('ReadSeatConsumption must not read the list')),
  countSeatsHeld: () => Promise.resolve(held),
});

describe('ReadSeatConsumption (tasks 142, 54.2)', () => {
  it('answers the plan ceiling and the seats held against it', async () => {
    const entitlement = new FakeEntitlement(10);

    await expect(
      new ReadSeatConsumption(storeHolding(4), entitlement).execute({ organizationId: ORGANIZATION }),
    ).resolves.toEqual({ allowance: 10, used: 4 });

    // Asked with the count, as the gates ask: the ceiling drawn is the one an invitation would meet.
    expect(entitlement.asked).toEqual([{ organizationId: ORGANIZATION, key: 'org.seats.max', held: 4 }]);
  });

  /** The null implementation's answer with billing off: no ceiling, and the count is the whole answer. */
  it('answers no allowance where the plan sets no ceiling, and still counts', async () => {
    await expect(
      new ReadSeatConsumption(storeHolding(4), new FakeEntitlement(null)).execute({ organizationId: ORGANIZATION }),
    ).resolves.toEqual({ used: 4 });
  });
});
