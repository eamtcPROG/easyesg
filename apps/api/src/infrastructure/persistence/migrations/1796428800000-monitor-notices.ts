import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * What FR-228's notices and reminders need of the database (task 251; `architecture.md` §12.5.6's task-251 row).
 *
 * **A reminder is a row, `core.monitor_request_reminder`**, owned by the monitor and naming the request it was sent
 * about, its sender and its moment (row (4)): the 24-hour bound is read from it, and S-47 says when a request was last
 * reminded. Immutable by grant — the request tier holds `SELECT` and `INSERT` and nothing else, and no `UPDATE` or
 * `DELETE` policy exists — so it is the record rather than a trail of one, and carries no per-field capture. It cascades
 * from its request, which no runtime role deletes. The note is the notice's, not this row's: it reaches the client's
 * centre and is kept there.
 *
 * **The worker reads open requests across monitors, unbound** (row (3)): the day's deadline sweep lists every open
 * request's due date before binding each client in turn — task 51.2's directory shape, a `SELECT` policy `TO esg_worker`
 * that holds only while no organization is bound, so no bound read is widened. `core.org_relationship` already carries
 * its own (task 116.3).
 *
 * **And reads a monitor's officer limits, bound to the monitor** (row (2)): the monitor's side of a notice is its
 * Administrators and each officer whose limit admits the client. The tenant policy already confines the read; the role
 * lacked the grant.
 */
export class MonitorNotices1796428800000 implements MigrationInterface {
  private readonly bound = `NULLIF(current_setting('app.current_org', true), '')::uuid`;
  private readonly unbound = `NULLIF(current_setting('app.current_org', true), '') IS NULL`;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE core.monitor_request_reminder (
        id              uuid        PRIMARY KEY DEFAULT uuidv7(),
        organization_id uuid        NOT NULL REFERENCES core.organization (id) ON DELETE CASCADE,
        request_id      uuid        NOT NULL REFERENCES core.monitor_report_request (id) ON DELETE CASCADE,
        sent_by         uuid,
        sent_at         timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX monitor_request_reminder_request_idx ON core.monitor_request_reminder (request_id, sent_at DESC)`,
    );
    await queryRunner.query(`ALTER TABLE core.monitor_request_reminder ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE core.monitor_request_reminder FORCE ROW LEVEL SECURITY`);
    await queryRunner.query(`
      CREATE POLICY monitor_request_reminder_tenant_select ON core.monitor_request_reminder
        FOR SELECT USING (organization_id = ${this.bound})
    `);
    await queryRunner.query(`
      CREATE POLICY monitor_request_reminder_tenant_insert ON core.monitor_request_reminder
        FOR INSERT WITH CHECK (
          organization_id = ${this.bound}
          AND EXISTS (SELECT 1 FROM core.monitor_report_request q
                       WHERE q.id = monitor_request_reminder.request_id AND q.organization_id = ${this.bound})
        )
    `);
    await queryRunner.query(`GRANT SELECT, INSERT ON core.monitor_request_reminder TO esg_app`);

    await queryRunner.query(`
      CREATE POLICY monitor_report_request_worker_directory_select ON core.monitor_report_request
        FOR SELECT TO esg_worker
        USING (${this.unbound})
    `);
    await queryRunner.query(`GRANT SELECT ON core.monitor_officer_limit TO esg_worker`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`REVOKE SELECT ON core.monitor_officer_limit FROM esg_worker`);
    await queryRunner.query(`DROP POLICY monitor_report_request_worker_directory_select ON core.monitor_report_request`);
    await queryRunner.query(`DROP TABLE core.monitor_request_reminder`);
  }
}
