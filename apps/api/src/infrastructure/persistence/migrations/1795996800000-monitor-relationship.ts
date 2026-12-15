import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The monitoring organization's relationship to the companies it follows, and its officers' limits (tasks 245.1,
 * 245.2; FR-214, FR-215; `architecture.md` §12.5.6's task-245 row (2), (3), (8), (10)).
 *
 * **A monitor's relationship is the advisor's row** — `core.org_relationship`, `kind` `peer`, `organization_type`
 * `monitor`, the six states of 182/140 — with one thing the advisor's never is: **a request that names no organization
 * yet.** Where the name and address the monitor typed matched nothing, the row waits with `related_organization_id`
 * null, holding the address it invited and the typed name folded (`invited_name_key`, `organizationNameKey`'s value),
 * and binds once an organization of that name has the address as an active Organization Administrator (row (2)). So the
 * client column becomes nullable, and a row that names no client must carry what it waits for. *Declined* (row (10)): a
 * table of waiting requests beside the relationship, its states held twice.
 *
 * **One waiting request per monitor and address** (row (3)): a partial unique index over the lower-cased address, as
 * `org_relationship_open_key` is one open relationship per side and client; a withdrawn one (`ended`) leaves it.
 *
 * **The binding is a policy, not a function** (row (10); the task-116 row's (1) took the same view of the client's
 * half). An organization bound to the request — at its founding, or at a rename of it — may read and update a monitor's
 * waiting row whose address is one of its own active Organization Administrators', and must write itself as the client:
 * nothing else of the row is any organization's but the monitor's. `TO esg_app` alone, so the worker's membership
 * policy that reads this table (`membership_worker_advisor_select`) and this one never expand into each other.
 *
 * **An officer's limit is a row per limited officer** (row (8)): no row is every client, which is FR-214's default; a
 * row is exactly its clients; an empty array is none. An array rather than a row per client, because the absence of a
 * row has to mean *all* here where `core.advisor_staff_scope`'s absence means *none*, and a limit of none must still be
 * a row. A tenant table of the monitor's, audited per field as the staff scope is: who limited an officer is an access
 * decision the trail attributes.
 */
/**
 * The `down`'s one data step (task 164's rule): a waiting request names no client and cannot survive the column's
 * `NOT NULL` coming back, so it is deleted. **`FORCE` is lifted for the statement**: the owner meets its own policies,
 * and no `DELETE` policy admits an unbound statement, so without the pair it would delete nothing and the constraint
 * would then refuse the revert. Exported for `migration-data-steps.e2e-spec.ts`.
 */
export const deleteWaitingRequests = async (queryRunner: QueryRunner): Promise<void> => {
  await queryRunner.query(`ALTER TABLE core.org_relationship NO FORCE ROW LEVEL SECURITY`);
  await queryRunner.query(`DELETE FROM core.org_relationship WHERE related_organization_id IS NULL`);
  await queryRunner.query(`ALTER TABLE core.org_relationship FORCE ROW LEVEL SECURITY`);
};

export class MonitorRelationship1795996800000 implements MigrationInterface {
  private readonly bound = `NULLIF(current_setting('app.current_org', true), '')::uuid`;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE core.org_relationship
        ALTER COLUMN related_organization_id DROP NOT NULL,
        ADD COLUMN invited_email text,
        ADD COLUMN invited_name_key text,
        ADD CONSTRAINT org_relationship_client_or_waiting
          CHECK (related_organization_id IS NOT NULL OR (invited_email IS NOT NULL AND invited_name_key IS NOT NULL)),
        ADD CONSTRAINT org_relationship_invited_email_length
          CHECK (invited_email IS NULL OR char_length(invited_email) BETWEEN 3 AND 320),
        ADD CONSTRAINT org_relationship_invited_name_key_length
          CHECK (invited_name_key IS NULL OR char_length(invited_name_key) BETWEEN 1 AND 200)
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX org_relationship_waiting_key
        ON core.org_relationship (organization_id, lower(invited_email))
        WHERE related_organization_id IS NULL AND state = 'pending'
    `);
    await queryRunner.query(`
      CREATE INDEX org_relationship_waiting_name_idx
        ON core.org_relationship (invited_name_key)
        WHERE related_organization_id IS NULL AND state = 'pending'
    `);

    const addressedToBound = `
      related_organization_id IS NULL
      AND state = 'pending'
      AND lower(invited_email) IN (
        SELECT lower(a.email)
          FROM identity.membership m
          JOIN identity.account a ON a.id = m.account_id
         WHERE m.organization_id = ${this.bound}
           AND m.role = 'organization_administrator'
           AND m.status = 'active'
      )`;
    await queryRunner.query(`
      CREATE POLICY org_relationship_waiting_select ON core.org_relationship
        FOR SELECT TO esg_app USING (${addressedToBound})
    `);
    await queryRunner.query(`
      CREATE POLICY org_relationship_waiting_bind ON core.org_relationship
        FOR UPDATE TO esg_app
        USING (${addressedToBound})
        WITH CHECK (related_organization_id = ${this.bound})
    `);

    await queryRunner.query(`
      CREATE TABLE core.monitor_officer_limit (
        id                      uuid        PRIMARY KEY DEFAULT uuidv7(),
        organization_id         uuid        NOT NULL REFERENCES core.organization (id) ON DELETE CASCADE,
        account_id              uuid        NOT NULL,
        client_organization_ids uuid[]      NOT NULL DEFAULT '{}',
        created_at              timestamptz NOT NULL DEFAULT now(),
        updated_at              timestamptz NOT NULL DEFAULT now(),
        UNIQUE (organization_id, account_id)
      )
    `);
    await queryRunner.query(`ALTER TABLE core.monitor_officer_limit ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE core.monitor_officer_limit FORCE ROW LEVEL SECURITY`);
    for (const [name, command, clause] of [
      ['monitor_officer_limit_tenant_select', 'SELECT', 'USING'],
      ['monitor_officer_limit_tenant_insert', 'INSERT', 'WITH CHECK'],
      ['monitor_officer_limit_tenant_delete', 'DELETE', 'USING'],
    ] as const) {
      await queryRunner.query(`
        CREATE POLICY ${name} ON core.monitor_officer_limit FOR ${command} ${clause} (organization_id = ${this.bound})
      `);
    }
    await queryRunner.query(`
      CREATE POLICY monitor_officer_limit_tenant_update ON core.monitor_officer_limit
        FOR UPDATE USING (organization_id = ${this.bound}) WITH CHECK (organization_id = ${this.bound})
    `);
    await queryRunner.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON core.monitor_officer_limit TO esg_app`);
    await queryRunner.query(`
      CREATE TRIGGER capture_field_change
        AFTER INSERT OR UPDATE OR DELETE ON core.monitor_officer_limit
        FOR EACH ROW EXECUTE FUNCTION core.capture_field_change('organization_id', 'created_at', 'updated_at')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE core.monitor_officer_limit`);
    await queryRunner.query(`DROP POLICY org_relationship_waiting_bind ON core.org_relationship`);
    await queryRunner.query(`DROP POLICY org_relationship_waiting_select ON core.org_relationship`);
    await queryRunner.query(`DROP INDEX core.org_relationship_waiting_name_idx`);
    await queryRunner.query(`DROP INDEX core.org_relationship_waiting_key`);
    await deleteWaitingRequests(queryRunner);
    await queryRunner.query(`
      ALTER TABLE core.org_relationship
        DROP CONSTRAINT org_relationship_invited_name_key_length,
        DROP CONSTRAINT org_relationship_invited_email_length,
        DROP CONSTRAINT org_relationship_client_or_waiting,
        DROP COLUMN invited_name_key,
        DROP COLUMN invited_email,
        ALTER COLUMN related_organization_id SET NOT NULL
    `);
  }
}
