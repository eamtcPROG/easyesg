import { Client } from 'pg';

/**
 * A slot's whole schedule as a journey found it, and put back exactly (task 263) — every window, the version each
 * points at and each version's state. A-04's adoption narrows the open window and opens another (`openWindow`), and
 * A-05 publishes a factor set for a dated window, so `provider-config.ts`'s single-payload restore, which republishes
 * one undated slot, cannot say what was there. This one rewrites the rows around the publication trigger, as the api
 * suites' cleanups do, and deletes every version the journey added — the schedule's change bumps the store's version,
 * so the api under test rebuilds its cache from what is restored.
 *
 * Runs as the migration owner: the published rows are immutable to everyone else, which is the guarantee.
 */
const asOwner = () => ({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number.parseInt(process.env.DB_PORT ?? '5432', 10),
  database: process.env.DB_NAME ?? 'esg',
  user: process.env.DB_MIGRATOR_USER ?? 'esg_migrator',
  password: process.env.DB_MIGRATOR_PASSWORD ?? 'devonly-migrator',
});

export interface ScheduleSnapshot {
  readonly kind: string;
  readonly scope: string;
  readonly windows: readonly { readonly validity: string; readonly versionId: string }[];
  readonly versions: readonly { readonly id: string; readonly state: string }[];
}

export async function withOwner<T>(work: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

export function snapshotSchedule(slot: { readonly kind: string; readonly scope: string }): Promise<ScheduleSnapshot> {
  return withOwner(async (client) => {
    const windows = await client.query<{ validity: string; version_id: string }>(
      `SELECT validity::text AS validity, version_id FROM config.entry_schedule WHERE kind = $1 AND scope = $2`,
      [slot.kind, slot.scope],
    );
    const versions = await client.query<{ id: string; state: string }>(
      `SELECT id, state FROM config.entry_version WHERE kind = $1 AND scope = $2`,
      [slot.kind, slot.scope],
    );
    return {
      ...slot,
      windows: windows.rows.map((row) => ({ validity: row.validity, versionId: row.version_id })),
      versions: versions.rows,
    };
  });
}

export function restoreSchedule(snapshot: ScheduleSnapshot): Promise<void> {
  return withOwner(async (client) => {
    await client.query('BEGIN');
    try {
      await client.query(`ALTER TABLE config.entry_version DISABLE TRIGGER reject_published_edit`);
      await client.query(`DELETE FROM config.entry_schedule WHERE kind = $1 AND scope = $2`, [snapshot.kind, snapshot.scope]);
      for (const window of snapshot.windows) {
        await client.query(
          `INSERT INTO config.entry_schedule (kind, scope, validity, version_id) VALUES ($1, $2, $3::daterange, $4)`,
          [snapshot.kind, snapshot.scope, window.validity, window.versionId],
        );
      }
      for (const version of snapshot.versions) {
        await client.query(`UPDATE config.entry_version SET state = $2 WHERE id = $1`, [version.id, version.state]);
      }
      await client.query(`DELETE FROM config.entry_version WHERE kind = $1 AND scope = $2 AND NOT (id = ANY($3::uuid[]))`, [
        snapshot.kind,
        snapshot.scope,
        snapshot.versions.map((version) => version.id),
      ]);
      await client.query(`ALTER TABLE config.entry_version ENABLE TRIGGER reject_published_edit`);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  });
}
