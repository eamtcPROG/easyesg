import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Support access given with a support request (task 238; FR-77 … FR-79, FR-212; `architecture.md` §12.5.6's task-238
 * row) — **a row of a new kind in the same log**, task 67.9's *the lifecycle has no table of its own*.
 *
 * **`report_grant`** is an Organization Administrator letting support read one report for 24 hours as they write to
 * it: the organization, the member as requester and as actor in the organization's realm, the support request's
 * reference as its ticket, and the report in **`report_id`**, the one column this adds. Its ends and its reads carry
 * its id as their request id, as an operator's grant's do, so the shape check for those kinds is unchanged.
 *
 * **Consent stays the database's.** The organization's insert policy admits a `report_grant` only for the bound
 * organization and only with the bound member as its actor; the platform's — the one an unbound connection meets —
 * still admits no grant of any kind.
 *
 * **The organization now reads its `access` rows** (the owner's answer, task-238 row (2); FR-79 behaviour 6 amended),
 * so S-16 lists every read made under its grants; an acquisition stays the platform's alone.
 *
 * **And the request records that its sender gave access** — `grants_support_access`, part of what travelled with it
 * (FR-212 behaviour 11) — so the worker's mail to support can say so without reading the log.
 */
export class SupportAccessWithRequest1795219200000 implements MigrationInterface {
  private readonly boundOrganization = `NULLIF(current_setting('app.current_org', true), '')::uuid`;

  private readonly boundMember = `NULLIF(current_setting('app.current_user', true), '')::uuid`;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE audit.support_access_log
        DROP CONSTRAINT support_access_log_row_shape,
        DROP CONSTRAINT support_access_log_entry_kind_known
    `);
    await queryRunner.query(`ALTER TABLE audit.support_access_log ADD COLUMN report_id uuid`);
    await queryRunner.query(`
      ALTER TABLE audit.support_access_log
        ADD CONSTRAINT support_access_log_entry_kind_known
          CHECK (entry_kind IN ('acquisition', 'request', 'grant', 'decline', 'end', 'access', 'report_grant')),
        ADD CONSTRAINT support_access_log_row_shape CHECK (
          CASE entry_kind
            WHEN 'acquisition' THEN purpose IS NOT NULL AND request_id IS NULL AND actor_id IS NULL
                                    AND report_id IS NULL
            WHEN 'request' THEN organization_id IS NOT NULL AND request_id IS NULL
                                AND ticket_reference IS NOT NULL AND reason IS NOT NULL AND report_id IS NULL
            WHEN 'grant' THEN organization_id IS NOT NULL AND request_id IS NOT NULL
                              AND actor_id IS NOT NULL AND actor_realm = 'organization' AND report_id IS NULL
            WHEN 'decline' THEN organization_id IS NOT NULL AND request_id IS NOT NULL
                                AND actor_id IS NOT NULL AND actor_realm = 'organization' AND report_id IS NULL
            WHEN 'end' THEN organization_id IS NOT NULL AND request_id IS NOT NULL
                            AND actor_id IS NOT NULL AND actor_realm IS NOT NULL AND report_id IS NULL
            WHEN 'access' THEN organization_id IS NOT NULL AND request_id IS NOT NULL AND purpose IS NOT NULL
                               AND report_id IS NULL
            WHEN 'report_grant' THEN organization_id IS NOT NULL AND request_id IS NULL
                                     AND actor_id IS NOT NULL AND actor_realm = 'organization'
                                     AND actor_id = requester_id
                                     AND ticket_reference IS NOT NULL AND report_id IS NOT NULL
            ELSE false
          END
        )
    `);

    await queryRunner.query(`DROP POLICY support_access_log_organization_insert ON audit.support_access_log`);
    await queryRunner.query(`
      CREATE POLICY support_access_log_organization_insert ON audit.support_access_log
        FOR INSERT WITH CHECK (
          organization_id = ${this.boundOrganization}
          AND entry_kind IN ('grant', 'decline', 'end', 'report_grant')
          AND actor_realm = 'organization'
          AND actor_id = ${this.boundMember}
        )
    `);
    await queryRunner.query(`DROP POLICY support_access_log_organization_select ON audit.support_access_log`);
    await queryRunner.query(`
      CREATE POLICY support_access_log_organization_select ON audit.support_access_log
        FOR SELECT USING (
          organization_id = ${this.boundOrganization}
          AND entry_kind IN ('request', 'grant', 'decline', 'end', 'access', 'report_grant')
        )
    `);

    await queryRunner.query(`
      ALTER TABLE identity.support_request
        ADD COLUMN grants_support_access boolean NOT NULL DEFAULT false,
        ADD CONSTRAINT support_request_access_names_report
          CHECK (NOT grants_support_access OR report_id IS NOT NULL)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE identity.support_request
        DROP CONSTRAINT support_request_access_names_report,
        DROP COLUMN grants_support_access
    `);

    await queryRunner.query(`DROP POLICY support_access_log_organization_select ON audit.support_access_log`);
    await queryRunner.query(`
      CREATE POLICY support_access_log_organization_select ON audit.support_access_log
        FOR SELECT USING (
          organization_id = ${this.boundOrganization}
          AND entry_kind IN ('request', 'grant', 'decline', 'end')
        )
    `);
    await queryRunner.query(`DROP POLICY support_access_log_organization_insert ON audit.support_access_log`);
    await queryRunner.query(`
      CREATE POLICY support_access_log_organization_insert ON audit.support_access_log
        FOR INSERT WITH CHECK (
          organization_id = ${this.boundOrganization}
          AND entry_kind IN ('grant', 'decline', 'end')
          AND actor_realm = 'organization'
          AND actor_id = ${this.boundMember}
        )
    `);

    // **Lossy**: the table this reverts to cannot hold a grant given with a request, nor the ends and reads made
    // under one, so they go — the 67.9 migration's account of why the trigger and `FORCE` are lifted for it.
    await deleteReportGrantRows(queryRunner);

    await queryRunner.query(`
      ALTER TABLE audit.support_access_log
        DROP CONSTRAINT support_access_log_row_shape,
        DROP CONSTRAINT support_access_log_entry_kind_known
    `);
    await queryRunner.query(`ALTER TABLE audit.support_access_log DROP COLUMN report_id`);
    await queryRunner.query(`
      ALTER TABLE audit.support_access_log
        ADD CONSTRAINT support_access_log_entry_kind_known
          CHECK (entry_kind IN ('acquisition', 'request', 'grant', 'decline', 'end', 'access')),
        ADD CONSTRAINT support_access_log_row_shape CHECK (
          CASE entry_kind
            WHEN 'acquisition' THEN purpose IS NOT NULL AND request_id IS NULL AND actor_id IS NULL
            WHEN 'request' THEN organization_id IS NOT NULL AND request_id IS NULL
                                AND ticket_reference IS NOT NULL AND reason IS NOT NULL
            WHEN 'grant' THEN organization_id IS NOT NULL AND request_id IS NOT NULL
                              AND actor_id IS NOT NULL AND actor_realm = 'organization'
            WHEN 'decline' THEN organization_id IS NOT NULL AND request_id IS NOT NULL
                                AND actor_id IS NOT NULL AND actor_realm = 'organization'
            WHEN 'end' THEN organization_id IS NOT NULL AND request_id IS NOT NULL
                            AND actor_id IS NOT NULL AND actor_realm IS NOT NULL
            WHEN 'access' THEN organization_id IS NOT NULL AND request_id IS NOT NULL AND purpose IS NOT NULL
            ELSE false
          END
        )
    `);
  }
}

/**
 * This migration's `down` data step (task 164's convention): every grant given with a request, and every row against
 * one. Exported so `test/migration-data-steps.e2e-spec.ts` can run it against rows; the SQL is the migration's own.
 */
export async function deleteReportGrantRows(queryRunner: QueryRunner): Promise<void> {
  await queryRunner.query(`ALTER TABLE audit.support_access_log NO FORCE ROW LEVEL SECURITY`);
  await queryRunner.query(`ALTER TABLE audit.support_access_log DISABLE TRIGGER no_mutate`);
  await queryRunner.query(`
    DELETE FROM audit.support_access_log
     WHERE request_id IN (SELECT id FROM audit.support_access_log WHERE entry_kind = 'report_grant')
        OR entry_kind = 'report_grant'
  `);
  await queryRunner.query(`ALTER TABLE audit.support_access_log ENABLE TRIGGER no_mutate`);
  await queryRunner.query(`ALTER TABLE audit.support_access_log FORCE ROW LEVEL SECURITY`);
}
