import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Partitions made ahead, and expired ones cut (task 262; NFR-33, DR-6, §7.7, §12.5.7; `architecture.md` §12.5.6's
 * task-262 row).
 *
 * **Five stores, each made through December 2028 by its migration with a default partition** — the system audit log,
 * metering, the field-change trail, the support access log and the monitor's openings — and nothing made a later one
 * or cut an expired one. Two functions do both now, on the worker's nightly `audit.partition_upkeep`:
 *
 * - **`audit.make_partitions_ahead()`** keeps every store a quarter ahead (row (1)): the partition holding the instant
 *   three months from now exists, and every one before it from the current one. A range is made where no partition
 *   overlaps it, so the migrations' yearly partitions cover their months and the system audit log's first month is
 *   January 2029 (row (4)). Each partition made is sealed at once. **A range the default already holds a row in is not
 *   made**: PostgreSQL refuses it with `check_violation`, which is caught for that range alone, and the row is not
 *   moved. It answers each store's default partition counted, the night's finding.
 * - **`audit.drop_expired_partitions()`** cuts, `DETACH PARTITION` then `DROP TABLE`, every partition of a store with a
 *   retention whose upper bound is that retention behind now, so every row in it is past it, and answers their names.
 *   `DELETE` is denied, so this is §7.7's one way to apply §12.5.7's 24 months. The default partition is never cut.
 *
 * **Both are `SECURITY DEFINER` and take no argument** (row (3)), task 200's shape: they run as the stores' owner, the
 * only role that may make or cut a partition, and `esg_worker` alone may execute them, holding no `UPDATE`, `DELETE` or
 * `TRUNCATE` and no ownership — so the worker can make a partition and cut an expired one and do nothing else to these
 * tables, whatever a defect above the database asks, and the owner's credentials stay out of every runtime process. An
 * argument naming a store, a moment or a retention would let a caller widen what goes; there is none.
 *
 * **What each store is, is `audit.partition_plan()`** — its step and its retention, readable by the owner alone and
 * changed only by a migration, as a retention period is (task 163). The schema-invariant gate holds every partitioned
 * append-only store named there.
 *
 * **Bounds are read from the catalogue, not from names**: PostgreSQL exposes a partition's range only as the text of
 * its bound, `FOR VALUES FROM ('…') TO ('…')`, so `audit.partition_bounds` reads it under UTC and the ISO date style —
 * pinned on the function, since that text is printed in the session's — and the names are only the convention a reader
 * finds them by, `<store>_YYYY_MM` or `<store>_YYYY`, in UTC as the migrations' bounds are.
 *
 * **The default partition is counted by `ANALYZE`**, the one read that reaches it: sealed, it is under forced row
 * security with no policy, so the owner's `SELECT` sees no row (measured on PostgreSQL 18). `ANALYZE` counts every row
 * while the partition is under its sample of 30,000 pages, which an empty default always is.
 *
 * **Neither waits more than five seconds for a lock** — a partition is made or cut under the parent's strongest lock,
 * and a statement queued behind a long reader would hold every writer of the store behind it — and a timeout fails the
 * call whole, which the queue retries.
 *
 * **The sealing is now its own procedure**, `audit.seal_partition`, the per-partition half of
 * `audit.enforce_append_only`, which calls it: a partition made later needs the per-partition steps and not the
 * parent's, whose triggers already exist.
 */
export class PartitionUpkeep1796601600000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE PROCEDURE audit.seal_partition(part regclass) LANGUAGE plpgsql AS $proc$
      BEGIN
        EXECUTE format('REVOKE ALL ON %s FROM PUBLIC, esg_app, esg_worker', part);
        EXECUTE format('CREATE TRIGGER no_truncate BEFORE TRUNCATE ON %s '
                       'FOR EACH STATEMENT EXECUTE FUNCTION audit.reject_mutation()', part);
        EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', part);
        EXECUTE format('ALTER TABLE %s FORCE ROW LEVEL SECURITY', part);
      END
      $proc$
    `);
    await queryRunner.query(`REVOKE ALL ON PROCEDURE audit.seal_partition(regclass) FROM PUBLIC`);
    await queryRunner.query(ENFORCE_APPEND_ONLY_SEALING_EACH_PARTITION);

    // Each store, its step and its retention; `NULL` is none. The system audit log's step is the month (row (4)): its
    // yearly partitions of 2026 … 2028 cover their months, so its first month made is January 2029.
    await queryRunner.query(`
      CREATE FUNCTION audit.partition_plan()
        RETURNS TABLE (store regclass, step text, kept interval)
        LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $fn$
        VALUES ('audit.system_audit_log'::regclass,       'month', interval '24 months'),
               ('audit.metering_event'::regclass,         'month', interval '24 months'),
               ('core.field_change'::regclass,            'year',  NULL::interval),
               ('audit.support_access_log'::regclass,     'year',  NULL::interval),
               ('audit.monitor_report_opening'::regclass, 'year',  NULL::interval)
      $fn$
    `);
    await queryRunner.query(`REVOKE ALL ON FUNCTION audit.partition_plan() FROM PUBLIC`);

    await queryRunner.query(`
      CREATE FUNCTION audit.partition_bounds(target regclass)
        RETURNS TABLE (part regclass, lower timestamptz, upper timestamptz)
        LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp SET TimeZone = 'UTC' SET DateStyle = 'ISO, YMD' AS $fn$
        SELECT b.part,
               substring(b.bound FROM '^FOR VALUES FROM \\(''([^'']+)''\\)')::timestamptz,
               substring(b.bound FROM ' TO \\(''([^'']+)''\\)$')::timestamptz
          FROM (SELECT i.inhrelid::regclass AS part, pg_get_expr(c.relpartbound, c.oid) AS bound
                  FROM pg_inherits i
                  JOIN pg_class c ON c.oid = i.inhrelid
                 WHERE i.inhparent = target) b
         WHERE b.bound <> 'DEFAULT'
      $fn$
    `);
    await queryRunner.query(`REVOKE ALL ON FUNCTION audit.partition_bounds(regclass) FROM PUBLIC`);

    await queryRunner.query(`
      CREATE FUNCTION audit.make_partitions_ahead()
        RETURNS TABLE (store text, made integer, refused integer, default_rows bigint)
        LANGUAGE plpgsql SECURITY DEFINER
        SET search_path = pg_catalog, pg_temp SET TimeZone = 'UTC' SET DateStyle = 'ISO, YMD'
        SET lock_timeout = '5s' AS $fn$
      DECLARE
        plan record;
        horizon timestamptz := now() + interval '3 months';
        period timestamptz;
        period_end timestamptz;
        schema_name name;
        table_name name;
        made_name text;
        fallback regclass;
      BEGIN
        FOR plan IN SELECT p.store, p.step FROM audit.partition_plan() p LOOP
          SELECT n.nspname, c.relname INTO schema_name, table_name
            FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE c.oid = plan.store;
          store := plan.store::text;
          made := 0;
          refused := 0;
          period := date_trunc(plan.step, now());
          WHILE period <= horizon LOOP
            period_end := period + ('1 ' || plan.step)::interval;
            IF NOT EXISTS (SELECT 1 FROM audit.partition_bounds(plan.store) b
                            WHERE b.lower < period_end AND b.upper > period) THEN
              made_name := table_name || '_'
                || to_char(period, CASE plan.step WHEN 'month' THEN 'YYYY_MM' ELSE 'YYYY' END);
              BEGIN
                EXECUTE format('CREATE TABLE %I.%I PARTITION OF %s FOR VALUES FROM (%L) TO (%L)',
                               schema_name, made_name, plan.store, period, period_end);
                CALL audit.seal_partition(format('%I.%I', schema_name, made_name)::regclass);
                made := made + 1;
              EXCEPTION WHEN check_violation THEN
                -- The default holds a row in this range. A finding, counted below; the row stays where it is.
                refused := refused + 1;
              END;
            END IF;
            period := period_end;
          END LOOP;

          SELECT nullif(t.partdefid, 0)::regclass INTO fallback
            FROM pg_partitioned_table t WHERE t.partrelid = plan.store;
          IF fallback IS NULL THEN
            default_rows := 0;
          ELSE
            EXECUTE format('ANALYZE %s', fallback);
            SELECT greatest(c.reltuples, 0)::bigint INTO default_rows FROM pg_class c WHERE c.oid = fallback;
          END IF;
          RETURN NEXT;
        END LOOP;
      END
      $fn$
    `);
    await queryRunner.query(`REVOKE ALL ON FUNCTION audit.make_partitions_ahead() FROM PUBLIC`);
    await queryRunner.query(`GRANT EXECUTE ON FUNCTION audit.make_partitions_ahead() TO esg_worker`);

    await queryRunner.query(`
      CREATE FUNCTION audit.drop_expired_partitions() RETURNS SETOF text
        LANGUAGE plpgsql SECURITY DEFINER
        SET search_path = pg_catalog, pg_temp SET TimeZone = 'UTC' SET DateStyle = 'ISO, YMD'
        SET lock_timeout = '5s' AS $fn$
      DECLARE
        plan record;
        expired regclass[];
        part regclass;
        cut text;
      BEGIN
        FOR plan IN SELECT p.store, p.kept FROM audit.partition_plan() p WHERE p.kept IS NOT NULL LOOP
          -- Read whole before the first is detached, so the loop never reads the catalogue it is changing.
          SELECT coalesce(array_agg(b.part ORDER BY b.lower), '{}') INTO expired
            FROM audit.partition_bounds(plan.store) b
           WHERE b.upper <= now() - plan.kept;
          FOREACH part IN ARRAY expired LOOP
            cut := part::text;
            EXECUTE format('ALTER TABLE %s DETACH PARTITION %s', plan.store, part);
            EXECUTE format('DROP TABLE %s', part);
            RETURN NEXT cut;
          END LOOP;
        END LOOP;
      END
      $fn$
    `);
    await queryRunner.query(`REVOKE ALL ON FUNCTION audit.drop_expired_partitions() FROM PUBLIC`);
    await queryRunner.query(`GRANT EXECUTE ON FUNCTION audit.drop_expired_partitions() TO esg_worker`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // A partition the functions made stays: it is sealed, and the store's rows may be in it.
    await queryRunner.query(`DROP FUNCTION audit.drop_expired_partitions()`);
    await queryRunner.query(`DROP FUNCTION audit.make_partitions_ahead()`);
    await queryRunner.query(`DROP FUNCTION audit.partition_bounds(regclass)`);
    await queryRunner.query(`DROP FUNCTION audit.partition_plan()`);
    await queryRunner.query(ENFORCE_APPEND_ONLY_AS_TASK_13_WROTE_IT);
    await queryRunner.query(`DROP PROCEDURE audit.seal_partition(regclass)`);
  }
}

/** `audit.enforce_append_only` with its per-partition steps called rather than written out. */
const ENFORCE_APPEND_ONLY_SEALING_EACH_PARTITION = `
  CREATE OR REPLACE PROCEDURE audit.enforce_append_only(target regclass) LANGUAGE plpgsql AS $proc$
  DECLARE
    part regclass;
  BEGIN
    EXECUTE format(
      'REVOKE UPDATE, DELETE, TRUNCATE ON %s FROM PUBLIC, esg_app, esg_worker', target);

    EXECUTE format('CREATE TRIGGER no_mutate BEFORE UPDATE OR DELETE ON %s '
                   'FOR EACH ROW EXECUTE FUNCTION audit.reject_mutation()', target);
    EXECUTE format('CREATE TRIGGER no_truncate BEFORE TRUNCATE ON %s '
                   'FOR EACH STATEMENT EXECUTE FUNCTION audit.reject_mutation()', target);

    FOR part IN SELECT inhrelid::regclass FROM pg_inherits WHERE inhparent = target
    LOOP
      CALL audit.seal_partition(part);
    END LOOP;
  END
  $proc$
`;

/** The procedure as migration `1787227200000` created it, restored by `down`. */
const ENFORCE_APPEND_ONLY_AS_TASK_13_WROTE_IT = `
  CREATE OR REPLACE PROCEDURE audit.enforce_append_only(target regclass) LANGUAGE plpgsql AS $proc$
  DECLARE
    part regclass;
  BEGIN
    EXECUTE format(
      'REVOKE UPDATE, DELETE, TRUNCATE ON %s FROM PUBLIC, esg_app, esg_worker', target);

    EXECUTE format('CREATE TRIGGER no_mutate BEFORE UPDATE OR DELETE ON %s '
                   'FOR EACH ROW EXECUTE FUNCTION audit.reject_mutation()', target);
    EXECUTE format('CREATE TRIGGER no_truncate BEFORE TRUNCATE ON %s '
                   'FOR EACH STATEMENT EXECUTE FUNCTION audit.reject_mutation()', target);

    FOR part IN SELECT inhrelid::regclass FROM pg_inherits WHERE inhparent = target
    LOOP
      EXECUTE format('REVOKE ALL ON %s FROM PUBLIC, esg_app, esg_worker', part);
      EXECUTE format('CREATE TRIGGER no_truncate BEFORE TRUNCATE ON %s '
                     'FOR EACH STATEMENT EXECUTE FUNCTION audit.reject_mutation()', part);
      EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', part);
      EXECUTE format('ALTER TABLE %s FORCE ROW LEVEL SECURITY', part);
    END LOOP;
  END
  $proc$
`;
