import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { DataSource } from 'typeorm';
import { ConfigurationPublisher } from './configuration-publisher.service';
import { ConfigurationStore } from './configuration-store.service';

/**
 * Applies `config/seed` to the configuration store (DR-3, AD-4).
 *
 * **Idempotent by comparison, not by assertion.** A file is published as a new revision only when
 * its payload differs from what is currently in force. Republishing on every run would move the
 * store version on every deploy — invalidating every replica's cache for no change — and would bury
 * the real publication history under identical revisions, which NFR-19 needs preserved so a stored
 * calculation can be reproduced against the factor set it actually used.
 *
 * **An operator's later edit survives a redeploy, and that is decided by who published, not by comparing
 * payloads** (task 172). Comparison alone cannot keep that promise: an operator's edit always differs from
 * the file, so it was republished over on every run — every seeding disabled a provider an operator had
 * enabled and emptied its client id, and `pretest:e2e` seeds before every api suite. A version an operator
 * published carries their account in `created_by`; one this loader or a system path published carries
 * none. So a file is published only over a slot that is empty or seed-owned, and a slot an operator owns
 * is kept whatever the file says. Seeds are what the platform ships with, not what it insists on.
 *
 * Run with `pnpm --filter @easyesg/api config:seed`. It is deliberately a script rather than a
 * migration: seeds are data whose desired state changes independently of the schema, and a
 * migration runs once.
 */

/** `config/seed`, as `apps/api` sees it — exported for the download step that runs before this loader (task 234). */
export const SEED_DIRECTORY = resolve(process.cwd(), '../../config/seed');

/**
 * `<kind>.<scope>.json` — `factor-set.md.json` is kind `factor_set`, scope `md`.
 *
 * **The kind is the first segment and the scope is everything between it and `.json`**, dots and
 * underscores included (task 49.1): a notification category is scoped by its key, which is also the
 * message-catalogue path its wording resolves by (FR-173) — `notification-category.identity.password_reset.json`
 * is kind `notification_category`, scope `identity.password_reset`. A scope spelled differently from the key
 * would be a second vocabulary to keep in step. The kind still folds dashes to underscores; the scope is
 * taken as written, which every earlier file already relied on (`2026-05-01`).
 *
 * Exported for `testing/seed-configuration-store.ts`, which reads the same files and must name them the
 * same way — a second copy of this pattern is how a double comes to read artefacts the loader does not.
 */
export function parseSeedName(fileName: string): { kind: string; scope: string } | null {
  const match = /^([a-z0-9-]+)\.([a-z0-9._-]+)\.json$/.exec(fileName);
  if (!match) return null;
  return { kind: match[1].replaceAll('-', '_'), scope: match[2] };
}

export interface SeedOutcome {
  kind: string;
  scope: string;
  published: boolean;
  revision: number | null;
  /** The slot differs from the file and was kept, because an operator published what is in force. */
  keptOperatorEdit?: boolean;
  /** The window this outcome is about, where the file scheduled one. Absent for the bare form. */
  window?: string;
}

/**
 * One effective-dated window of a scheduled seed (task 33.3).
 *
 * **A seed file may hold a schedule instead of a payload**, because the store's own effective dating
 * is where AD-4 puts "which version applies when" and a *starting state* that cannot express a
 * schedule cannot ship an arrangement that depends on one. R-7 is the case that forced it: two
 * taxonomy versions registered from day one with a report pinned to each needs two adoption windows,
 * and one payload per file can only say one thing.
 *
 * Both bounds are **calendar dates** (NFR-34) and both are optional, matching
 * `ConfigurationPublisher`'s own `daterange`: `validFrom` null is "since always", `validTo` null is
 * "until further notice". The schedule carries `WITHOUT OVERLAPS`, so two windows that collide are
 * refused by the database rather than by this loader.
 */
/**
 * The one key that makes a seed file a schedule rather than a payload.
 *
 * Declared once and exported, because the hermetic double in `src/testing/` must parse these files
 * *identically* — its own header says a double that parsed them differently would let a spec pass
 * against artefacts the running system reads as something else, and task 33.3 proved that by
 * teaching only this loader the form and watching eight unit tests fail.
 */
const SEED_SCHEDULE_KEY = 'schedule';

export interface ScheduledSeed {
  readonly validFrom?: string | null;
  readonly validTo?: string | null;
  readonly payload: Record<string, unknown>;
}

/**
 * A file is scheduled when it holds exactly one key, `schedule`, and that key is an array.
 *
 * **Exactly one key, deliberately.** A payload that happened to carry a `schedule` field of its own
 * would otherwise be read as a schedule and lose the rest of itself silently — the same class of
 * defect as a discriminator that is merely probable. No artefact here is a single `schedule` key,
 * and one that wanted to be would have to say so by being nested.
 */
export function scheduledWindows(file: Record<string, unknown>): ScheduledSeed[] | null {
  const keys = Object.keys(file);
  if (keys.length !== 1 || keys[0] !== SEED_SCHEDULE_KEY || !Array.isArray(file[SEED_SCHEDULE_KEY])) {
    return null;
  }
  return file[SEED_SCHEDULE_KEY] as ScheduledSeed[];
}

/**
 * A date inside the window, to ask the store what is in force there.
 *
 * The bare form asks "what is in force *now*", which is wrong for a historical window: seeding an
 * adoption that ended in May would compare against today's and republish on every run, moving the
 * store version for nothing — the exact harm this loader's idempotence exists to prevent. A window
 * with a start is probed at its start; one with only an end is probed the day before it.
 */
function probeDate(window: ScheduledSeed): string | undefined {
  if (window.validFrom != null) return window.validFrom;
  if (window.validTo == null) return undefined;
  const before = new Date(`${window.validTo}T00:00:00Z`);
  before.setUTCDate(before.getUTCDate() - 1);
  return before.toISOString().slice(0, 10);
}

export async function seedConfiguration(
  dataSource: DataSource,
  /** The directory read — `config/seed`, unless a suite seeds a fixture of its own (task 67.21). */
  options: { readonly directory?: string } = {},
): Promise<SeedOutcome[]> {
  const directory = options.directory ?? SEED_DIRECTORY;
  const publisher = new ConfigurationPublisher(dataSource);
  const store = new ConfigurationStore(dataSource);
  await store.refreshIfStale();

  const outcomes: SeedOutcome[] = [];

  for (const fileName of readdirSync(directory).sort()) {
    const parsed = parseSeedName(fileName);
    if (!parsed) continue;

    const file = JSON.parse(
      readFileSync(resolve(directory, fileName), 'utf8'),
    ) as Record<string, unknown>;

    const windows = scheduledWindows(file);
    if (windows !== null) {
      // An operator who reshaped the schedule — adopting a version from a date (task 67.21) — owns it whole: the seed
      // keeps it, as it keeps an operator's edit of a single slot (task 172), rather than refusing the deploy.
      if (await scheduleTouchedByOperator(dataSource, parsed)) {
        outcomes.push({ ...parsed, published: false, revision: 0, keptOperatorEdit: true });
        continue;
      }
      await refuseReshape(dataSource, parsed, windows);
      for (const window of windows) {
        outcomes.push(await applyWindow({ dataSource, publisher, store, parsed, window }));
      }
      continue;
    }

    const payload = file;
    const current = store.get({ kind: parsed.kind, scope: parsed.scope });
    // Compared as canonical JSON so key order in the file cannot register as a change.
    const unchanged = current !== undefined && stableStringify(current.payload) === stableStringify(payload);

    if (unchanged) {
      outcomes.push({ ...parsed, published: false, revision: current.revision });
      continue;
    }

    if (current !== undefined && (await publishedByOperator(dataSource, { ...parsed, on: today() }))) {
      outcomes.push({ ...parsed, published: false, revision: current.revision, keptOperatorEdit: true });
      continue;
    }

    const { revision } = await publisher.publish({ ...parsed, payload, announcesChange: false });
    outcomes.push({ ...parsed, published: true, revision });
  }

  return outcomes;
}

/**
 * Refuse to reshape a schedule that is already in force, with a message instead of a constraint.
 *
 * `config.entry_schedule` is keyed `(kind, scope, validity WITHOUT OVERLAPS)`, so narrowing an
 * existing unbounded slot into two windows is not an insert — it collides. Postgres says so
 * correctly and unhelpfully (`conflicting key value violates exclusion constraint
 * "entry_schedule_pkey"`), on a path where the cause is four directories away in a JSON file.
 *
 * **This does not delete the old slot, and that is the decision rather than a limitation.** A seed
 * is the state the platform ships with, and `config/seed/README.md` promises that a later run does
 * not undo an operator's edit — a loader that silently rewrote a live schedule would break exactly
 * that promise, on the table that decides which taxonomy a filing is pinned to. Reshaping an
 * adopted schedule is an operator action with a revert path (AD-4, NFR-85); this names it.
 *
 * A fresh database has no rows here and never sees this.
 */
async function refuseReshape(
  dataSource: DataSource,
  parsed: { kind: string; scope: string },
  windows: ScheduledSeed[],
): Promise<void> {
  // **Postgres does the comparison, not a string built here.** It normalises a daterange on the way
  // in — an unbounded lower bound is always exclusive, so the publisher's `[,2026-01-01)` is stored
  // as `(,2026-01-01)`. Re-deriving that spelling in TypeScript would be a second implementation of
  // a rule the database already owns, and it would be wrong in exactly the case nobody tests.
  const wanted = windows.map((w) => `[${w.validFrom ?? ''},${w.validTo ?? ''})`);
  const strays = await dataSource.query<{ validity: string }[]>(
    `SELECT validity::text AS validity
       FROM config.entry_schedule
      WHERE kind = $1 AND scope = $2 AND validity <> ALL($3::daterange[])`,
    [parsed.kind, parsed.scope, wanted],
  );
  if (strays.length === 0) return;

  throw new Error(
    `${parsed.kind}/${parsed.scope}: the store already holds ` +
      `${strays.map((s) => s.validity).join(', ')}, which this seed's schedule does not contain. ` +
      `Narrowing a live schedule is an operator action, not a seed — publish the new windows ` +
      `through the configuration surface, or clear the slot deliberately. Seeding will not rewrite ` +
      `a schedule someone may have scheduled.`,
  );
}

/**
 * One window, published only where it differs from what is already in force inside it.
 *
 * Same comparison the bare form makes, asked at a date the window actually covers rather than at
 * today.
 */
async function applyWindow({
  dataSource,
  publisher,
  store,
  parsed,
  window,
}: {
  readonly dataSource: DataSource;
  readonly publisher: ConfigurationPublisher;
  readonly store: ConfigurationStore;
  readonly parsed: { kind: string; scope: string };
  readonly window: ScheduledSeed;
}): Promise<SeedOutcome> {
  const on = probeDate(window);
  const current = store.get({ kind: parsed.kind, scope: parsed.scope, ...(on === undefined ? {} : { on }) });
  const label = `${window.validFrom ?? '-'}..${window.validTo ?? '-'}`;

  if (current !== undefined && stableStringify(current.payload) === stableStringify(window.payload)) {
    return { ...parsed, published: false, revision: current.revision, window: label };
  }

  // The bare form's rule, inside the window: an operator's publication there is kept (task 172).
  if (current !== undefined && (await publishedByOperator(dataSource, { ...parsed, on: on ?? today() }))) {
    return { ...parsed, published: false, revision: current.revision, window: label, keptOperatorEdit: true };
  }

  const { revision } = await publisher.publish({
    ...parsed,
    payload: window.payload,
    validFrom: window.validFrom ?? null,
    validTo: window.validTo ?? null,
    // The entrypoint keeps what follows the set in step itself once the loader is done (task 266).
    announcesChange: false,
  });
  return { ...parsed, published: true, revision, window: label };
}

/**
 * Whether the version in force for a slot on a date was published by an operator — `created_by` holds the
 * operator's account where the console published it, and nothing where this loader or a system path did
 * (task 172). Asked of the database rather than the store's cache, which carries no attribution; `esg_app`
 * already reads both tables.
 */
async function publishedByOperator(
  dataSource: DataSource,
  slot: { readonly kind: string; readonly scope: string; readonly on: string },
): Promise<boolean> {
  const rows = await dataSource.query<{ created_by: string | null }[]>(
    `SELECT v.created_by
       FROM config.entry_schedule s
       JOIN config.entry_version  v ON v.id = s.version_id
      WHERE s.kind = $1 AND s.scope = $2 AND s.validity @> $3::date`,
    [slot.kind, slot.scope, slot.on],
  );
  return rows.some((row) => row.created_by !== null);
}

/**
 * Whether any window of a schedule in force was published by an operator (task 67.21) — an adoption opened from the
 * console, whose narrowed and new windows the committed schedule does not hold.
 */
async function scheduleTouchedByOperator(
  dataSource: DataSource,
  slot: { readonly kind: string; readonly scope: string },
): Promise<boolean> {
  const rows = await dataSource.query<{ touched: boolean }[]>(
    `SELECT EXISTS (
       SELECT 1 FROM config.entry_schedule s JOIN config.entry_version v ON v.id = s.version_id
        WHERE s.kind = $1 AND s.scope = $2 AND v.created_by IS NOT NULL) AS touched`,
    [slot.kind, slot.scope],
  );
  return rows[0]?.touched === true;
}

/** Today as a calendar date in UTC — the store's own reading of "in force now". */
function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Key order is not meaning. Without this, reformatting a seed file would publish a revision. */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
}
