import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * What `AuthGuard`'s one read needs to resolve a firm member into a client (task 117.1; FR-199, FR-191; §12.5.6's
 * task-117 row, *the resolver*).
 *
 * The identity read runs with `app.current_user` bound and `app.current_org` deliberately unset, as it must for
 * `organization_directory_select`. Under that binding neither the firm's relationships nor a staff member's scope rows
 * were readable — their policies admit only a bound organization. Two `SELECT` policies admit them **only while no
 * organization is bound**, `organization_directory_select`'s conjunct and for its reason, and only to `esg_app`:
 *
 * - `org_relationship_member_select` — a relationship the firm owns, to an active member of the firm. A member of the
 *   firm already reads every one of them once the firm is bound, so this widens nothing a member could not reach; the
 *   client's side keeps reading by `org_relationship_tenant_select` alone.
 * - `advisor_staff_scope_self_select` — a person's own scope rows, which name nothing but the person, the firm and a
 *   client the firm holds a relationship with.
 *
 * Neither admits a write. Named `TO esg_app`: the first reads `identity.membership`, which `esg_worker` holds no grant
 * on, and a permissive policy a role cannot evaluate blocks the whole table for it (task 44).
 */
export class AdvisorEntry1795737600000 implements MigrationInterface {
  private readonly unbound = `NULLIF(current_setting('app.current_org', true), '') IS NULL`;

  private readonly actor = `NULLIF(current_setting('app.current_user', true), '')::uuid`;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE POLICY org_relationship_member_select ON core.org_relationship
        FOR SELECT TO esg_app
        USING (
          ${this.unbound}
          AND EXISTS (SELECT 1
                        FROM identity.membership m
                       WHERE m.organization_id = org_relationship.organization_id
                         AND m.account_id = ${this.actor}
                         AND m.status = 'active')
        )
    `);
    await queryRunner.query(`
      CREATE POLICY advisor_staff_scope_self_select ON core.advisor_staff_scope
        FOR SELECT TO esg_app
        USING (${this.unbound} AND account_id = ${this.actor})
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP POLICY advisor_staff_scope_self_select ON core.advisor_staff_scope`);
    await queryRunner.query(`DROP POLICY org_relationship_member_select ON core.org_relationship`);
  }
}
