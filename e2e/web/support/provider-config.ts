import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';

/**
 * Publishes a configuration entry for the browser e2e (task 24) — an `identity_provider`'s, since task 67.10 a
 * `notification_category`'s, since task 75 the `legal_controller`, since task 252 the `locale_registration`, and since
 * task 233 the `platform_status`, and since task 297 the `nace_adoption` — the
 * same three statements `ConfigurationPublisher.publish` runs, restated here because the api
 * under test is a separate process whose publisher has no route until A-18 (task 67). Wire
 * literals are pinned on purpose, as everywhere in the suites: a renamed table or kind must
 * break this file.
 *
 * Runs as the migration owner, like cleanup does: `esg_app` may write configuration, but the
 * harness role split mirrors "who does this in production" only where a suite asserts on it,
 * and this helper is stack plumbing, not an assertion.
 */
const asOwner = () => ({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number.parseInt(process.env.DB_PORT ?? '5432', 10),
  database: process.env.DB_NAME ?? 'esg',
  user: process.env.DB_MIGRATOR_USER ?? 'esg_migrator',
  password: process.env.DB_MIGRATOR_PASSWORD ?? 'devonly-migrator',
});

const KIND = {
  IDENTITY_PROVIDER: 'identity_provider',
  NOTIFICATION_CATEGORY: 'notification_category',
  LEGAL_CONTROLLER: 'legal_controller',
  LOCALE_REGISTRATION: 'locale_registration',
  PLATFORM_STATUS: 'platform_status',
  NACE_ADOPTION: 'nace_adoption',
} as const;
type Kind = (typeof KIND)[keyof typeof KIND];
/** The publisher's unbounded validity literal — PostgreSQL canonicalises it to `(,)`. */
const UNBOUNDED = '[,)';

export async function publishIdentityProvider(
  scope: string,
  payload: Record<string, unknown>,
): Promise<void> {
  await publishEntry({ kind: KIND.IDENTITY_PROVIDER, scope, payload });
}

async function publishEntry({
  kind,
  scope,
  payload,
  createdBy = null,
  validity = UNBOUNDED,
}: {
  readonly kind: Kind;
  readonly scope: string;
  readonly payload: Record<string, unknown>;
  /** Who the publication is attributed to — an operator's account, or nobody for a seed (task 172). */
  readonly createdBy?: string | null;
  /** The window published for — unbounded but for a slot that holds several, as the classifier's adoption does. */
  readonly validity?: string;
}): Promise<void> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query('BEGIN');
    const revision = await client.query<{ next: number }>(
      `SELECT coalesce(max(revision), 0) + 1 AS next FROM config.entry_version
        WHERE kind = $1 AND scope = $2`,
      [kind, scope],
    );
    const inserted = await client.query<{ id: string }>(
      `INSERT INTO config.entry_version (kind, scope, revision, state, payload, created_by, published_at, validity)
       VALUES ($1, $2, $3, 'published', $4::jsonb, $5, now(), $6::daterange)
       RETURNING id`,
      [kind, scope, revision.rows[0].next, JSON.stringify(payload), createdBy, validity],
    );
    const slot = await client.query<{ version_id: string }>(
      `SELECT version_id FROM config.entry_schedule
        WHERE kind = $1 AND scope = $2 AND validity = $3::daterange`,
      [kind, scope, validity],
    );
    if (slot.rows.length > 0) {
      await client.query(
        `UPDATE config.entry_schedule SET version_id = $4
          WHERE kind = $1 AND scope = $2 AND validity = $3::daterange`,
        [kind, scope, validity, inserted.rows[0].id],
      );
      for (const row of slot.rows) {
        await client.query(
          `UPDATE config.entry_version SET state = 'superseded' WHERE id = $1 AND state = 'published'`,
          [row.version_id],
        );
      }
    } else {
      await client.query(
        `INSERT INTO config.entry_schedule (kind, scope, validity, version_id)
         VALUES ($1, $2, $3::daterange, $4)`,
        [kind, scope, validity, inserted.rows[0].id],
      );
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

/** The committed seed payload for one artefact, by its file name under `config/seed`. */
const seedPayload = (file: string): Record<string, unknown> =>
  JSON.parse(
    // Playwright compiles specs as ESM, so `import.meta.url` is the anchor — `__dirname` throws.
    readFileSync(fileURLToPath(new URL(`../../../config/seed/${file}`, import.meta.url)), 'utf8'),
  ) as Record<string, unknown>;

/**
 * What a slot held before a suite touched it (task 172). **These suites run against the developer's own store**, so a
 * teardown that republished the committed seed wiped whatever an operator had configured — a real Google client id
 * and its enablement, twice in one afternoon. A suite snapshots before its first publication and restores exactly that,
 * payload and publisher, so an operator's configuration outlives the run and the next `config:seed` keeps it.
 */
export interface SlotSnapshot {
  readonly kind: Kind;
  readonly scope: string;
  readonly payload: Record<string, unknown> | null;
  readonly createdBy: string | null;
  /** The window that held today, which a restore publishes for again. */
  readonly validity: string;
}

async function snapshotEntry(kind: Kind, scope: string): Promise<SlotSnapshot> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    const rows = await client.query<{ payload: Record<string, unknown>; created_by: string | null; validity: string }>(
      `SELECT v.payload, v.created_by, s.validity::text AS validity
         FROM config.entry_schedule s
         JOIN config.entry_version  v ON v.id = s.version_id
        WHERE s.kind = $1 AND s.scope = $2 AND s.validity @> (now() AT TIME ZONE 'Europe/Chisinau')::date`,
      [kind, scope],
    );
    const [found] = rows.rows;
    return {
      kind,
      scope,
      payload: found?.payload ?? null,
      createdBy: found?.created_by ?? null,
      validity: found?.validity ?? UNBOUNDED,
    };
  } finally {
    await client.end();
  }
}

export const snapshotIdentityProvider = (scope: string): Promise<SlotSnapshot> =>
  snapshotEntry(KIND.IDENTITY_PROVIDER, scope);

export const snapshotNotificationCategory = (scope: string): Promise<SlotSnapshot> =>
  snapshotEntry(KIND.NOTIFICATION_CATEGORY, scope);

/** The platform operator the legal documents name (task 75), which A-21 publishes and S-30 reads. */
export const snapshotLegalController = (): Promise<SlotSnapshot> => snapshotEntry(KIND.LEGAL_CONTROLLER, 'global');

/** Which built locales the platform offers (task 252), which the proxy and every dynamic group's language choice read. */
export const snapshotLocaleRegistration = (): Promise<SlotSnapshot> =>
  snapshotEntry(KIND.LOCALE_REGISTRATION, 'global');

/** The revision of Moldova's activity classifier in force today (task 297), in the window of its schedule that holds today. */
export const snapshotActivityRevision = (): Promise<SlotSnapshot> => snapshotEntry(KIND.NACE_ADOPTION, 'md');

/** Puts a revision of the classifier in force for the window a snapshot found, whichever side of its real date today is. */
export async function publishActivityRevision(found: SlotSnapshot, revision: string): Promise<void> {
  await publishEntry({ kind: found.kind, scope: found.scope, payload: { revision }, validity: found.validity });
}

/** The platform's status (task 233), which A-24 publishes and a member's S-32 reports. */
export const snapshotPlatformStatus = (): Promise<SlotSnapshot> => snapshotEntry(KIND.PLATFORM_STATUS, 'global');

/** Puts a status in force as A-24 would — `readPlatformStatus`'s shape, its window's instants epoch milliseconds. */
export async function publishPlatformStatus(payload: Record<string, unknown>): Promise<void> {
  await publishEntry({ kind: KIND.PLATFORM_STATUS, scope: 'global', payload });
}

/** Offers exactly these locales, Romanian the source — `readLocaleRegistration`'s shape (task 67.16). */
export async function publishLocaleRegistration(codes: readonly string[]): Promise<void> {
  await publishEntry({
    kind: KIND.LOCALE_REGISTRATION,
    scope: 'global',
    payload: { locales: codes.map((code) => ({ code, source: code === 'ro' })) },
  });
}

/** The seed file a kind's scope is published from — `<kind with dashes>.<scope>.json`, as the loader reads it. */
const SEED_FILE_PREFIX = {
  [KIND.IDENTITY_PROVIDER]: 'identity-provider',
  [KIND.NOTIFICATION_CATEGORY]: 'notification-category',
  [KIND.LEGAL_CONTROLLER]: 'legal-controller',
  [KIND.LOCALE_REGISTRATION]: 'locale-registration',
  [KIND.PLATFORM_STATUS]: 'platform-status',
  [KIND.NACE_ADOPTION]: 'nace-adoption',
} as const satisfies Record<Kind, string>;

/** Puts a snapshot back under its original publisher; the committed seed only where nothing was in force. */
export async function restoreSlot(snapshot: SlotSnapshot): Promise<void> {
  const seedFile = `${SEED_FILE_PREFIX[snapshot.kind]}.${snapshot.scope}.json`;
  await publishEntry({
    kind: snapshot.kind,
    scope: snapshot.scope,
    payload: snapshot.payload ?? seedPayload(seedFile),
    createdBy: snapshot.payload === null ? null : snapshot.createdBy,
    validity: snapshot.validity,
  });
}

/**
 * The committed seed for a notification category A-17 published to (task 67.10) — **the state a case starts from**, not
 * what a suite leaves behind: that is `restoreSlot`'s (task 172).
 */
export async function restoreNotificationCategorySeed(scope: string): Promise<void> {
  await publishEntry({
    kind: KIND.NOTIFICATION_CATEGORY,
    scope,
    payload: seedPayload(`notification-category.${scope}.json`),
  });
}
