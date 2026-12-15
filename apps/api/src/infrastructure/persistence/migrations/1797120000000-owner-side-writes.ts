import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The owner's side of a relationship and of a report request, held to the statements it makes (task 283;
 * `architecture.md` §12.5.6's task-283 row). Task 282 refused the client's side what it never writes and let the owner
 * pass; each write refused below was then tried as `esg_app` bound to the firm or the monitor, and admitted.
 *
 * **The owner asks, and asks only** (row (1)). Its insert policy admits a row that is pending and carries nothing a
 * client answers with — no entities, no last day, no decline's reason. A row written already active was a grant no
 * client gave, and the entry check reads nothing but the row.
 *
 * **The owner ends, and ends only** (row (2)). `core.org_relationship`'s other `BEFORE UPDATE` guard, for the side
 * `core.guard_relationship_client_side` passes: the row goes from pending or active to `ended`, with its moment, and
 * nothing else of it changes. **A value and not only a column**, unlike the client's list: the firm's ending and a
 * firm granting its own request write the same column, so the column alone cannot tell them apart.
 *
 * - **An unbound statement passes**, held by what held it before: the worker's expiry by a column grant and its policy,
 *   `identity.erase_requester` by the erasure's policies.
 * - **The client's side passes here**, being the other trigger's. Which side a statement is on is the bound
 *   organization against the row as it was, in both.
 *
 * **A monitor's ask names no report** (row (3)). The naming is the client's, and the guard on the table refuses the
 * monitor one by `UPDATE` alone; the insert policy now asks it too. `monitor_report_request_naming_whole` makes the one
 * column enough for the three.
 *
 * Rows already there are untouched: a policy and a trigger judge a write, so there is no data step.
 */
export class OwnerSideWrites1797120000000 implements MigrationInterface {
  private readonly boundOrganization = `NULLIF(current_setting('app.current_org', true), '')::uuid`;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER POLICY org_relationship_tenant_insert ON core.org_relationship
        WITH CHECK (
          organization_id = ${this.boundOrganization}
          AND state = 'pending'
          AND entity_scope = '{}'
          AND expires_on IS NULL
          AND decline_reason IS NULL
        )
    `);

    await queryRunner.query(`
      CREATE FUNCTION core.guard_relationship_owner_side() RETURNS trigger LANGUAGE plpgsql AS $fn$
      DECLARE
        bound  uuid   := NULLIF(current_setting('app.current_org', true), '')::uuid;
        ending text[] := ARRAY['state', 'state_changed_at', 'updated_at'];
      BEGIN
        IF bound IS DISTINCT FROM OLD.organization_id THEN
          RETURN NEW;
        END IF;
        IF OLD.state NOT IN ('pending', 'active')
           OR NEW.state <> 'ended'
           OR (to_jsonb(NEW) - ending) IS DISTINCT FROM (to_jsonb(OLD) - ending) THEN
          RAISE EXCEPTION 'the owner of a relationship ends it and changes nothing else of it'
            USING ERRCODE = 'insufficient_privilege';
        END IF;
        RETURN NEW;
      END
      $fn$
    `);
    await queryRunner.query(`
      CREATE TRIGGER guard_relationship_owner_side BEFORE UPDATE ON core.org_relationship
        FOR EACH ROW EXECUTE FUNCTION core.guard_relationship_owner_side()
    `);

    await queryRunner.query(`
      ALTER POLICY monitor_report_request_monitor_insert ON core.monitor_report_request
        WITH CHECK (${this.askOverActiveRelationship} AND named_report_id IS NULL)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER POLICY monitor_report_request_monitor_insert ON core.monitor_report_request
        WITH CHECK (${this.askOverActiveRelationship})
    `);
    await queryRunner.query(`DROP TRIGGER guard_relationship_owner_side ON core.org_relationship`);
    await queryRunner.query(`DROP FUNCTION core.guard_relationship_owner_side()`);
    await queryRunner.query(`
      ALTER POLICY org_relationship_tenant_insert ON core.org_relationship
        WITH CHECK (organization_id = ${this.boundOrganization})
    `);
  }

  /** What task 247's policy asks of an ask, restated whole because `ALTER POLICY` replaces the expression. */
  private get askOverActiveRelationship(): string {
    return `
      organization_id = ${this.boundOrganization}
      AND EXISTS (
        SELECT 1 FROM core.org_relationship r
         WHERE r.id = monitor_report_request.relationship_id
           AND r.organization_id = ${this.boundOrganization}
           AND r.related_organization_id = monitor_report_request.client_organization_id
           AND r.organization_type = 'monitor'
           AND r.state = 'active'
      )
    `;
  }
}
