import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * `audit.monitor_report_opening` — each opening of a client's report by an officer of a monitoring organization (task
 * 246.1; FR-220 behaviour 3, AC-2, AC-3; UC-224 step 3; `architecture.md` §12.5.6's task-246 row (2)).
 *
 * **Built with its read and written by task 248's entry**, which decides how a read-only session is bound (OQ-62), so
 * **no runtime role may insert here yet**: no `INSERT` grant and no insert policy, both 248's. The client's
 * Organization Administrator reads, bound to the client.
 *
 * **Append-only and partitioned, by `audit.enforce_append_only`** — `audit.support_access_log`'s shape: yearly
 * partitions through 2028 with a default, so a write never fails for want of a partition, and nothing purges it.
 *
 * **`organization_id` is the client's**, whose record of who looked it is; the monitor's organization, the officer's
 * account and the report are bare `uuid`s, never foreign keys — the record must outlive each (FR-55), and the report
 * lives in another schema's table whose rows are deleted. **The monitor's name is kept as it read at the opening**: the
 * client cannot read another tenant's record, and the name of an organization is not a person's data. The officer is
 * named at the read through `identity.account`, an erased account reading as no name.
 */
export class MonitorReportOpening1796083200000 implements MigrationInterface {
  private readonly bound = `NULLIF(current_setting('app.current_org', true), '')::uuid`;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE audit.monitor_report_opening (
        id                      uuid        NOT NULL DEFAULT uuidv7(),
        occurred_at             timestamptz NOT NULL DEFAULT now(),
        organization_id         uuid        NOT NULL,
        monitor_organization_id uuid        NOT NULL,
        monitor_name            text        NOT NULL,
        officer_account_id      uuid        NOT NULL,
        report_id               uuid        NOT NULL,
        PRIMARY KEY (id, occurred_at)
      ) PARTITION BY RANGE (occurred_at)
    `);

    for (const year of [2026, 2027, 2028]) {
      await queryRunner.query(`
        CREATE TABLE audit.monitor_report_opening_${year} PARTITION OF audit.monitor_report_opening
          FOR VALUES FROM ('${year}-01-01 00:00:00+00') TO ('${year + 1}-01-01 00:00:00+00')
      `);
    }
    await queryRunner.query(`
      CREATE TABLE audit.monitor_report_opening_default PARTITION OF audit.monitor_report_opening DEFAULT
    `);
    // The client's page reads its own rows newest first.
    await queryRunner.query(`
      CREATE INDEX monitor_report_opening_organization_idx
        ON audit.monitor_report_opening (organization_id, occurred_at DESC)
    `);

    // On the parent only, as the system audit log's.
    await queryRunner.query(`GRANT SELECT ON audit.monitor_report_opening TO esg_app`);

    await queryRunner.query(`ALTER TABLE audit.monitor_report_opening ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE audit.monitor_report_opening FORCE ROW LEVEL SECURITY`);
    await queryRunner.query(`
      CREATE POLICY monitor_report_opening_client_select ON audit.monitor_report_opening
        FOR SELECT USING (organization_id = ${this.bound})
    `);

    // Last, so every partition above exists for the procedure to seal.
    await queryRunner.query(`CALL audit.enforce_append_only('audit.monitor_report_opening')`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Takes its partitions, triggers, policies and grants with it. Nothing writes it before task 248, so nothing is lost.
    await queryRunner.query(`DROP TABLE audit.monitor_report_opening`);
  }
}
