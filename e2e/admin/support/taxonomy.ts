import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { withOwner } from './configuration-schedule';

/**
 * A-04's journey fixtures (task 263): a committed candidate version, the store rows its registration writes, a report
 * whose move the database refuses, and the runs a journey starts.
 */

/** The repository root, as the api under test resolves `config/` from it — `apps/api` is its working directory. */
const repositoryPath = (relative: string): string => fileURLToPath(new URL(`../../../${relative}`, import.meta.url));

const CANDIDATES = repositoryPath('config/taxonomy-candidates');

/**
 * The artefacts a taxonomy version is registered from — the taxonomy and its two classifications, as `config/seed`
 * names them. Wire literals on purpose: a renamed kind must break the fixture.
 */
const VERSION_ARTEFACTS = ['vsme-taxonomy', 'vsme-waste-classification', 'vsme-nace-classification'] as const;
const VERSION_KINDS = ['vsme_taxonomy', 'vsme_waste_classification', 'vsme_nace_classification'] as const;

/**
 * Places a candidate version under `config/taxonomy-candidates/<version>/` — the newest registered version's artefacts
 * restated under the candidate's own version, so the store's readers admit them exactly as they admit what the seed
 * shipped (182/48). Answers whether the directory had to be made, for `removeCandidate`.
 */
export function placeCandidate(input: { readonly version: string; readonly from: string }): { readonly madeRoot: boolean } {
  const madeRoot = !existsSync(CANDIDATES);
  const directory = `${CANDIDATES}/${input.version}`;
  mkdirSync(directory, { recursive: true });
  for (const artefact of VERSION_ARTEFACTS) {
    const payload = JSON.parse(readFileSync(repositoryPath(`config/seed/${artefact}.${input.from}.json`), 'utf8')) as Record<
      string,
      unknown
    >;
    writeFileSync(`${directory}/${artefact}.${input.version}.json`, JSON.stringify({ ...payload, version: input.version }));
  }
  return { madeRoot };
}

/** Removes what `placeCandidate` placed, and the directory only where it made it and nothing else is in it. */
export function removeCandidate(input: { readonly version: string; readonly madeRoot: boolean }): void {
  rmSync(`${CANDIDATES}/${input.version}`, { recursive: true, force: true });
  if (input.madeRoot && existsSync(CANDIDATES) && readdirSync(CANDIDATES).length === 0) rmSync(CANDIDATES, { recursive: true });
}

/**
 * Takes a registered candidate out of the store again — its versions, their schedule and the publication that
 * registered them, around the trigger that makes a published version immutable. The schedule's deletion bumps the
 * store's version, so the api under test drops the version from its cache too.
 */
export function unregisterVersion(version: string): Promise<void> {
  return withOwner(async (client) => {
    await client.query('BEGIN');
    try {
      const publications = await client.query<{ publication_id: string }>(
        `SELECT DISTINCT publication_id FROM config.entry_version
          WHERE kind = ANY($1::text[]) AND scope = $2 AND publication_id IS NOT NULL`,
        [VERSION_KINDS, version],
      );
      await client.query(`DELETE FROM config.entry_schedule WHERE kind = ANY($1::text[]) AND scope = $2`, [VERSION_KINDS, version]);
      await client.query(`ALTER TABLE config.entry_version DISABLE TRIGGER reject_published_edit`);
      await client.query(`DELETE FROM config.entry_version WHERE kind = ANY($1::text[]) AND scope = $2`, [VERSION_KINDS, version]);
      await client.query(`ALTER TABLE config.entry_version ENABLE TRIGGER reject_published_edit`);
      await client.query(`DELETE FROM config.publication WHERE id = ANY($1::uuid[])`, [
        publications.rows.map((row) => row.publication_id),
      ]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  });
}

/** An organization with no member — what a run reaches when nobody is there to be told (`execute-migration-run`). */
export function foundOrganization(name: string): Promise<string> {
  return withOwner(async (client) => {
    const organizationId = randomUUID();
    await client.query('BEGIN');
    // Unbound, through the tenant root's permissive insert, and no `RETURNING` — `grantMembership`'s reasons.
    await client.query(`SELECT set_config('app.current_org', '', true)`);
    await client.query(`INSERT INTO core.organization (id, name, country_code) VALUES ($1, $2, 'MD')`, [organizationId, name]);
    await client.query('COMMIT');
    return organizationId;
  });
}

/**
 * The trigger standing in for a report the worker cannot move (task 263). Nothing in the product fails one move on
 * demand — a run skips a locked or archived report rather than failing it — so the journey has the database refuse the
 * pin's change for one report, which the worker meets as any write it cannot make: the report's own transaction rolls
 * back and the run records it `failed`. `allowMoves` drops it before the retry. The id is the suite's own UUID.
 */
const REFUSAL = 'e2e_refuse_report_move';

export function refuseMoveOf(reportId: string): Promise<void> {
  if (!/^[0-9a-f-]{36}$/u.test(reportId)) throw new Error(`refuseMoveOf: ${reportId} is not a report id`);
  return withOwner(async (client) => {
    await client.query(
      `CREATE OR REPLACE FUNCTION core.${REFUSAL}() RETURNS trigger LANGUAGE plpgsql AS $fn$
       BEGIN RAISE EXCEPTION 'the journey refuses this report''s move'; END $fn$`,
    );
    await client.query(`DROP TRIGGER IF EXISTS ${REFUSAL} ON core.report`);
    await client.query(
      `CREATE TRIGGER ${REFUSAL} BEFORE UPDATE OF taxonomy_version ON core.report
         FOR EACH ROW WHEN (OLD.id = '${reportId}'::uuid) EXECUTE FUNCTION core.${REFUSAL}()`,
    );
  });
}

export function allowMoves(): Promise<void> {
  return withOwner(async (client) => {
    await client.query(`DROP TRIGGER IF EXISTS ${REFUSAL} ON core.report`);
    await client.query(`DROP FUNCTION IF EXISTS core.${REFUSAL}()`);
  });
}

/** Each report's taxonomy pin as the store holds it, read with its organization bound — row security is forced. */
export function taxonomyPinsOf(input: {
  readonly organizationId: string;
  readonly reportIds: readonly string[];
}): Promise<readonly string[]> {
  return withOwner(async (client) => {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_org', $1, true)`, [input.organizationId]);
    const rows = await client.query<{ id: string; taxonomy_version: string }>(
      `SELECT id, taxonomy_version FROM core.report WHERE id = ANY($1::uuid[])`,
      [input.reportIds],
    );
    await client.query('COMMIT');
    return input.reportIds.map((id) => rows.rows.find((row) => row.id === id)?.taxonomy_version ?? '');
  });
}

/** A run's id from its page's address. */
export const runIdOf = (url: string): string => {
  const match = /\/taxonomy\/runs\/([0-9a-f-]{36})$/u.exec(new URL(url).pathname);
  if (match === null) throw new Error(`Not a run's page: ${url}`);
  return match[1];
};

/**
 * The runs a journey started, and the platform's outbox rows naming them — `migration-run.e2e-spec.ts`'s cleanup. Each
 * report's own migration rows go with its organization, by the key's cascade.
 */
export function deleteRuns(runIds: readonly string[]): Promise<void> {
  if (runIds.length === 0) return Promise.resolve();
  return withOwner(async (client) => {
    await client.query(`DELETE FROM audit.outbox_event WHERE organization_id IS NULL AND payload->>'runId' = ANY($1::text[])`, [
      runIds,
    ]);
    await client.query(`DELETE FROM config.migration_run WHERE id = ANY($1::uuid[])`, [runIds]);
  });
}
