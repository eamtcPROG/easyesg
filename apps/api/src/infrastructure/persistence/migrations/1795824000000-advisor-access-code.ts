import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The access code a company gives an advisory firm (task 119.5; FR-192, UC-198; §12.5.6's task-182 advisor row, 182/145,
 * and its task-119 row (2), (3)).
 *
 * **One row per organization, unique by it**: generating a code replaces the unused one, so an organization holds one
 * live code at most. The row's own `id` is what the change trail files it under; a regeneration keeps it. The row holds the code's SHA-256 and never the code, which the generation's answer carries once
 * (OQ-26 (7)); its end, an instant; who generated it, a bare `uuid` as every actor column into `identity` is; and the
 * organization's name, copied as the relationship copies a client's (§12.5.6's task-116 row (9)), so the firm that
 * presents the code reads no organization row.
 *
 * **The firm reads it by a fourth binding, `app.current_access_code`** — the presented code's hash, in hex — which two
 * policies `TO esg_app` read: a `SELECT` and a `DELETE`, each admitting only the row that hash names, the delete only
 * while the code has not ended. It is `invitation_bearer_select`'s shape (task 26.2) and for its reason carries no *no
 * organization bound* conjunct: knowing the code is the capability, and the firm's request is bound to the firm. A
 * request that never binds the setting gets `NULL` from `NULLIF`, and `code_hash = NULL` admits nothing, so no other
 * request is widened. **Spending is the delete**, on the firm's request's own transaction, before the relationship is
 * created: a refused request rolls it back and the code stays usable (row (3)). There is no `UPDATE` policy for the
 * bearer, so the firm can neither extend nor rewrite a code it holds.
 *
 * The organization's own reads and writes are the tenant policies, on the bound organization: the generation is an
 * upsert, which needs `SELECT`, `INSERT` and `UPDATE`.
 *
 * **Audited per field, the hash left out** — `identity.invitation`'s shape, whose token hash the trail never holds:
 * who gave a firm a way in, and when that code was replaced or spent, is an access decision FR-159 attributes, and a
 * regeneration overwrites the row's own `created_by`. The spend's deletion is attributed to the firm's person who
 * presented the code, filed under the client the row belongs to.
 */
export class AdvisorAccessCode1795824000000 implements MigrationInterface {
  private readonly bound = `NULLIF(current_setting('app.current_org', true), '')::uuid`;

  /** The presented code's SHA-256: `decode` rather than a cast, `NULLIF` so an unset binding matches nothing (26.2). */
  private readonly presented = `decode(NULLIF(current_setting('app.current_access_code', true), ''), 'hex')`;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE core.advisor_access_code (
        id                uuid        PRIMARY KEY DEFAULT uuidv7(),
        organization_id   uuid        NOT NULL UNIQUE REFERENCES core.organization (id) ON DELETE CASCADE,
        code_hash         bytea       NOT NULL UNIQUE,
        organization_name text        NOT NULL,
        expires_at        timestamptz NOT NULL,
        created_by        uuid,
        created_at        timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT advisor_access_code_hash_length CHECK (octet_length(code_hash) = 32),
        CONSTRAINT advisor_access_code_ends_after_creation CHECK (expires_at > created_at)
      )
    `);
    await queryRunner.query(`ALTER TABLE core.advisor_access_code ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE core.advisor_access_code FORCE ROW LEVEL SECURITY`);
    await queryRunner.query(`
      CREATE POLICY advisor_access_code_tenant_select ON core.advisor_access_code
        FOR SELECT USING (organization_id = ${this.bound})
    `);
    await queryRunner.query(`
      CREATE POLICY advisor_access_code_tenant_insert ON core.advisor_access_code
        FOR INSERT WITH CHECK (organization_id = ${this.bound})
    `);
    await queryRunner.query(`
      CREATE POLICY advisor_access_code_tenant_update ON core.advisor_access_code
        FOR UPDATE USING (organization_id = ${this.bound}) WITH CHECK (organization_id = ${this.bound})
    `);
    await queryRunner.query(`
      CREATE POLICY advisor_access_code_tenant_delete ON core.advisor_access_code
        FOR DELETE USING (organization_id = ${this.bound})
    `);
    await queryRunner.query(`
      CREATE POLICY advisor_access_code_bearer_select ON core.advisor_access_code
        FOR SELECT TO esg_app USING (code_hash = ${this.presented})
    `);
    await queryRunner.query(`
      CREATE POLICY advisor_access_code_bearer_delete ON core.advisor_access_code
        FOR DELETE TO esg_app USING (code_hash = ${this.presented} AND expires_at > now())
    `);
    await queryRunner.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON core.advisor_access_code TO esg_app`);
    await queryRunner.query(`
      CREATE TRIGGER capture_field_change
        AFTER INSERT OR UPDATE OR DELETE ON core.advisor_access_code
        FOR EACH ROW EXECUTE FUNCTION core.capture_field_change('organization_id', 'created_at', 'code_hash')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE core.advisor_access_code`);
  }
}
