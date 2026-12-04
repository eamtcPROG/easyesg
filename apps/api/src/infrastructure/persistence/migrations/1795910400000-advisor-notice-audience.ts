import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Who a client's reporting notices reach through a relationship (task 121.2; UC-169, UC-170, UC-171; 182/135;
 * §12.5.6's task-121 row).
 *
 * The deadline, outstanding-report and report-update notices are raised on the worker bound to the client, where only
 * the client's own members are readable. A firm member holding edit access to the client is the firm's member, and
 * their staff scope the firm's row — neither readable bound to the client, and neither should become so: widening a
 * bound policy would widen every bound read of `identity.membership` the worker already makes. So the worker reads them
 * **while no organization is bound**, on a connection of its own, the day's sweep's shape (task 51.2), under two
 * `SELECT` policies `TO esg_worker` that hold only then:
 *
 * - `membership_worker_advisor_select` — an active or inactive membership of an organization that holds an advisor
 *   relationship, and no other: the people a relationship could carry into a client, never a company's own staff.
 * - `advisor_staff_scope_worker_directory_select` — every staff scope row, which names a person, a firm and a client.
 *
 * `org_relationship_worker_directory_select` (task 116.3) already admits the relationships. Neither admits a write, and
 * `esg_worker` gains `SELECT` on the staff scope for the second.
 */
export class AdvisorNoticeAudience1795910400000 implements MigrationInterface {
  private readonly unbound = `NULLIF(current_setting('app.current_org', true), '') IS NULL`;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE POLICY membership_worker_advisor_select ON identity.membership
        FOR SELECT TO esg_worker
        USING (
          ${this.unbound}
          AND EXISTS (SELECT 1
                        FROM core.org_relationship r
                       WHERE r.organization_id = membership.organization_id
                         AND r.kind = 'peer'
                         AND r.organization_type = 'advisor')
        )
    `);
    await queryRunner.query(`GRANT SELECT ON core.advisor_staff_scope TO esg_worker`);
    await queryRunner.query(`
      CREATE POLICY advisor_staff_scope_worker_directory_select ON core.advisor_staff_scope
        FOR SELECT TO esg_worker USING (${this.unbound})
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP POLICY advisor_staff_scope_worker_directory_select ON core.advisor_staff_scope`);
    await queryRunner.query(`REVOKE SELECT ON core.advisor_staff_scope FROM esg_worker`);
    await queryRunner.query(`DROP POLICY membership_worker_advisor_select ON identity.membership`);
  }
}
