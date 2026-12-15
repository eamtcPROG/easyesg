import { randomUUID } from 'node:crypto';
import type { DataSource, QueryRunner } from 'typeorm';
import { connectAs } from './support/database';

/**
 * `core.guard_report_migration` — what a migrated report's record may become (task 67.19; `architecture.md` §12.5.6's
 * task-67.19 row; P-4). Two rules, each below the application: **the retained state is written once** — the prior
 * values and inputs and the pins they came from change only on a `failed` row, which a retry fills — and **the status
 * moves only along the run's lifecycle**. The worker's retry is an upsert that writes `prior_values = EXCLUDED…` on
 * conflict, so this trigger alone keeps a retry from overwriting the state a revert would restore; and `esg_app`'s
 * `UPDATE (status, …)` grant is narrowed by it to the moves a decision makes. Untested until Stage 3's close review.
 *
 * Run as the owner, in a transaction rolled back after each case, because the trigger binds every role alike and the
 * owner can seed every row it needs; each forbidden write sits in a savepoint so the case can go on.
 */
describe('a report migration’s record (core.guard_report_migration)', () => {
  const ORG = randomUUID();
  let owner: DataSource;
  let runner: QueryRunner;
  let reportId: string;

  beforeAll(async () => {
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-report-migration-guard');
  });

  afterAll(async () => {
    if (owner?.isInitialized) await owner.destroy();
  });

  beforeEach(async () => {
    runner = owner.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    await runner.query(`SELECT set_config('app.current_org', $1, true)`, [ORG]);
    await runner.query(`INSERT INTO core.organization (id, name, country_code) VALUES ($1, 'Gardă SRL', 'MD')`, [ORG]);
    const [entity] = (await runner.query(
      `INSERT INTO core.reporting_entity (organization_id, name) VALUES ($1, 'Gardă') RETURNING id`,
      [ORG],
    )) as { id: string }[];
    const [period] = (await runner.query(
      `INSERT INTO core.reporting_period (organization_id, reporting_entity_id, fiscal_year,
                                          period_start, period_start_tz, period_end, period_end_tz,
                                          template_version, taxonomy_version)
            VALUES ($1, $2, 2026, '2026-01-01', 'Europe/Chisinau', '2026-12-31', 'Europe/Chisinau',
                    '1.3.0', '2026-05-01') RETURNING id`,
      [ORG, entity.id],
    )) as { id: string }[];
    const [report] = (await runner.query(
      `INSERT INTO core.report (organization_id, reporting_period_id, scope, status, template_version, taxonomy_version)
            VALUES ($1, $2, 'basic', 'open', '1.3.0', '2026-05-01') RETURNING id`,
      [ORG, period.id],
    )) as { id: string }[];
    reportId = report.id;
  });

  afterEach(async () => {
    await runner.rollbackTransaction();
    await runner.release();
  });

  /** A migration of the report in one run, in the given status, retaining one prior value. */
  const migration = async (status: string): Promise<string> => {
    const [row] = (await runner.query(
      `INSERT INTO core.report_migration (organization_id, report_id, run_id, from_taxonomy_version,
                                          from_template_version, to_taxonomy_version, to_template_version, status,
                                          prior_values)
            VALUES ($1, $2, $3, '2026-02-01', '1.2.0', '2026-05-01', '1.3.0', $4, '[{"elementKey":"Kept"}]'::jsonb)
         RETURNING id`,
      [ORG, reportId, randomUUID(), status],
    )) as { id: string }[];
    return row.id;
  };

  /** Runs one update and answers the message it was refused with, or `null` where it was written. */
  const attempt = async (sql: string, parameters: unknown[]): Promise<string | null> => {
    await runner.query('SAVEPOINT attempt');
    try {
      await runner.query(sql, parameters);
      await runner.query('RELEASE SAVEPOINT attempt');
      return null;
    } catch (error) {
      await runner.query('ROLLBACK TO SAVEPOINT attempt');
      return (error as Error).message;
    }
  };

  const rewritePrior = (id: string) =>
    attempt(`UPDATE core.report_migration SET prior_values = '[]'::jsonb WHERE id = $1`, [id]);
  const moveTo = (id: string, status: string) =>
    attempt(`UPDATE core.report_migration SET status = $2 WHERE id = $1`, [id, status]);

  it.each(['migrated', 'awaiting_review', 'accepted', 'declined', 'reverted', 'skipped'])(
    'refuses to rewrite the retained state of a %s migration',
    async (status) => {
      const id = await migration(status);
      expect(await rewritePrior(id)).toBe('a migrated report\'s retained state is written once');
      expect(
        await attempt(`UPDATE core.report_migration SET from_taxonomy_version = '2025-01-01' WHERE id = $1`, [id]),
      ).toBe('a migrated report\'s retained state is written once');
    },
  );

  it('lets a retry fill a failed migration’s retained state and move it on', async () => {
    const id = await migration('failed');
    expect(
      await attempt(
        `UPDATE core.report_migration SET prior_values = '[]'::jsonb, status = 'migrated' WHERE id = $1`,
        [id],
      ),
    ).toBeNull();
  });

  it.each([
    ['migrated', 'accepted'],
    ['migrated', 'awaiting_review'],
    ['accepted', 'declined'],
    ['declined', 'accepted'],
    ['reverted', 'migrated'],
    ['skipped', 'migrated'],
    ['awaiting_review', 'failed'],
  ])('refuses a move from %s to %s', async (from, to) => {
    const id = await migration(from);
    expect(await moveTo(id, to)).toBe(`a report migration does not move from ${from} to ${to}`);
  });

  it.each([
    ['failed', 'migrated'],
    ['failed', 'awaiting_review'],
    ['failed', 'skipped'],
    ['awaiting_review', 'accepted'],
    ['awaiting_review', 'declined'],
    ['awaiting_review', 'reverted'],
    ['migrated', 'reverted'],
  ])('lets a migration move from %s to %s', async (from, to) => {
    const id = await migration(from);
    expect(await moveTo(id, to)).toBeNull();
  });
});
