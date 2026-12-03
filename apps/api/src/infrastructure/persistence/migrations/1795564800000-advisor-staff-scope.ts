import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * A staff member's client scope in an advisor firm (task 116.6; FR-191, UC-197; §12.5.6's task-182 advisor row, 182/144,
 * and its task-116 row (7)).
 *
 * **A stored list that defaults to no client**: one row per staff member and client, so a member with no row reaches
 * none — the default is the absence of rows, not a flag. The Advisor Administrator is bound by no scope, which is the
 * entry check's reading (117.1), so nothing here names a role.
 *
 * **The member is a bare `uuid`, never a foreign key into `identity`** — §7.1 permits one cross-schema key and it is
 * not this one. A member removed from the firm keeps their rows harmlessly: entry asks the membership first. The
 * client is a key into `core.organization` that cascades, so an erased client takes its scope rows with it (NFR-28),
 * and nothing ties a row to a relationship: a scope may name a client while a request waits, and a relationship that
 * closes stops entry by its state with the scope untouched (row (7)).
 *
 * A tenant table of the firm's: `organization_id`, row security enabled and forced, policies on the bound organization,
 * and no `UPDATE` — a scope is replaced by deleting and inserting rows. **Audited per field** (P-11, FR-54): who gave a
 * colleague a client, and who took it away, is an access decision the trail attributes, so each row carries an `id` for
 * `core.capture_field_change` to name.
 */
export class AdvisorStaffScope1795564800000 implements MigrationInterface {
  private readonly bound = `NULLIF(current_setting('app.current_org', true), '')::uuid`;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE core.advisor_staff_scope (
        id                     uuid        PRIMARY KEY DEFAULT uuidv7(),
        organization_id        uuid        NOT NULL REFERENCES core.organization (id) ON DELETE CASCADE,
        account_id             uuid        NOT NULL,
        client_organization_id uuid        NOT NULL REFERENCES core.organization (id) ON DELETE CASCADE,
        created_at             timestamptz NOT NULL DEFAULT now(),
        UNIQUE (organization_id, account_id, client_organization_id),
        CONSTRAINT advisor_staff_scope_not_self CHECK (client_organization_id <> organization_id)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX advisor_staff_scope_client_idx ON core.advisor_staff_scope (client_organization_id)`,
    );
    await queryRunner.query(`ALTER TABLE core.advisor_staff_scope ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE core.advisor_staff_scope FORCE ROW LEVEL SECURITY`);
    await queryRunner.query(`
      CREATE POLICY advisor_staff_scope_tenant_select ON core.advisor_staff_scope
        FOR SELECT USING (organization_id = ${this.bound})
    `);
    await queryRunner.query(`
      CREATE POLICY advisor_staff_scope_tenant_insert ON core.advisor_staff_scope
        FOR INSERT WITH CHECK (organization_id = ${this.bound})
    `);
    await queryRunner.query(`
      CREATE POLICY advisor_staff_scope_tenant_delete ON core.advisor_staff_scope
        FOR DELETE USING (organization_id = ${this.bound})
    `);
    await queryRunner.query(`GRANT SELECT, INSERT, DELETE ON core.advisor_staff_scope TO esg_app`);
    await queryRunner.query(`
      CREATE TRIGGER capture_field_change
        AFTER INSERT OR UPDATE OR DELETE ON core.advisor_staff_scope
        FOR EACH ROW EXECUTE FUNCTION core.capture_field_change('organization_id', 'created_at')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE core.advisor_staff_scope`);
  }
}
