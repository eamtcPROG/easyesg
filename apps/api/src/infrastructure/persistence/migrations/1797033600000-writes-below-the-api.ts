import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Three writes the api never makes and the database let through, each refused where P-4 puts the guarantee (task 282;
 * `architecture.md` §12.5.6's task-282 row). None is reachable over HTTP; each was tried as `esg_app` and admitted.
 *
 * **The client's side of a relationship changes its own answer alone** (row (1)). `core.org_relationship` is one row
 * both organizations update (the task-116 row's (1)), and a policy can say which rows a side reaches, never which of
 * their columns: the client could move `organization_id` and become the firm, or rewrite a waiting request whole while
 * binding it. So a `BEFORE UPDATE` trigger compares row images, as `core.guard_monitor_report_request` does.
 *
 * - **A side that is not the owner's** may change, on a row that names its client, what the advisor's and the monitor's
 *   client statements set — the state and its moment, the entities, the expiry, the client's name, a decline's reason —
 *   and on a row still waiting, what the binding sets: the client and its name. `updated_at` goes with both.
 * - **The owner and an unbound statement pass**, each held by what already held it: the firm's and the monitor's own
 *   ending by the tenant policy; the worker's expiry by a column grant and its policy; `identity.erase_requester`, which
 *   binds no organization, by the erasure's policies.
 *
 * The lists name what may change, so a column added to the table later is refused to the client until it is listed.
 *
 * **A withdrawn report request names no report** (row (2)). The client's policy reaches no withdrawn row, so a
 * withdrawal that kept the naming would leave one the client could never clear. A `CHECK`, after a data step that
 * clears the naming of any row already withdrawn — what the withdrawal itself writes.
 *
 * **A grant given with a support request is over the giving organization's own report** (row (3)). The log is
 * append-only, so a row over another tenant's report would be kept for good. Asked of any row naming a report rather
 * than of the one kind that does today, and read under the writer's own policies: a deleted report is not there.
 *
 * The `down` takes the three refusals back and leaves the rows as they are: a naming the data step cleared stays
 * cleared, and its change trail keeps what it was.
 */
export class WritesBelowTheApi1797033600000 implements MigrationInterface {
  private readonly boundOrganization = `NULLIF(current_setting('app.current_org', true), '')::uuid`;

  private readonly boundMember = `NULLIF(current_setting('app.current_user', true), '')::uuid`;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE FUNCTION core.guard_relationship_client_side() RETURNS trigger LANGUAGE plpgsql AS $fn$
      DECLARE
        bound   uuid   := NULLIF(current_setting('app.current_org', true), '')::uuid;
        binding text[] := ARRAY['related_organization_id', 'client_name', 'updated_at'];
        answer  text[] := ARRAY['state', 'state_changed_at', 'entity_scope', 'expires_on', 'expires_on_tz',
                                'client_name', 'decline_reason', 'updated_at'];
      BEGIN
        IF bound IS NULL OR bound = OLD.organization_id THEN
          RETURN NEW;
        END IF;
        IF OLD.related_organization_id IS NULL THEN
          IF (to_jsonb(NEW) - binding) IS DISTINCT FROM (to_jsonb(OLD) - binding) THEN
            RAISE EXCEPTION 'a waiting request is bound to its company and nothing else of it changes'
              USING ERRCODE = 'insufficient_privilege';
          END IF;
        ELSIF (to_jsonb(NEW) - answer) IS DISTINCT FROM (to_jsonb(OLD) - answer) THEN
          RAISE EXCEPTION 'the client of a relationship changes its own answer alone'
            USING ERRCODE = 'insufficient_privilege';
        END IF;
        RETURN NEW;
      END
      $fn$
    `);
    await queryRunner.query(`
      CREATE TRIGGER guard_relationship_client_side BEFORE UPDATE ON core.org_relationship
        FOR EACH ROW EXECUTE FUNCTION core.guard_relationship_client_side()
    `);

    await clearWithdrawnNamings(queryRunner);
    await queryRunner.query(`
      ALTER TABLE core.monitor_report_request
        ADD CONSTRAINT monitor_report_request_withdrawn_unnamed
          CHECK (withdrawn_at IS NULL OR named_report_id IS NULL)
    `);

    await queryRunner.query(`DROP POLICY support_access_log_organization_insert ON audit.support_access_log`);
    await queryRunner.query(`
      CREATE POLICY support_access_log_organization_insert ON audit.support_access_log
        FOR INSERT WITH CHECK (
          organization_id = ${this.boundOrganization}
          AND entry_kind IN ('grant', 'decline', 'end', 'report_grant')
          AND actor_realm = 'organization'
          AND actor_id = ${this.boundMember}
          AND (
            report_id IS NULL
            OR EXISTS (
              SELECT 1 FROM core.report r
               WHERE r.id = support_access_log.report_id
                 AND r.organization_id = ${this.boundOrganization}
            )
          )
        )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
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
    await queryRunner.query(`
      ALTER TABLE core.monitor_report_request DROP CONSTRAINT monitor_report_request_withdrawn_unnamed
    `);
    await queryRunner.query(`DROP TRIGGER guard_relationship_client_side ON core.org_relationship`);
    await queryRunner.query(`DROP FUNCTION core.guard_relationship_client_side()`);
  }
}

/**
 * The `up`'s one data step (task 164's rule): a request withdrawn with its naming still on it loses the naming, as the
 * withdrawal would have written, and its change trail records the loss. **`FORCE` is lifted for the statement**: the
 * owner binds no organization, so under its own policies it would match nothing and the constraint would then refuse
 * the migration. Exported for `migration-data-steps.e2e-spec.ts`.
 */
export const clearWithdrawnNamings = async (queryRunner: QueryRunner): Promise<void> => {
  await queryRunner.query(`ALTER TABLE core.monitor_report_request NO FORCE ROW LEVEL SECURITY`);
  await queryRunner.query(`
    UPDATE core.monitor_report_request
       SET named_report_id = NULL, named_scope = NULL, named_at = NULL, updated_at = now()
     WHERE withdrawn_at IS NOT NULL AND named_report_id IS NOT NULL
  `);
  await queryRunner.query(`ALTER TABLE core.monitor_report_request FORCE ROW LEVEL SECURITY`);
};
