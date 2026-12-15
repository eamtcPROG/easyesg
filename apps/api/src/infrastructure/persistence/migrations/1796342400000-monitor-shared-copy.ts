import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The shared-figures copy: a monitoring organization's own rows holding what its clients share with it (task 249.1;
 * FR-229, the data half of FR-224; D-18; `architecture.md` §12.5.6's monitoring row (6) and the task-249 row).
 *
 * **Two tables, both the monitor's tenant, under the policy every core table has.** `core.monitor_shared_report` is the
 * progress row, one per request whose named report is shared (OQ-63): the report's state, draft or filed, its roll-up's
 * completion status and percentage, and its filed date. `core.monitor_shared_figure` is one row per numeric figure of
 * that report: client, request, taxonomy element with its axis member and position, value, unit and state. Their
 * policies are `organization_id` equal to the bound organization and nothing else — **no clause admits a client, a
 * grant or a role** (AD-2, DR-5), so a monitor's board, table and totals are ordinary tenant reads and a client reads
 * none of it. The worker writes them; the request tier and the console read them.
 *
 * **The keys make three facts the database's.** A progress row names its request by `(id, organization_id,
 * relationship_id, client_organization_id)`, so it cannot sit in a tenant, a relationship or under a client its request
 * does not name, and goes when the request does. A figure names its progress row by the same key **and its state**,
 * with `ON UPDATE CASCADE`: a figure cannot disagree with its report about draft or filed, and a filed mark set or
 * withdrawn is one update of the progress row. And the named report is a bare `uuid`, as on the request — a foreign key
 * from the monitor's tenant into the client's report would bring the client's deletion and lock into the copy, which
 * the worker follows instead.
 *
 * **What makes the copy stale is the database's to say** (the task-249 row (1)). Every path that writes a report's
 * values — the wizard, the derivations, the calculator's run, an override, a taxonomy migration and its restore, which
 * is a function of its own — writes `core.report_disclosure_value`, so a statement trigger there catches them all, where
 * a call in each writer would be one more thing the next writer forgets. Beside it: a validation run (the roll-up), the
 * filed mark, a request's naming or withdrawal, and a monitoring relationship's state. Each writes one
 * `monitor.shared_copy_stale` outbox row per relationship and transaction, on the writer's own transaction (AD-6), and
 * the worker brings the relationship's copy in step from the source. The payload names the relationship and nothing it
 * holds: the worker reads the values, so a job never carries a stale one.
 *
 * **Every function here is `SECURITY DEFINER`, and no role may call one**: the triggers fire in the worker's units as
 * well as the request tier's — a migration run writes values, a notice sweep writes a validation run — and neither
 * runtime role holds a grant on the outbox's insert for another organization, nor `esg_worker` on the requests the value
 * triggers read. A trigger function runs as its caller unless it is a definer, and one cannot be called but as a
 * trigger, so the two writing functions keep `EXECUTE` from every role and stay reachable only through a change. As the
 * tables' owner under `FORCE`, they still read only what the bound organization's policies admit, so a client's save
 * finds only the requests naming its own reports.
 */
export class MonitorSharedCopy1796342400000 implements MigrationInterface {
  private readonly bound = `NULLIF(current_setting('app.current_org', true), '')::uuid`;
  private readonly stale = 'monitor.shared_copy_stale';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE core.monitor_report_request
        ADD CONSTRAINT monitor_report_request_parties_key
        UNIQUE (id, organization_id, relationship_id, client_organization_id)
    `);

    await queryRunner.query(`
      CREATE TABLE core.monitor_shared_report (
        request_id             uuid        PRIMARY KEY,
        organization_id        uuid        NOT NULL REFERENCES core.organization (id) ON DELETE CASCADE,
        relationship_id        uuid        NOT NULL,
        client_organization_id uuid        NOT NULL REFERENCES core.organization (id) ON DELETE CASCADE,
        report_id              uuid        NOT NULL,
        report_state           text        NOT NULL,
        completion_status      text        NOT NULL,
        completion_percent     smallint,
        filed_on               date,
        filed_on_tz            text,
        copied_at              timestamptz NOT NULL DEFAULT now(),
        FOREIGN KEY (request_id, organization_id, relationship_id, client_organization_id)
          REFERENCES core.monitor_report_request (id, organization_id, relationship_id, client_organization_id)
          ON DELETE CASCADE,
        CONSTRAINT monitor_shared_report_state_key
          UNIQUE (request_id, organization_id, client_organization_id, report_state),
        CONSTRAINT monitor_shared_report_state_known CHECK (report_state IN ('draft', 'filed')),
        CONSTRAINT monitor_shared_report_completion_known
          CHECK (completion_status IN ('not_started', 'in_progress', 'complete')),
        CONSTRAINT monitor_shared_report_percent_range
          CHECK (completion_percent IS NULL OR completion_percent BETWEEN 0 AND 100),
        CONSTRAINT monitor_shared_report_filing_whole CHECK (
          (filed_on IS NULL) = (filed_on_tz IS NULL) AND (filed_on IS NULL) = (report_state = 'draft')
        ),
        CONSTRAINT monitor_shared_report_zone_named CHECK (filed_on_tz IS NULL OR filed_on_tz <> '')
      )
    `);
    await queryRunner.query(`CREATE INDEX monitor_shared_report_relationship_idx ON core.monitor_shared_report (relationship_id)`);

    await queryRunner.query(`
      CREATE TABLE core.monitor_shared_figure (
        organization_id        uuid    NOT NULL,
        request_id             uuid    NOT NULL,
        client_organization_id uuid    NOT NULL,
        report_state           text    NOT NULL,
        element_key            text    NOT NULL,
        dimension_key          text    NOT NULL DEFAULT '',
        ordinal                int     NOT NULL DEFAULT 0,
        value_numeric          numeric NOT NULL,
        unit_code              text,
        PRIMARY KEY (request_id, element_key, dimension_key, ordinal),
        FOREIGN KEY (request_id, organization_id, client_organization_id, report_state)
          REFERENCES core.monitor_shared_report (request_id, organization_id, client_organization_id, report_state)
          ON UPDATE CASCADE ON DELETE CASCADE,
        CONSTRAINT monitor_shared_figure_element_named CHECK (element_key <> ''),
        CONSTRAINT monitor_shared_figure_ordinal_non_negative CHECK (ordinal >= 0)
      )
    `);
    await queryRunner.query(`
      CREATE INDEX monitor_shared_figure_element_idx ON core.monitor_shared_figure (organization_id, element_key)
    `);

    for (const table of ['monitor_shared_report', 'monitor_shared_figure']) {
      await queryRunner.query(`ALTER TABLE core.${table} ENABLE ROW LEVEL SECURITY`);
      await queryRunner.query(`ALTER TABLE core.${table} FORCE ROW LEVEL SECURITY`);
      for (const statement of [
        `CREATE POLICY ${table}_tenant_select ON core.${table} FOR SELECT USING (organization_id = ${this.bound})`,
        `CREATE POLICY ${table}_tenant_insert ON core.${table} FOR INSERT WITH CHECK (organization_id = ${this.bound})`,
        `CREATE POLICY ${table}_tenant_update ON core.${table} FOR UPDATE
           USING (organization_id = ${this.bound}) WITH CHECK (organization_id = ${this.bound})`,
        `CREATE POLICY ${table}_tenant_delete ON core.${table} FOR DELETE USING (organization_id = ${this.bound})`,
      ]) {
        await queryRunner.query(statement);
      }
      await queryRunner.query(`GRANT SELECT ON core.${table} TO esg_app, esg_admin_ro`);
      await queryRunner.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON core.${table} TO esg_worker`);
    }
    // The worker reads a monitor's own requests, bound to it, to learn which reports it is shared.
    await queryRunner.query(`GRANT SELECT ON core.monitor_report_request TO esg_worker`);

    // ── What makes the copy stale ──────────────────────────────────────────────────────────────────────────────────
    //
    // One row per relationship and transaction: the key carries the transaction's id, so a step saved as ten
    // statements, or a value write and a validation run in one transaction, is one job.
    const key = (relationship: string) =>
      `'monitor-copy/' || ${relationship} || '/tx-' || pg_current_xact_id()::text`;
    await queryRunner.query(`
      CREATE FUNCTION core.monitor_copy_stale_for_reports(reports uuid[]) RETURNS void
        LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $fn$
          INSERT INTO audit.outbox_event (organization_id, event_type, payload, idempotency_key)
          SELECT DISTINCT q.organization_id, '${this.stale}',
                 jsonb_build_object('relationshipId', q.relationship_id), ${key('q.relationship_id')}
            FROM core.monitor_report_request q
            JOIN core.org_relationship r ON r.id = q.relationship_id
           WHERE q.named_report_id = ANY(reports)
             AND q.withdrawn_at IS NULL
             AND r.state = 'active'
          ON CONFLICT (idempotency_key) DO NOTHING
        $fn$
    `);
    await queryRunner.query(`
      CREATE FUNCTION core.monitor_copy_stale_for_relationship(monitor uuid, relationship uuid) RETURNS void
        LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $fn$
          INSERT INTO audit.outbox_event (organization_id, event_type, payload, idempotency_key)
          VALUES (monitor, '${this.stale}', jsonb_build_object('relationshipId', relationship), ${key('relationship')})
          ON CONFLICT (idempotency_key) DO NOTHING
        $fn$
    `);
    for (const fn of ['monitor_copy_stale_for_reports(uuid[])', 'monitor_copy_stale_for_relationship(uuid, uuid)']) {
      await queryRunner.query(`REVOKE ALL ON FUNCTION core.${fn} FROM PUBLIC`);
    }

    // A statement's changed rows, under one name whatever the event: a statement trigger may name its transition
    // tables for one event alone, so the value table carries three triggers over this one function.
    await queryRunner.query(`
      CREATE FUNCTION core.monitor_copy_follow_reports() RETURNS trigger
        LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $fn$
      BEGIN
        PERFORM core.monitor_copy_stale_for_reports(ARRAY(SELECT DISTINCT report_id FROM changed));
        RETURN NULL;
      END
      $fn$
    `);
    for (const [event, transition] of [
      ['INSERT', 'NEW'],
      ['UPDATE', 'NEW'],
      ['DELETE', 'OLD'],
    ] as const) {
      await queryRunner.query(`
        CREATE TRIGGER monitor_copy_follow_values_${event.toLowerCase()}
          AFTER ${event} ON core.report_disclosure_value
          REFERENCING ${transition} TABLE AS changed
          FOR EACH STATEMENT EXECUTE FUNCTION core.monitor_copy_follow_reports()
      `);
    }
    // The roll-up: a run replaces its row, so its insert is the moment it changed.
    await queryRunner.query(`
      CREATE TRIGGER monitor_copy_follow_roll_up
        AFTER INSERT ON core.validation_run
        REFERENCING NEW TABLE AS changed
        FOR EACH STATEMENT EXECUTE FUNCTION core.monitor_copy_follow_reports()
    `);

    await queryRunner.query(`
      CREATE FUNCTION core.monitor_copy_follow_filing() RETURNS trigger
        LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $fn$
      BEGIN
        PERFORM core.monitor_copy_stale_for_reports(ARRAY[NEW.id]);
        RETURN NULL;
      END
      $fn$
    `);
    await queryRunner.query(`
      CREATE TRIGGER monitor_copy_follow_filing AFTER UPDATE OF filed_on ON core.report
        FOR EACH ROW WHEN (OLD.filed_on IS DISTINCT FROM NEW.filed_on)
        EXECUTE FUNCTION core.monitor_copy_follow_filing()
    `);

    await queryRunner.query(`
      CREATE FUNCTION core.monitor_copy_follow_relationship() RETURNS trigger
        LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $fn$
      BEGIN
        IF TG_TABLE_NAME = 'org_relationship' THEN
          PERFORM core.monitor_copy_stale_for_relationship(NEW.organization_id, NEW.id);
        ELSE
          PERFORM core.monitor_copy_stale_for_relationship(NEW.organization_id, NEW.relationship_id);
        END IF;
        RETURN NULL;
      END
      $fn$
    `);
    // A naming set, cleared or moved — by the client, by a change or withdrawal of the monitor's, or by the report's own
    // triggers — and a withdrawal.
    await queryRunner.query(`
      CREATE TRIGGER monitor_copy_follow_request AFTER UPDATE ON core.monitor_report_request
        FOR EACH ROW WHEN (OLD.named_report_id IS DISTINCT FROM NEW.named_report_id
                           OR OLD.withdrawn_at IS DISTINCT FROM NEW.withdrawn_at)
        EXECUTE FUNCTION core.monitor_copy_follow_relationship()
    `);
    // A grant, a revocation, an end and an expiry — the night's included, which runs bound to nobody.
    await queryRunner.query(`
      CREATE TRIGGER monitor_copy_follow_relationship AFTER UPDATE OF state ON core.org_relationship
        FOR EACH ROW WHEN (NEW.organization_type = 'monitor' AND OLD.state IS DISTINCT FROM NEW.state)
        EXECUTE FUNCTION core.monitor_copy_follow_relationship()
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER monitor_copy_follow_relationship ON core.org_relationship`);
    await queryRunner.query(`DROP TRIGGER monitor_copy_follow_request ON core.monitor_report_request`);
    await queryRunner.query(`DROP FUNCTION core.monitor_copy_follow_relationship()`);
    await queryRunner.query(`DROP TRIGGER monitor_copy_follow_filing ON core.report`);
    await queryRunner.query(`DROP FUNCTION core.monitor_copy_follow_filing()`);
    await queryRunner.query(`DROP TRIGGER monitor_copy_follow_roll_up ON core.validation_run`);
    for (const event of ['insert', 'update', 'delete']) {
      await queryRunner.query(`DROP TRIGGER monitor_copy_follow_values_${event} ON core.report_disclosure_value`);
    }
    await queryRunner.query(`DROP FUNCTION core.monitor_copy_follow_reports()`);
    await queryRunner.query(`DROP FUNCTION core.monitor_copy_stale_for_relationship(uuid, uuid)`);
    await queryRunner.query(`DROP FUNCTION core.monitor_copy_stale_for_reports(uuid[])`);
    // Events no worker has taken yet would name a job no handler claims once this is reverted.
    await queryRunner.query(`DELETE FROM audit.outbox_event WHERE event_type = '${this.stale}' AND dispatched_at IS NULL`);
    await queryRunner.query(`REVOKE SELECT ON core.monitor_report_request FROM esg_worker`);
    // Lossy by design: the copy is derived, and filling it again is the worker's from the source.
    await queryRunner.query(`DROP TABLE core.monitor_shared_figure`);
    await queryRunner.query(`DROP TABLE core.monitor_shared_report`);
    await queryRunner.query(`ALTER TABLE core.monitor_report_request DROP CONSTRAINT monitor_report_request_parties_key`);
  }
}
