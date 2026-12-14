import type { MigrationInterface, QueryRunner } from 'typeorm';

/** The months the table is created with, one partition each: December 2026 through December 2028. */
function monthsThrough2028(): ReadonlyArray<{ readonly name: string; readonly from: string; readonly to: string }> {
  const instant = (date: Date): string => `${date.toISOString().slice(0, 10)} 00:00:00+00`;
  const months: Array<{ name: string; from: string; to: string }> = [];
  for (let offset = 0; ; offset += 1) {
    const from = new Date(Date.UTC(2026, 11 + offset, 1));
    if (from.getUTCFullYear() > 2028) return months;
    const to = new Date(Date.UTC(2026, 12 + offset, 1));
    const name = `data_subject_request_${instant(from).slice(0, 7).replace('-', '_')}`;
    months.push({ name, from: instant(from), to: instant(to) });
  }
}

/** The stores the night keeps and cuts, as task 262's migration named them — restored by `down`. */
const PLAN_BEFORE = [
  `('audit.system_audit_log'::regclass,       'month', interval '24 months')`,
  `('audit.metering_event'::regclass,         'month', interval '24 months')`,
  `('core.field_change'::regclass,            'year',  NULL::interval)`,
  `('audit.support_access_log'::regclass,     'year',  NULL::interval)`,
  `('audit.monitor_report_opening'::regclass, 'year',  NULL::interval)`,
];

/** `CREATE OR REPLACE`, so the two functions that read the plan, and the owner-only privilege on it, stand as they are. */
const planOf = (stores: readonly string[]): string => `
  CREATE OR REPLACE FUNCTION audit.partition_plan()
    RETURNS TABLE (store regclass, step text, kept interval)
    LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $fn$
    VALUES ${stores.join(',\n           ')}
  $fn$
`;

/**
 * The record of a data-subject request, `audit.data_subject_request` (task 196; FR-207, NFR-28; `architecture.md`
 * §12.5.6's task-196 row, §12.5.7).
 *
 * **One row per request carried out, and one more per correction** (row (2)): a later row corrects an earlier one by
 * naming it in `corrects`, and neither is ever changed. `corrects` is a bare id and not a foreign key — a partitioned
 * table's key would have to include `recorded_at`, and the two rows leave on different nights.
 *
 * **It names no person** (row (5)): the ticket's reference, the kind, the two days and the categories, each list drawn
 * from one closed set. Nothing here is free text, so nothing personal can be typed in. Nor does it say who recorded it —
 * `audit.system_audit_log` does, for its 24 months — and it carries no `organization_id`, since a data subject is a
 * person and not a customer, so the parent has no row security to carry.
 *
 * **The database holds the shape, the writer the rest.** The `CHECK`s are the vocabulary, the dates' order, and the
 * lists' rules (row (3)): no category in both, something kept on an erasure and on nothing else, and something acted
 * on by every other kind. One standing record per ticket and kind is the writer's, under an advisory lock, because a
 * unique index on a partitioned table must include the partition key — the task-62 row (4)'s reason. Each vocabulary
 * is a literal because a migration is frozen history (root `CLAUDE.md`).
 *
 * **Append-only by privilege, partitions included**, and kept six years: monthly partitions with a default, sealed by
 * `audit.enforce_append_only`, and named in `audit.partition_plan()` with `interval '6 years'`, so the worker's nightly
 * upkeep makes its months ahead and cuts each once it ends six years behind (§12.5.6's task-262 row). `esg_app` may
 * write and read; the worker holds nothing here, since the upkeep's functions run as the owner.
 */
export class DataSubjectRequest1796774400000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE audit.data_subject_request (
        id              uuid        NOT NULL DEFAULT uuidv7(),
        recorded_at     timestamptz NOT NULL DEFAULT now(),
        reference       text        NOT NULL,
        kind            text        NOT NULL,
        received_on     date        NOT NULL,
        received_on_tz  text        NOT NULL,
        fulfilled_on    date        NOT NULL,
        fulfilled_on_tz text        NOT NULL,
        categories      text[]      NOT NULL,
        retained        text[]      NOT NULL,
        corrects        uuid,
        PRIMARY KEY (id, recorded_at),
        CONSTRAINT data_subject_request_reference_shape CHECK (reference ~ '^SR-[0-9]{6,}$'),
        CONSTRAINT data_subject_request_kind_known
          CHECK (kind IN ('access', 'rectification', 'erasure', 'portability')),
        CONSTRAINT data_subject_request_dates_ordered CHECK (fulfilled_on >= received_on),
        CONSTRAINT data_subject_request_categories_known CHECK (
          (categories || retained) <@ ARRAY[
            'profile', 'memberships', 'sessions', 'preferences', 'notifications', 'consents', 'support_requests',
            'report_content', 'calculator_inputs', 'exports', 'change_history', 'access_records', 'system_audit',
            'fiscal_records'
          ]::text[]
        ),
        CONSTRAINT data_subject_request_categories_apart CHECK (NOT (categories && retained)),
        CONSTRAINT data_subject_request_erasure_keeps CHECK ((kind = 'erasure') = (cardinality(retained) > 0)),
        CONSTRAINT data_subject_request_acted_on CHECK (kind = 'erasure' OR cardinality(categories) > 0)
      ) PARTITION BY RANGE (recorded_at)
    `);

    for (const month of monthsThrough2028()) {
      await queryRunner.query(`
        CREATE TABLE audit.${month.name} PARTITION OF audit.data_subject_request
          FOR VALUES FROM ('${month.from}') TO ('${month.to}')
      `);
    }
    await queryRunner.query(
      `CREATE TABLE audit.data_subject_request_default PARTITION OF audit.data_subject_request DEFAULT`,
    );

    // The writer's one-standing-record check reads the first, and whether a record was replaced the second.
    await queryRunner.query(
      `CREATE INDEX data_subject_request_reference_idx ON audit.data_subject_request (reference, kind)`,
    );
    await queryRunner.query(
      `CREATE INDEX data_subject_request_corrects_idx ON audit.data_subject_request (corrects) WHERE corrects IS NOT NULL`,
    );

    await queryRunner.query(`GRANT INSERT, SELECT ON audit.data_subject_request TO esg_app`);

    // After every partition above, so the procedure seals them all.
    await queryRunner.query(`CALL audit.enforce_append_only('audit.data_subject_request')`);
    await queryRunner.query(
      planOf([...PLAN_BEFORE, `('audit.data_subject_request'::regclass,   'month', interval '6 years')`]),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(planOf(PLAN_BEFORE));
    // The table takes its partitions, indexes, triggers and grants with it.
    await queryRunner.query(`DROP TABLE audit.data_subject_request`);
  }
}
