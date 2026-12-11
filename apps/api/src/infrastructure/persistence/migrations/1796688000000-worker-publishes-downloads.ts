import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The worker publishes downloads, and nothing else (task 266; `architecture.md` §12.5.6's task-266 row (f)).
 *
 * S-32's energy worksheet is written again on the worker whenever a factor set's schedule changes, and published as the
 * `help_download` artefact `energy-worksheet` — so `esg_worker`, which held `SELECT` on the configuration store and no
 * more (writing it being the admin realm's, D-5), is granted what `ConfigurationPublisher.publish` writes: `INSERT` and
 * `UPDATE` on `config.entry_version` and `config.entry_schedule`, and `UPDATE` on `config.store_version`, which
 * `config.bump_store_version` writes as the invoking role.
 *
 * **And a trigger on both tables refuses any row the worker writes whose kind is not `help_download`** (P-4), with
 * `insufficient_privilege` — so a defect above the database, or a worker asked to publish a factor set or a rule set,
 * changes nothing the platform computes with. Keyed on `current_user`, which in a trigger function that is not a
 * definer's is the role whose statement fired it. *Declined* (row (f)): the plain grant, and row security on the store.
 */
export class WorkerPublishesDownloads1796688000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE FUNCTION config.worker_writes_downloads_only() RETURNS trigger LANGUAGE plpgsql AS $fn$
      BEGIN
        IF current_user = 'esg_worker' AND NEW.kind <> 'help_download' THEN
          RAISE EXCEPTION 'the worker may publish help downloads only, not %/%', NEW.kind, NEW.scope
            USING ERRCODE = 'insufficient_privilege';
        END IF;
        RETURN NEW;
      END
      $fn$
    `);
    for (const table of ['entry_version', 'entry_schedule']) {
      await queryRunner.query(`
        CREATE TRIGGER worker_writes_downloads_only
          BEFORE INSERT OR UPDATE ON config.${table}
          FOR EACH ROW EXECUTE FUNCTION config.worker_writes_downloads_only()
      `);
    }
    await queryRunner.query(`GRANT INSERT, UPDATE ON config.entry_version, config.entry_schedule TO esg_worker`);
    await queryRunner.query(`GRANT UPDATE ON config.store_version TO esg_worker`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`REVOKE UPDATE ON config.store_version FROM esg_worker`);
    await queryRunner.query(`REVOKE INSERT, UPDATE ON config.entry_version, config.entry_schedule FROM esg_worker`);
    for (const table of ['entry_version', 'entry_schedule']) {
      await queryRunner.query(`DROP TRIGGER worker_writes_downloads_only ON config.${table}`);
    }
    await queryRunner.query(`DROP FUNCTION config.worker_writes_downloads_only()`);
  }
}
