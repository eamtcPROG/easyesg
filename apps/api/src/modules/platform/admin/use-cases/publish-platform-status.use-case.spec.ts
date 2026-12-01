import { PLATFORM_STATE, PLATFORM_STATUS_FAULT } from '@api/modules/platform/support/domain/platform-status';
import {
  PlatformStatusChangedError,
  PlatformStatusInvalidError,
  PlatformStatusUnchangedError,
} from '../errors/platform-status.errors';
import type { PlatformStatusPublicationRequest, PlatformStatusStore } from '../interfaces/platform-status-store.interface';
import type { StoredPlatformStatus } from '../models/platform-status.model';
import { PublishPlatformStatus } from './publish-platform-status.use-case';

const NOW = new Date('2026-08-20T10:00:00Z');

/** The slot as the store adapter treats it: a publication against another revision is refused, and nothing is written. */
class FakePlatformStatusStore implements PlatformStatusStore {
  readonly published: PlatformStatusPublicationRequest[] = [];

  constructor(public stored: StoredPlatformStatus) {}

  read(): Promise<StoredPlatformStatus> {
    return Promise.resolve(this.stored);
  }

  publish(request: PlatformStatusPublicationRequest) {
    if (request.expectedRevision !== this.stored.revision) return Promise.reject(new PlatformStatusChangedError());
    this.published.push(request);
    const revision = this.stored.revision + 1;
    this.stored = { status: request.status, revision, changedByEmail: 'ops@example.md', changedAt: NOW };
    return Promise.resolve({ id: `version-${revision}`, revision });
  }
}

const seeded = (): FakePlatformStatusStore =>
  new FakePlatformStatusStore({
    status: { state: PLATFORM_STATE.OPERATIONAL, messages: {}, maintenance: null },
    revision: 1,
    changedByEmail: null,
    changedAt: NOW,
  });

const window = { startsAt: new Date('2026-08-22T23:00:00Z'), endsAt: new Date('2026-08-23T01:00:00Z') };

describe('PublishPlatformStatus', () => {
  it('publishes a status with its messages trimmed, against the revision read', async () => {
    const store = seeded();
    const publication = await new PublishPlatformStatus(store, () => NOW).execute({
      state: PLATFORM_STATE.DEGRADED,
      messages: { ro: '  Exporturile întârzie. ', en: ' ', ru: 'Экспорт задерживается.' },
      maintenance: window,
      revision: 1,
      operatorId: 'operator-1',
    });
    expect(publication).toEqual({ id: 'version-2', revision: 2 });
    expect(store.published).toEqual([
      {
        status: {
          state: PLATFORM_STATE.DEGRADED,
          messages: { ro: 'Exporturile întârzie.', ru: 'Экспорт задерживается.' },
          maintenance: window,
        },
        expectedRevision: 1,
        operatorId: 'operator-1',
      },
    ]);
  });

  it.each([
    ['a message with no Romanian', { messages: { en: 'Slow.' } }, PLATFORM_STATUS_FAULT.MESSAGE_SOURCE_MISSING],
    ['a window ending before it starts', { maintenance: { startsAt: window.endsAt, endsAt: window.startsAt } }, PLATFORM_STATUS_FAULT.MAINTENANCE_ORDER],
    [
      'a window already over',
      { maintenance: { startsAt: new Date('2026-08-19T00:00:00Z'), endsAt: NOW } },
      PLATFORM_STATUS_FAULT.MAINTENANCE_OVER,
    ],
    ['a state the card does not say', { state: 'maintenance' }, PLATFORM_STATUS_FAULT.STATE_UNKNOWN],
  ])('refuses %s and publishes nothing', async (_case, change, fault) => {
    const store = seeded();
    const publishing = new PublishPlatformStatus(store, () => NOW).execute({
      state: PLATFORM_STATE.OUTAGE,
      messages: {},
      maintenance: null,
      revision: 1,
      operatorId: 'operator-1',
      ...(change as object),
    });
    await expect(publishing).rejects.toBeInstanceOf(PlatformStatusInvalidError);
    await expect(publishing).rejects.toMatchObject({ extensions: { fault } });
    expect(store.published).toEqual([]);
  });

  it('refuses a publication saying what is in force', async () => {
    const store = seeded();
    await expect(
      new PublishPlatformStatus(store, () => NOW).execute({
        state: PLATFORM_STATE.OPERATIONAL,
        messages: { ro: '   ' },
        maintenance: null,
        revision: 1,
        operatorId: 'operator-1',
      }),
    ).rejects.toBeInstanceOf(PlatformStatusUnchangedError);
    expect(store.published).toEqual([]);
  });

  it('publishes over a slot holding nothing readable', async () => {
    const store = new FakePlatformStatusStore({ status: null, revision: 3, changedByEmail: null, changedAt: null });
    await expect(
      new PublishPlatformStatus(store, () => NOW).execute({
        state: PLATFORM_STATE.OPERATIONAL,
        messages: {},
        maintenance: null,
        revision: 3,
        operatorId: 'operator-1',
      }),
    ).resolves.toEqual({ id: 'version-4', revision: 4 });
  });

  it('leaves the stale revision to the store, which refuses it', async () => {
    await expect(
      new PublishPlatformStatus(seeded(), () => NOW).execute({
        state: PLATFORM_STATE.OUTAGE,
        messages: {},
        maintenance: null,
        revision: 0,
        operatorId: 'operator-1',
      }),
    ).rejects.toBeInstanceOf(PlatformStatusChangedError);
  });
});
