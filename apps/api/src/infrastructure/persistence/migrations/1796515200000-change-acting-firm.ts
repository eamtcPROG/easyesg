import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The firms an advisor's change came through, recorded with the change (task 271; `architecture.md` §12.5.6's task-271
 * row).
 *
 * **`core.field_change.acting_through`**, `jsonb`: the firms the request entered the client through, each
 * `{ organizationId, name }`, or null where the request entered through none — every direct member's, every worker
 * job's, a monitor's officer's. Written by the capture trigger from `app.acting_through`, which `setTenantContext` binds
 * on every request transaction and writes empty where there is no firm, so a transaction never inherits one (row (1)).
 * The name is the firm's at the change: once the engagement ends nothing of the firm is the client's to read, and a
 * later rename does not rewrite what was recorded (DR-6).
 *
 * **No earlier row is rewritten** (row (c); the task-117 row (2)'s rule): the trail is append-only, so a change recorded
 * before this migration names no firm.
 *
 * The function is written whole, as the migration before it left it plus the column, and `down` restores that version
 * literally — a migration is frozen history.
 */
export class ChangeActingFirm1796515200000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE core.field_change ADD COLUMN acting_through jsonb`);
    await queryRunner.query(`
      ALTER TABLE core.field_change ADD CONSTRAINT field_change_acting_through_array
        CHECK (acting_through IS NULL OR jsonb_typeof(acting_through) = 'array')
    `);
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION core.capture_field_change() RETURNS trigger
        LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, core AS $fn$
      DECLARE
        before  jsonb := CASE WHEN TG_OP = 'INSERT' THEN '{}'::jsonb ELSE to_jsonb(OLD) END;
        after   jsonb := CASE WHEN TG_OP = 'DELETE' THEN '{}'::jsonb ELSE to_jsonb(NEW) END;
        tenant  uuid  := coalesce(after ->> TG_ARGV[0], before ->> TG_ARGV[0])::uuid;
        subject uuid  := coalesce(after ->> 'id', before ->> 'id')::uuid;
        actor   uuid  := NULLIF(current_setting('app.current_user', true), '')::uuid;
        entity  uuid  := CASE WHEN TG_TABLE_SCHEMA = 'core' AND TG_TABLE_NAME = 'reporting_entity'
                               THEN coalesce(after ->> 'id', before ->> 'id')
                               ELSE coalesce(after ->> 'reporting_entity_id', before ->> 'reporting_entity_id')
                          END::uuid;
        through jsonb := NULLIF(current_setting('app.acting_through', true), '')::jsonb;
        field   text;
      BEGIN
        -- The union of both images, so a column present in only one of them is still compared.
        FOR field IN SELECT jsonb_object_keys(before || after)
        LOOP
          CONTINUE WHEN field = ANY (TG_ARGV[1:]);
          CONTINUE WHEN (before -> field) IS NOT DISTINCT FROM (after -> field);

          INSERT INTO core.field_change
            (organization_id, actor_id, table_name, record_id, field_name,
             old_value, new_value, operation, reporting_entity_id, acting_through)
          VALUES
            (tenant, actor, TG_TABLE_SCHEMA || '.' || TG_TABLE_NAME, subject, field,
             before ->> field, after ->> field, TG_OP, entity, through);
        END LOOP;

        RETURN NULL;
      END
      $fn$
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION core.capture_field_change() RETURNS trigger
        LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, core AS $fn$
      DECLARE
        before  jsonb := CASE WHEN TG_OP = 'INSERT' THEN '{}'::jsonb ELSE to_jsonb(OLD) END;
        after   jsonb := CASE WHEN TG_OP = 'DELETE' THEN '{}'::jsonb ELSE to_jsonb(NEW) END;
        tenant  uuid  := coalesce(after ->> TG_ARGV[0], before ->> TG_ARGV[0])::uuid;
        subject uuid  := coalesce(after ->> 'id', before ->> 'id')::uuid;
        actor   uuid  := NULLIF(current_setting('app.current_user', true), '')::uuid;
        entity  uuid  := CASE WHEN TG_TABLE_SCHEMA = 'core' AND TG_TABLE_NAME = 'reporting_entity'
                               THEN coalesce(after ->> 'id', before ->> 'id')
                               ELSE coalesce(after ->> 'reporting_entity_id', before ->> 'reporting_entity_id')
                          END::uuid;
        field   text;
      BEGIN
        -- The union of both images, so a column present in only one of them is still compared.
        FOR field IN SELECT jsonb_object_keys(before || after)
        LOOP
          CONTINUE WHEN field = ANY (TG_ARGV[1:]);
          CONTINUE WHEN (before -> field) IS NOT DISTINCT FROM (after -> field);

          INSERT INTO core.field_change
            (organization_id, actor_id, table_name, record_id, field_name,
             old_value, new_value, operation, reporting_entity_id)
          VALUES
            (tenant, actor, TG_TABLE_SCHEMA || '.' || TG_TABLE_NAME, subject, field,
             before ->> field, after ->> field, TG_OP, entity);
        END LOOP;

        RETURN NULL;
      END
      $fn$
    `);
    await queryRunner.query(`ALTER TABLE core.field_change DROP CONSTRAINT field_change_acting_through_array`);
    await queryRunner.query(`ALTER TABLE core.field_change DROP COLUMN acting_through`);
  }
}
