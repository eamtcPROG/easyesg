import type { MigrationInterface, QueryRunner } from 'typeorm';

/** The months the table is created with, one partition each: November 2026 through December 2028. */
function monthsThrough2028(): ReadonlyArray<{ readonly name: string; readonly from: string; readonly to: string }> {
  const instant = (date: Date): string => `${date.toISOString().slice(0, 10)} 00:00:00+00`;
  const months: Array<{ name: string; from: string; to: string }> = [];
  for (let offset = 0; ; offset += 1) {
    const from = new Date(Date.UTC(2026, 10 + offset, 1));
    if (from.getUTCFullYear() > 2028) return months;
    const to = new Date(Date.UTC(2026, 11 + offset, 1));
    months.push({ name: `metering_event_${instant(from).slice(0, 7).replace('-', '_')}`, from: instant(from), to: instant(to) });
  }
}

/**
 * FR-105's stream, `audit.metering_event` (tasks 62.1, 62.4; `architecture.md` §12.5.6's task-62 row, §9.6, DR-6).
 *
 * **Append-only by privilege, partitions included.** The table and every partition are created first, then
 * `audit.enforce_append_only` revokes `UPDATE`, `DELETE` and `TRUNCATE`, puts the row and statement triggers on the
 * parent and seals each partition — its own `TRUNCATE` trigger, row security on with no policy — since neither the
 * statement trigger nor row security reaches a partition (§7.7, task 13). A partition is a storage detail no runtime
 * role names: the grants are the parent's.
 *
 * **Monthly partitions** (row (3)), November 2026 through December 2028, and a default so an event is never lost for
 * want of one. Retention is 24 months (§12.5.7), cut to the month by `DETACH PARTITION` and `DROP TABLE`, since
 * `DELETE` is denied; creating later months and dropping expired ones is task 262's job.
 *
 * **No unique key on the event key**, because a unique index on a partitioned table must include `occurred_at`, and
 * a redelivery carries another instant. The writer de-duplicates instead, under a transaction-scoped lock on the key
 * (row (4)); the index below is what its check reads.
 *
 * **The segment is recorded as it stood** (row (2)): the interface locale of the member who acted, the report's
 * entity's legal form and its scope, so the stream answers FR-83 on its own. Each is checked against its vocabulary,
 * spelled here as literals because a migration is frozen history (root `CLAUDE.md`), and an export's event must
 * carry its report, scope and format. No `organization_id` foreign key: an event outlives the organization it
 * counts, as every row in `audit` does.
 */
export class MeteringEvent1794441600000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE audit.metering_event (
        id               uuid        NOT NULL DEFAULT uuidv7(),
        occurred_at      timestamptz NOT NULL DEFAULT now(),
        organization_id  uuid        NOT NULL,
        action           text        NOT NULL,
        quantity         integer     NOT NULL,
        event_key        text        NOT NULL,
        report_id        uuid,
        interface_locale text,
        legal_form       text,
        report_scope     text,
        export_format    text,
        PRIMARY KEY (id, occurred_at),
        CONSTRAINT metering_event_action_key CHECK (action ~ '^[a-z][a-z0-9_]*(\\.[a-z][a-z0-9_]*)+$'),
        CONSTRAINT metering_event_quantity_positive CHECK (quantity > 0),
        CONSTRAINT metering_event_key_shape CHECK (length(event_key) BETWEEN 1 AND 200),
        CONSTRAINT metering_event_locale_known CHECK (interface_locale IN ('ro', 'en', 'ru')),
        CONSTRAINT metering_event_legal_form_key CHECK (legal_form ~ '^[a-z][a-z0-9_]*$'),
        CONSTRAINT metering_event_scope_known CHECK (report_scope IN ('basic', 'basic_and_comprehensive')),
        CONSTRAINT metering_event_format_known CHECK (export_format IN ('pdf', 'xlsx')),
        CONSTRAINT metering_event_export_complete CHECK (
          action <> 'report.export_completed'
          OR (report_id IS NOT NULL AND report_scope IS NOT NULL AND export_format IS NOT NULL)
        ),
        CONSTRAINT metering_event_first_value_complete CHECK (
          action <> 'report.first_value_saved' OR (report_id IS NOT NULL AND report_scope IS NOT NULL)
        )
      ) PARTITION BY RANGE (occurred_at)
    `);

    for (const month of monthsThrough2028()) {
      await queryRunner.query(`
        CREATE TABLE audit.${month.name} PARTITION OF audit.metering_event
          FOR VALUES FROM ('${month.from}') TO ('${month.to}')
      `);
    }
    await queryRunner.query(`CREATE TABLE audit.metering_event_default PARTITION OF audit.metering_event DEFAULT`);

    // The writer's de-duplication reads it (row (4)); 69.1 reads the stream by organization and time.
    await queryRunner.query(`CREATE INDEX metering_event_key_idx ON audit.metering_event (event_key)`);
    await queryRunner.query(
      `CREATE INDEX metering_event_organization_idx ON audit.metering_event (organization_id, occurred_at)`,
    );

    await queryRunner.query(`GRANT INSERT, SELECT ON audit.metering_event TO esg_app, esg_worker`);
    await queryRunner.query(`GRANT SELECT ON audit.metering_event TO esg_admin_ro`);

    // Tenant-scoped like every table carrying organization_id (AD-2): an event is written inside its organization's
    // transaction, on the request tier or in the worker's `TENANT_WORK`, and read back only there. 69.1 reads across
    // organizations as `esg_admin_ro`, which bypasses row security.
    const boundOrganization = `NULLIF(current_setting('app.current_org', true), '')::uuid`;
    await queryRunner.query(`ALTER TABLE audit.metering_event ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE audit.metering_event FORCE ROW LEVEL SECURITY`);
    await queryRunner.query(`
      CREATE POLICY metering_event_tenant_select ON audit.metering_event
        FOR SELECT USING (organization_id = ${boundOrganization})
    `);
    await queryRunner.query(`
      CREATE POLICY metering_event_tenant_insert ON audit.metering_event
        FOR INSERT WITH CHECK (organization_id = ${boundOrganization})
    `);

    // Last, so every partition above is present for the procedure to seal.
    await queryRunner.query(`CALL audit.enforce_append_only('audit.metering_event')`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // The table takes its partitions, indexes, triggers, policies and grants with it.
    await queryRunner.query(`DROP TABLE audit.metering_event`);
  }
}
