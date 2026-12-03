import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The advisor relationship's lifecycle on FR-14's typed edge (tasks 116.2, 116.3; FR-192 … FR-197, FR-203; §12.5.6's
 * task-182 advisor row, 182/140 … 182/146, and its task-116 row (1), (3)).
 *
 * **The states.** `pending` → `active` → `revoked`, `expired` or `ended`; `pending` → `declined` or `ended` (182/140).
 * A closed vocabulary the database owns, mirrored by `RELATIONSHIP_STATE`, in the shape task 78.1 established. An edge
 * that existed before this migration is in force, so the column is added `active` and then defaults to `pending`, the
 * state a request starts in.
 *
 * **The scope is a stored default of none** (FR-195 behaviour 2): `entity_scope` is the client's granted entity ids and
 * starts empty, so a grant that selected nothing grants nothing whatever the screen does. An array rather than a table:
 * 117.3 binds it per request as one setting, and an id of an entity later deleted names nothing.
 *
 * **The expiry is a legal date with the zone that determines it** (§7.9's `<field>`/`<field>_tz` pairing; task-116 row
 * (3)), both or neither. The last day is included; what it means as an instant is `domain/relationship-expiry.ts`'s one
 * definition, which the job and the entry check both read — the database states none.
 *
 * **One open relationship per firm and client** (182/146): the table's `UNIQUE (organization_id,
 * related_organization_id, kind)` becomes a partial unique index over `pending` and `active`, so after a decline, a
 * revocation, an expiry or an ending a new request is a new row and the earlier ones stay as records.
 *
 * **Both organizations read and update the row** (task-116 row (1)): the firm owns it (`organization_id`), the client
 * is `related_organization_id`, and the SELECT and UPDATE policies admit either side. INSERT and DELETE stay the
 * declaring side's. The row holds a state, the client's entity ids and a date — no business record of either tenant.
 *
 * **The client's name is copied onto the row** (task-116 row (9)): the firm cannot read the client's organization, so
 * the request writes the name the identifying lookup read, and the client's grant writes it again from its own record.
 *
 * **The worker expires a relationship unbound** (116.3): it lists active relationships carrying an expiry while no
 * organization is bound — task 37.3's directory shape — and may move an `active` row to `expired` and nothing else.
 */
export class AdvisorRelationship1795478400000 implements MigrationInterface {
  private readonly bound = `NULLIF(current_setting('app.current_org', true), '')::uuid`;
  private readonly unbound = `NULLIF(current_setting('app.current_org', true), '') IS NULL`;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE core.org_relationship
        ADD COLUMN state text NOT NULL DEFAULT 'active',
        ADD COLUMN entity_scope uuid[] NOT NULL DEFAULT '{}',
        ADD COLUMN expires_on date,
        ADD COLUMN expires_on_tz text,
        ADD COLUMN requested_by uuid DEFAULT NULLIF(current_setting('app.current_user', true), '')::uuid,
        ADD COLUMN state_changed_at timestamptz NOT NULL DEFAULT now(),
        ADD COLUMN decline_reason text,
        ADD COLUMN client_name text,
        ADD CONSTRAINT org_relationship_state_known
          CHECK (state IN ('pending', 'active', 'revoked', 'expired', 'declined', 'ended')),
        ADD CONSTRAINT org_relationship_expiry_zoned
          CHECK ((expires_on IS NULL) = (expires_on_tz IS NULL)),
        ADD CONSTRAINT org_relationship_decline_reason_length
          CHECK (decline_reason IS NULL OR char_length(decline_reason) BETWEEN 1 AND 500)
    `);
    await queryRunner.query(`ALTER TABLE core.org_relationship ALTER COLUMN state SET DEFAULT 'pending'`);

    // The unnamed UNIQUE's generated name is truncated past 63 characters, so it is looked up rather than spelled.
    await queryRunner.query(`
      DO $$
      DECLARE name text;
      BEGIN
        SELECT conname INTO STRICT name FROM pg_constraint
         WHERE conrelid = 'core.org_relationship'::regclass AND contype = 'u';
        EXECUTE format('ALTER TABLE core.org_relationship DROP CONSTRAINT %I', name);
      END $$
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX org_relationship_open_key
        ON core.org_relationship (organization_id, related_organization_id, kind)
        WHERE state IN ('pending', 'active')
    `);
    // The client side's reads predicate on `related_organization_id`; the firm's lead with `organization_id`, which the
    // index above serves.
    await queryRunner.query(`
      CREATE INDEX org_relationship_related_idx ON core.org_relationship (related_organization_id)
    `);

    for (const command of ['SELECT', 'UPDATE'] as const) {
      const name = `org_relationship_tenant_${command.toLowerCase()}`;
      await queryRunner.query(`DROP POLICY ${name} ON core.org_relationship`);
    }
    await queryRunner.query(`
      CREATE POLICY org_relationship_tenant_select ON core.org_relationship
        FOR SELECT USING (organization_id = ${this.bound} OR related_organization_id = ${this.bound})
    `);
    await queryRunner.query(`
      CREATE POLICY org_relationship_tenant_update ON core.org_relationship
        FOR UPDATE USING (organization_id = ${this.bound} OR related_organization_id = ${this.bound})
                WITH CHECK (organization_id = ${this.bound} OR related_organization_id = ${this.bound})
    `);

    await queryRunner.query(`
      CREATE POLICY org_relationship_worker_directory_select ON core.org_relationship
        FOR SELECT TO esg_worker USING (${this.unbound})
    `);
    await queryRunner.query(`
      CREATE POLICY org_relationship_worker_expire ON core.org_relationship
        FOR UPDATE TO esg_worker
        USING (${this.unbound} AND state = 'active' AND expires_on IS NOT NULL)
        WITH CHECK (state = 'expired')
    `);
    await queryRunner.query(`GRANT UPDATE (state, state_changed_at, updated_at) ON core.org_relationship TO esg_worker`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`REVOKE UPDATE (state, state_changed_at, updated_at) ON core.org_relationship FROM esg_worker`);
    await queryRunner.query(`DROP POLICY org_relationship_worker_expire ON core.org_relationship`);
    await queryRunner.query(`DROP POLICY org_relationship_worker_directory_select ON core.org_relationship`);
    for (const command of ['SELECT', 'UPDATE'] as const) {
      await queryRunner.query(`DROP POLICY org_relationship_tenant_${command.toLowerCase()} ON core.org_relationship`);
    }
    await queryRunner.query(`
      CREATE POLICY org_relationship_tenant_select ON core.org_relationship
        FOR SELECT USING (organization_id = ${this.bound})
    `);
    await queryRunner.query(`
      CREATE POLICY org_relationship_tenant_update ON core.org_relationship
        FOR UPDATE USING (organization_id = ${this.bound})
                WITH CHECK (organization_id = ${this.bound})
    `);
    await queryRunner.query(`DROP INDEX core.org_relationship_related_idx`);
    await queryRunner.query(`DROP INDEX core.org_relationship_open_key`);
    await queryRunner.query(`
      ALTER TABLE core.org_relationship
        ADD UNIQUE (organization_id, related_organization_id, kind),
        DROP CONSTRAINT org_relationship_decline_reason_length,
        DROP CONSTRAINT org_relationship_expiry_zoned,
        DROP CONSTRAINT org_relationship_state_known,
        DROP COLUMN client_name,
        DROP COLUMN decline_reason,
        DROP COLUMN state_changed_at,
        DROP COLUMN requested_by,
        DROP COLUMN expires_on_tz,
        DROP COLUMN expires_on,
        DROP COLUMN entity_scope,
        DROP COLUMN state
    `);
  }
}
