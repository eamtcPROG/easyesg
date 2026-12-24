import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * An archive and a write it would refuse wait for each other (task 304; `architecture.md` §12.5.6's task-304 row).
 * `core.report_entity_archived` read whether the report's entity was archived and kept nothing, so an answer, a change
 * of scope or a deletion it had passed could commit after the archive had, against FR-20.
 *
 * - **The question holds the entity it is asked of**, so its three callers — the guard beneath a report's answers, the
 *   scope's trigger and `core.delete_report` — and any later one hold it without asking. The status is read by the
 *   statement that takes the lock: after a wait that is the status the archive left.
 * - **`FOR KEY SHARE`, against an archive's `FOR UPDATE`.** An ordinary edit of the entity's record takes neither, so it
 *   and a save never wait on each other. It must not be a stronger lock: an edit goes on to write the entity's periods,
 *   a period's lock goes on to its report, and a save holding its report would close that circle by waiting on the edit.
 * - **The archive's lock is a trigger's**, whatever statement archives. An `UPDATE` of a column no foreign key can name
 *   takes a lock that a key-share one passes.
 */
export class ArchiveHoldsEntity1797638400000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // `VOLATILE`, which a function that locks a row has to be. No status in the `WHERE`: a row it filtered out would be
    // neither locked nor waited for.
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION core.report_entity_archived(target uuid) RETURNS boolean
        LANGUAGE plpgsql VOLATILE AS $$
      DECLARE
        standing text;
      BEGIN
        SELECT e.status INTO standing
          FROM core.report r
          JOIN core.reporting_period p ON p.id = r.reporting_period_id
          JOIN core.reporting_entity e ON e.id = p.reporting_entity_id
         WHERE r.id = target
           FOR KEY SHARE OF e;
        RETURN coalesce(standing = 'archived', false);
      END;
      $$
    `);

    await queryRunner.query(`
      CREATE FUNCTION core.hold_archived_entity() RETURNS trigger
        LANGUAGE plpgsql AS $$
      BEGIN
        PERFORM 1 FROM core.reporting_entity e WHERE e.id = OLD.id FOR UPDATE;
        RETURN NEW;
      END;
      $$
    `);
    await queryRunner.query(`
      CREATE TRIGGER hold_archived_entity
        BEFORE UPDATE ON core.reporting_entity
        FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
        EXECUTE FUNCTION core.hold_archived_entity()
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER hold_archived_entity ON core.reporting_entity`);
    await queryRunner.query(`DROP FUNCTION core.hold_archived_entity()`);
    // Task 214's body.
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION core.report_entity_archived(target uuid) RETURNS boolean
        LANGUAGE sql STABLE AS $$
        SELECT EXISTS (
          SELECT 1 FROM core.report r
            JOIN core.reporting_period p ON p.id = r.reporting_period_id
            JOIN core.reporting_entity e ON e.id = p.reporting_entity_id
           WHERE r.id = target AND e.status = 'archived'
        )
      $$
    `);
  }
}
