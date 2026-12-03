import type { DataSource } from 'typeorm';
import { ConfigurationStore } from './configuration-store.service';

/**
 * Two refreshes asked for at once — the timer's poll and a publication's own — must leave the cache at the newer
 * version (Stage 4's close: A-21's journey read the operator in force before a publication the replica had itself
 * confirmed). The database is a double whose schedule read can be held, so the older refresh can be made to finish
 * last, which is the interleaving a pool of connections allows.
 */
type Row = { kind: string; scope: string; revision: number; payload: Record<string, unknown>; valid_from: null; valid_to: null; published_at: null };

const row = (revision: number): Row => ({
  kind: 'legal_controller',
  scope: 'platform',
  revision,
  payload: { registeredName: `revision ${revision}` },
  valid_from: null,
  valid_to: null,
  published_at: null,
});

function heldDatabase() {
  let version = 1;
  let held: { release: () => void } | undefined;
  let holdNext = false;
  const query = jest.fn(async (sql: string) => {
    if (sql.includes('config.store_version')) return [{ version: String(version) }];
    // The schedule as it stands when the statement starts, answered once the hold (if any) is released.
    const answer = [row(version)];
    if (holdNext) {
      holdNext = false;
      await new Promise<void>((release) => (held = { release }));
    }
    return answer;
  });
  return {
    query,
    dataSource: { query } as unknown as DataSource,
    publish: () => (version += 1),
    holdTheNextScheduleRead: () => (holdNext = true),
    release: () => held?.release(),
  };
}

const registeredName = (store: ConfigurationStore) =>
  store.get<{ registeredName: string }>({ kind: 'legal_controller', scope: 'platform' })?.payload.registeredName;

describe('ConfigurationStore.refreshIfStale', () => {
  it('never lets an older refresh finishing last put back the cache a newer one built', async () => {
    const database = heldDatabase();
    const store = new ConfigurationStore(database.dataSource);

    // The timer's poll starts on version 1 and is held reading the schedule.
    database.holdTheNextScheduleRead();
    const timer = store.refreshIfStale();
    await new Promise((resolve) => setImmediate(resolve));

    // A publication commits version 2 and asks for its own refresh; then the timer's read finishes.
    database.publish();
    const publication = store.refreshIfStale();
    database.release();
    await Promise.all([timer, publication]);

    expect(store.cachedVersion).toBe(2n);
    expect(registeredName(store)).toBe('revision 2');
  });

  it('goes on refreshing after one failed', async () => {
    const database = heldDatabase();
    const store = new ConfigurationStore(database.dataSource);
    database.query.mockRejectedValueOnce(new Error('connection lost'));

    await expect(store.refreshIfStale()).rejects.toThrow('connection lost');
    await expect(store.refreshIfStale()).resolves.toBe(true);
    expect(registeredName(store)).toBe('revision 1');
  });
});
