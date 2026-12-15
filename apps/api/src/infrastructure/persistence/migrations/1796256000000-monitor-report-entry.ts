import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * An officer of a monitoring organization inside a client, read-only, over the reports the client named (task 248.1;
 * FR-225, FR-226, FR-220 behaviour 3; `architecture.md` §12.5.6's task-248 row, which closed OQ-62).
 *
 * **The report dimension of the isolation predicate** (row (1)). A request may bind a fourth setting,
 * `app.current_reports` — a `uuid[]` literal of the reports it may reach. Unset or empty it narrows nothing, which is
 * every member's, every advisor's and every worker's request; `{}` reaches no report. `core.report_in_scope` is its one
 * spelling, and each table a report reaches carries one `RESTRICTIVE` policy beside the entity dimension's, so every
 * permissive policy is untouched and still required (AD-2, DR-5):
 *
 * - `core.report` on its `id`, and the eleven tables that hang off a report on their `report_id`;
 * - `core.reporting_period` and `core.period_reopening`, a period holding a report the request can read;
 * - `core.entity_snapshot`, one such period references;
 * - `core.field_change`, for `SELECT`, a row of a report-reached table only where its record is itself readable.
 *
 * **Each test that reads another table sits inside a `CASE`** on the setting, so a request binding no reports never
 * evaluates the subquery, and each reads under the request's own policies — the period's sees only the reports in scope.
 * The entity dimension is derived from the reports by `setTenantContext`, not here.
 *
 * **The officer's own reads while no organization is bound** (row (b)), `TO esg_app`, beside task 117's two: the report
 * requests of a monitor the person is an active member of, and the person's own officer limit. Neither admits a write.
 *
 * **The opening's insert** (row (2)), `TO esg_app`: the bound client, the bound officer, and a report the client names
 * to that monitor on an open request of an active relationship. 246.1 built the table with no grant and no policy.
 */
export class MonitorReportEntry1796256000000 implements MigrationInterface {
  private readonly setting = `NULLIF(current_setting('app.current_reports', true), '')`;

  private readonly bound = `NULLIF(current_setting('app.current_org', true), '')::uuid`;

  private readonly actor = `NULLIF(current_setting('app.current_user', true), '')::uuid`;

  private readonly unbound = `NULLIF(current_setting('app.current_org', true), '') IS NULL`;

  /** The tables a report reaches through `report_id`. */
  private readonly children = [
    'report_disclosure_value',
    'report_derivation_input',
    'calc_source',
    'calc_run',
    'calc_input',
    'calc_result',
    'validation_run',
    'validation_module',
    'validation_finding',
    'export_artifact',
    'report_migration',
  ] as const;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE FUNCTION core.report_in_scope(report uuid) RETURNS boolean
        LANGUAGE sql STABLE PARALLEL SAFE AS $fn$
          SELECT ${this.setting} IS NULL OR report = ANY (${this.setting}::uuid[])
        $fn$
    `);
    // A period holding a report the request can read — read under the caller's own policies, so the report's restrictive
    // policy above is what decides. SECURITY INVOKER, the default, on purpose.
    await queryRunner.query(`
      CREATE FUNCTION core.period_in_report_scope(period uuid) RETURNS boolean
        LANGUAGE sql STABLE AS $fn$
          SELECT CASE WHEN ${this.setting} IS NULL THEN true
                      ELSE EXISTS (SELECT 1 FROM core.report r WHERE r.reporting_period_id = period) END
        $fn$
    `);
    for (const fn of ['report_in_scope(uuid)', 'period_in_report_scope(uuid)']) {
      await queryRunner.query(`GRANT EXECUTE ON FUNCTION core.${fn} TO esg_app, esg_worker`);
    }

    await queryRunner.query(`
      CREATE POLICY report_report_scope ON core.report AS RESTRICTIVE
        FOR ALL USING (core.report_in_scope(id)) WITH CHECK (core.report_in_scope(id))
    `);
    for (const table of this.children) {
      await queryRunner.query(`
        CREATE POLICY ${table}_report_scope ON core.${table} AS RESTRICTIVE
          FOR ALL USING (core.report_in_scope(report_id)) WITH CHECK (core.report_in_scope(report_id))
      `);
    }
    await queryRunner.query(`
      CREATE POLICY reporting_period_report_scope ON core.reporting_period AS RESTRICTIVE
        FOR ALL USING (core.period_in_report_scope(id)) WITH CHECK (core.period_in_report_scope(id))
    `);
    await queryRunner.query(`
      CREATE POLICY period_reopening_report_scope ON core.period_reopening AS RESTRICTIVE
        FOR ALL USING (core.period_in_report_scope(reporting_period_id))
        WITH CHECK (core.period_in_report_scope(reporting_period_id))
    `);
    await queryRunner.query(`
      CREATE POLICY entity_snapshot_report_scope ON core.entity_snapshot AS RESTRICTIVE
        FOR ALL
        USING (CASE WHEN ${this.setting} IS NULL THEN true
                    ELSE EXISTS (SELECT 1 FROM core.reporting_period p WHERE p.entity_snapshot_id = entity_snapshot.id) END)
        WITH CHECK (${this.setting} IS NULL)
    `);
    // The trail: a recorded row of a report-reached table is shown only where its record is a row the request reads.
    // Organization- and entity-level tables are the entity dimension's (migration 1795651200000).
    await queryRunner.query(`
      CREATE POLICY field_change_report_scope ON core.field_change AS RESTRICTIVE
        FOR SELECT USING (
          CASE WHEN ${this.setting} IS NULL THEN true
               ELSE CASE table_name
                      WHEN 'core.report' THEN core.report_in_scope(record_id)
                      WHEN 'core.reporting_period' THEN core.period_in_report_scope(record_id)
                      WHEN 'core.report_disclosure_value'
                        THEN EXISTS (SELECT 1 FROM core.report_disclosure_value v WHERE v.id = field_change.record_id)
                      WHEN 'core.report_derivation_input'
                        THEN EXISTS (SELECT 1 FROM core.report_derivation_input i WHERE i.id = field_change.record_id)
                      WHEN 'core.calc_source'
                        THEN EXISTS (SELECT 1 FROM core.calc_source s WHERE s.id = field_change.record_id)
                      ELSE true
                    END
          END
        )
    `);

    await queryRunner.query(`
      CREATE POLICY monitor_report_request_member_select ON core.monitor_report_request
        FOR SELECT TO esg_app
        USING (
          ${this.unbound}
          AND EXISTS (SELECT 1
                        FROM identity.membership m
                       WHERE m.organization_id = monitor_report_request.organization_id
                         AND m.account_id = ${this.actor}
                         AND m.status = 'active')
        )
    `);
    await queryRunner.query(`
      CREATE POLICY monitor_officer_limit_self_select ON core.monitor_officer_limit
        FOR SELECT TO esg_app
        USING (${this.unbound} AND account_id = ${this.actor})
    `);

    await queryRunner.query(`GRANT INSERT ON audit.monitor_report_opening TO esg_app`);
    await queryRunner.query(`
      CREATE POLICY monitor_report_opening_officer_insert ON audit.monitor_report_opening
        FOR INSERT TO esg_app
        WITH CHECK (
          monitor_report_opening.organization_id = ${this.bound}
          AND monitor_report_opening.officer_account_id = ${this.actor}
          AND EXISTS (SELECT 1
                        FROM core.monitor_report_request q
                        JOIN core.org_relationship r ON r.id = q.relationship_id
                       WHERE q.client_organization_id = monitor_report_opening.organization_id
                         AND q.organization_id = monitor_report_opening.monitor_organization_id
                         AND q.named_report_id = monitor_report_opening.report_id
                         AND q.withdrawn_at IS NULL
                         AND r.state = 'active')
        )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP POLICY monitor_report_opening_officer_insert ON audit.monitor_report_opening`);
    await queryRunner.query(`REVOKE INSERT ON audit.monitor_report_opening FROM esg_app`);
    await queryRunner.query(`DROP POLICY monitor_officer_limit_self_select ON core.monitor_officer_limit`);
    await queryRunner.query(`DROP POLICY monitor_report_request_member_select ON core.monitor_report_request`);
    await queryRunner.query(`DROP POLICY field_change_report_scope ON core.field_change`);
    await queryRunner.query(`DROP POLICY entity_snapshot_report_scope ON core.entity_snapshot`);
    await queryRunner.query(`DROP POLICY period_reopening_report_scope ON core.period_reopening`);
    await queryRunner.query(`DROP POLICY reporting_period_report_scope ON core.reporting_period`);
    for (const table of this.children) {
      await queryRunner.query(`DROP POLICY ${table}_report_scope ON core.${table}`);
    }
    await queryRunner.query(`DROP POLICY report_report_scope ON core.report`);
    await queryRunner.query(`DROP FUNCTION core.period_in_report_scope(uuid)`);
    await queryRunner.query(`DROP FUNCTION core.report_in_scope(uuid)`);
  }
}
