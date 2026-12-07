import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * A monitoring organization's report request, and the one report its client names in answer (task 247.1; FR-221,
 * FR-222; `architecture.md` §12.5.6's task-247 row).
 *
 * **One row both sides read**, as the relationship is (the task-116 row's (1)): owned by the monitor
 * (`organization_id`), naming its relationship — and cascading from it — and the client (`client_organization_id`, the
 * key of the client's policies). Its `SELECT` and `UPDATE` policies admit either side and its `INSERT` the monitor
 * alone, and the insert must name an active monitoring relationship of the monitor's to that very client, so the client
 * column cannot be written to anyone else (row (a), (c)). No `DELETE`: a withdrawal is a moment, and the row stays.
 *
 * **Who may change what is a `BEFORE UPDATE` trigger comparing row images** (row (a)), as the period lock's compares:
 * the monitor moves the year, the scope, the due date and the withdrawal and may clear a naming but never set one; the
 * client sets and clears the naming and nothing else; any other statement — a cascade, or the client's own report
 * triggers under no binding — may only clear it. The identity columns move for nobody.
 *
 * **The client's update policy is the match** (row (2)): a naming must name a report of the bound client whose period's
 * fiscal year is the request's and whose scope is the request's or wider, holding that scope as `named_scope` — so a
 * naming the use case did not judge is refused below it (P-4). Its subquery reads the report and the period under the
 * client's own policies. **The policies name no role, on purpose**: `core.delete_report` runs as the table's owner, and
 * its deletion must still clear a naming through the client's policy — a policy `TO esg_app` would leave the owner,
 * under `FORCE`, matching no row at all. The worker holds no grant here and never reaches the report triggers below,
 * which fire on a change of scope or deletion alone, so task 44's caution about a role that cannot evaluate a policy
 * does not arise.
 *
 * **No path leaves a named report that no longer answers** (row (2)): the report's narrowing below the request, its
 * deletion and its period's change of fiscal year each clear the naming from a trigger on the report or the period, in
 * the client's own transaction. The named report is a bare `uuid` — a foreign key would bring this table under the
 * entity dimension's walk (the task-117 row (1)), and the monitor holds no entity of the client's — so the report's
 * deletion is a trigger too.
 *
 * **One open request per relationship and year** (row (b)): a partial unique index, which a withdrawal leaves.
 */
export class MonitorReportRequest1796169600000 implements MigrationInterface {
  private readonly bound = `NULLIF(current_setting('app.current_org', true), '')::uuid`;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE core.monitor_report_request (
        id                     uuid        PRIMARY KEY DEFAULT uuidv7(),
        organization_id        uuid        NOT NULL REFERENCES core.organization (id) ON DELETE CASCADE,
        relationship_id        uuid        NOT NULL REFERENCES core.org_relationship (id) ON DELETE CASCADE,
        client_organization_id uuid        NOT NULL REFERENCES core.organization (id) ON DELETE CASCADE,
        fiscal_year            int         NOT NULL,
        scope                  text        NOT NULL,
        due_date               date        NOT NULL,
        due_date_tz            text        NOT NULL,
        requested_by           uuid,
        named_report_id        uuid,
        named_scope            text,
        named_at               timestamptz,
        withdrawn_at           timestamptz,
        created_at             timestamptz NOT NULL DEFAULT now(),
        updated_at             timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT monitor_report_request_scope_known CHECK (scope IN ('basic', 'basic_and_comprehensive')),
        CONSTRAINT monitor_report_request_named_scope_known
          CHECK (named_scope IS NULL OR named_scope IN ('basic', 'basic_and_comprehensive')),
        CONSTRAINT monitor_report_request_year_plausible CHECK (fiscal_year BETWEEN 1900 AND 2200),
        CONSTRAINT monitor_report_request_naming_whole CHECK (
          (named_report_id IS NULL) = (named_scope IS NULL) AND (named_report_id IS NULL) = (named_at IS NULL)
        )
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX monitor_report_request_open_key
        ON core.monitor_report_request (relationship_id, fiscal_year) WHERE withdrawn_at IS NULL
    `);
    await queryRunner.query(`CREATE INDEX monitor_report_request_client_idx ON core.monitor_report_request (client_organization_id)`);
    await queryRunner.query(`
      CREATE INDEX monitor_report_request_named_idx
        ON core.monitor_report_request (named_report_id) WHERE named_report_id IS NOT NULL
    `);

    await queryRunner.query(`ALTER TABLE core.monitor_report_request ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE core.monitor_report_request FORCE ROW LEVEL SECURITY`);
    await queryRunner.query(`
      CREATE POLICY monitor_report_request_select ON core.monitor_report_request FOR SELECT
        USING (organization_id = ${this.bound} OR client_organization_id = ${this.bound})
    `);
    await queryRunner.query(`
      CREATE POLICY monitor_report_request_monitor_insert ON core.monitor_report_request FOR INSERT
        WITH CHECK (
          organization_id = ${this.bound}
          AND EXISTS (
            SELECT 1 FROM core.org_relationship r
             WHERE r.id = monitor_report_request.relationship_id
               AND r.organization_id = ${this.bound}
               AND r.related_organization_id = monitor_report_request.client_organization_id
               AND r.organization_type = 'monitor'
               AND r.state = 'active'
          )
        )
    `);
    await queryRunner.query(`
      CREATE POLICY monitor_report_request_monitor_update ON core.monitor_report_request FOR UPDATE
        USING (organization_id = ${this.bound}) WITH CHECK (organization_id = ${this.bound})
    `);
    await queryRunner.query(`
      CREATE POLICY monitor_report_request_client_update ON core.monitor_report_request FOR UPDATE
        USING (client_organization_id = ${this.bound} AND withdrawn_at IS NULL)
        WITH CHECK (
          client_organization_id = ${this.bound}
          AND (
            named_report_id IS NULL
            OR EXISTS (
              SELECT 1 FROM core.report r
                JOIN core.reporting_period p ON p.id = r.reporting_period_id
               WHERE r.id = monitor_report_request.named_report_id
                 AND r.organization_id = ${this.bound}
                 AND r.scope = monitor_report_request.named_scope
                 AND p.fiscal_year = monitor_report_request.fiscal_year
                 AND (r.scope = 'basic_and_comprehensive' OR monitor_report_request.scope = 'basic')
            )
          )
        )
    `);
    await queryRunner.query(`GRANT SELECT, INSERT, UPDATE ON core.monitor_report_request TO esg_app`);

    await queryRunner.query(`
      CREATE FUNCTION core.guard_monitor_report_request() RETURNS trigger LANGUAGE plpgsql AS $fn$
      DECLARE
        bound     uuid    := NULLIF(current_setting('app.current_org', true), '')::uuid;
        naming    text[]  := ARRAY['named_report_id', 'named_scope', 'named_at', 'updated_at'];
        asked     text[]  := ARRAY['fiscal_year', 'scope', 'due_date', 'due_date_tz', 'withdrawn_at', 'updated_at'];
        moved_ask boolean := (to_jsonb(NEW) - naming) IS DISTINCT FROM (to_jsonb(OLD) - naming);
        moved_key boolean := (to_jsonb(NEW) - naming - asked) IS DISTINCT FROM (to_jsonb(OLD) - naming - asked);
        sets_name boolean := NEW.named_report_id IS NOT NULL
                             AND (NEW.named_report_id, NEW.named_scope, NEW.named_at)
                                 IS DISTINCT FROM (OLD.named_report_id, OLD.named_scope, OLD.named_at);
      BEGIN
        IF moved_key THEN
          RAISE EXCEPTION 'a report request''s parties are fixed' USING ERRCODE = 'insufficient_privilege';
        END IF;
        IF OLD.withdrawn_at IS NOT NULL AND NEW.withdrawn_at IS DISTINCT FROM OLD.withdrawn_at THEN
          RAISE EXCEPTION 'a withdrawn report request stays withdrawn' USING ERRCODE = 'insufficient_privilege';
        END IF;
        IF bound IS NOT DISTINCT FROM OLD.organization_id THEN
          IF sets_name THEN
            RAISE EXCEPTION 'only the client names a report' USING ERRCODE = 'insufficient_privilege';
          END IF;
        ELSIF bound IS NOT DISTINCT FROM OLD.client_organization_id THEN
          IF moved_ask THEN
            RAISE EXCEPTION 'only the monitor changes what it asked' USING ERRCODE = 'insufficient_privilege';
          END IF;
        ELSIF moved_ask OR sets_name THEN
          RAISE EXCEPTION 'a report request may only lose its naming here' USING ERRCODE = 'insufficient_privilege';
        END IF;
        RETURN NEW;
      END
      $fn$
    `);
    await queryRunner.query(`
      CREATE TRIGGER guard_monitor_report_request BEFORE UPDATE ON core.monitor_report_request
        FOR EACH ROW EXECUTE FUNCTION core.guard_monitor_report_request()
    `);
    await queryRunner.query(`
      CREATE TRIGGER capture_field_change
        AFTER INSERT OR UPDATE OR DELETE ON core.monitor_report_request
        FOR EACH ROW EXECUTE FUNCTION core.capture_field_change('organization_id', 'created_at', 'updated_at')
    `);

    // The naming follows the report (row (2)): a narrowing below the request, a deletion or a period moved to another
    // year clears it; a scope change that still answers carries the report's scope onto the naming.
    const unname = `named_report_id = NULL, named_scope = NULL, named_at = NULL, updated_at = now()`;
    await queryRunner.query(`
      CREATE FUNCTION core.follow_named_report() RETURNS trigger LANGUAGE plpgsql AS $fn$
      BEGIN
        IF TG_OP = 'DELETE' THEN
          UPDATE core.monitor_report_request SET ${unname} WHERE named_report_id = OLD.id;
          RETURN NULL;
        END IF;
        IF NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL THEN
          UPDATE core.monitor_report_request SET ${unname} WHERE named_report_id = NEW.id;
        ELSIF NEW.scope IS DISTINCT FROM OLD.scope THEN
          UPDATE core.monitor_report_request SET ${unname}
           WHERE named_report_id = NEW.id AND NEW.scope = 'basic' AND scope = 'basic_and_comprehensive';
          UPDATE core.monitor_report_request SET named_scope = NEW.scope, updated_at = now()
           WHERE named_report_id = NEW.id;
        END IF;
        RETURN NULL;
      END
      $fn$
    `);
    await queryRunner.query(`
      CREATE TRIGGER follow_named_report AFTER UPDATE OF scope, deleted_at ON core.report
        FOR EACH ROW EXECUTE FUNCTION core.follow_named_report()
    `);
    await queryRunner.query(`
      CREATE TRIGGER follow_named_report_deletion AFTER DELETE ON core.report
        FOR EACH ROW EXECUTE FUNCTION core.follow_named_report()
    `);
    await queryRunner.query(`
      CREATE FUNCTION core.follow_named_period() RETURNS trigger LANGUAGE plpgsql AS $fn$
      BEGIN
        IF NEW.fiscal_year IS DISTINCT FROM OLD.fiscal_year THEN
          UPDATE core.monitor_report_request SET ${unname}
           WHERE named_report_id IN (SELECT r.id FROM core.report r WHERE r.reporting_period_id = NEW.id);
        END IF;
        RETURN NULL;
      END
      $fn$
    `);
    await queryRunner.query(`
      CREATE TRIGGER follow_named_period AFTER UPDATE OF fiscal_year ON core.reporting_period
        FOR EACH ROW EXECUTE FUNCTION core.follow_named_period()
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER follow_named_period ON core.reporting_period`);
    await queryRunner.query(`DROP FUNCTION core.follow_named_period()`);
    await queryRunner.query(`DROP TRIGGER follow_named_report_deletion ON core.report`);
    await queryRunner.query(`DROP TRIGGER follow_named_report ON core.report`);
    await queryRunner.query(`DROP FUNCTION core.follow_named_report()`);
    await queryRunner.query(`DROP TABLE core.monitor_report_request`);
    await queryRunner.query(`DROP FUNCTION core.guard_monitor_report_request()`);
  }
}
