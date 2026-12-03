import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The entity dimension of the isolation predicate (task 117.3; FR-195 behaviour 6, FR-199; §12.5.6's task-182 advisor
 * row, 182/139, and its task-117 row (1), (2)).
 *
 * **A grant's entity scope is the database's to enforce.** A request may bind a second setting beside
 * `app.current_org`, `app.current_entities` — a `uuid[]` literal of the entities it may reach. Unset or empty, it
 * narrows nothing: every direct member's request and every worker job binds none, so nothing that exists changes. `{}`
 * is a grant of nothing. `core.entity_in_scope` is the one spelling of that test.
 *
 * **Every table that belongs to an entity compares a column of its own** (row (1)). Five already name the entity —
 * `reporting_entity` its `id`, four others their `reporting_entity_id` — and the thirteen that reach it through a parent
 * gain `reporting_entity_id`, **filled by the database** from that parent on every insert and on any update of the
 * parent key, whatever the writer sent: `report` and `period_reopening` from their period, the eleven report children
 * from their report. The parent is read under the writer's own policies, so a child of a parent the writer cannot see
 * gets no entity and the `NOT NULL` refuses it. No foreign key of its own — the parent's already holds it.
 *
 * **One `RESTRICTIVE` policy per table**, for every command, so every permissive policy — `app.current_org` in each —
 * is untouched and still required (AD-2, DR-5). `report_not_deleted` is the precedent.
 *
 * **The change trail takes the column for new rows only** (row (2)): `core.field_change` is append-only (DR-6), so the
 * capture trigger writes the recorded row's entity from now on and no past row is rewritten. Its policy, for `SELECT`
 * alone, admits a row with no entity only where its table is organization-level, so an entity's history recorded
 * before today is hidden from a narrowed request rather than shown regardless of entity. The capture trigger skips the
 * new column on the four audited tables where it is derived, so the trail words no field nobody typed.
 *
 * **Expand → migrate → contract**, the data step exported (task 164's rule): the column is added nullable, filled, then
 * made `NOT NULL`. The step lifts `FORCE` and the tables' own triggers around its statements, because the owner binds
 * no organization — under `FORCE` the update would match nothing — and the lock guards would refuse a row of a locked
 * period, which a derived column does not change.
 */

const ENTITY_SETTING = `NULLIF(current_setting('app.current_entities', true), '')`;

/** The tables that already name their entity, and the column that does. */
const NAMED = [
  { table: 'reporting_entity', column: 'id' },
  { table: 'reporting_period', column: 'reporting_entity_id' },
  { table: 'site', column: 'reporting_entity_id' },
  { table: 'consolidation_member', column: 'reporting_entity_id' },
  { table: 'entity_snapshot', column: 'reporting_entity_id' },
] as const;

/** The tables that reach their entity through a parent, the parent, and the key that names it. */
const INHERITING = [
  { table: 'report', parent: 'reporting_period', key: 'reporting_period_id' },
  { table: 'period_reopening', parent: 'reporting_period', key: 'reporting_period_id' },
  { table: 'report_disclosure_value', parent: 'report', key: 'report_id' },
  { table: 'report_derivation_input', parent: 'report', key: 'report_id' },
  { table: 'calc_source', parent: 'report', key: 'report_id' },
  { table: 'calc_run', parent: 'report', key: 'report_id' },
  { table: 'calc_input', parent: 'report', key: 'report_id' },
  { table: 'calc_result', parent: 'report', key: 'report_id' },
  { table: 'validation_run', parent: 'report', key: 'report_id' },
  { table: 'validation_module', parent: 'report', key: 'report_id' },
  { table: 'validation_finding', parent: 'report', key: 'report_id' },
  { table: 'export_artifact', parent: 'report', key: 'report_id' },
  { table: 'report_migration', parent: 'report', key: 'report_id' },
] as const;

/**
 * The audited tables among them, and their capture trigger's skipped columns before this migration. The derived column
 * joins each list; `report` is first, so its parents are filled before it is read.
 */
const AUDITED = [
  { table: 'report', skipped: ['updated_at'] },
  { table: 'report_disclosure_value', skipped: ['updated_at'] },
  { table: 'report_derivation_input', skipped: ['updated_at'] },
  { table: 'calc_source', skipped: ['updated_at'] },
] as const;

/** Where a trail row with no entity is still shown to a narrowed request: the tables that belong to no entity. */
const ORGANIZATION_LEVEL = [
  'core.organization',
  'identity.membership',
  'identity.invitation',
  'core.org_relationship',
  'core.advisor_staff_scope',
];

const quoted = (values: readonly string[]): string => values.map((value) => `'${value}'`).join(', ');

export class EntityDimension1795651200000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE FUNCTION core.entity_in_scope(entity uuid) RETURNS boolean
        LANGUAGE sql STABLE PARALLEL SAFE AS $fn$
          SELECT ${ENTITY_SETTING} IS NULL OR entity = ANY (${ENTITY_SETTING}::uuid[])
        $fn$
    `);
    await queryRunner.query(`GRANT EXECUTE ON FUNCTION core.entity_in_scope(uuid) TO esg_app, esg_worker`);

    // Expand.
    for (const { table } of INHERITING) {
      await queryRunner.query(`ALTER TABLE core.${table} ADD COLUMN reporting_entity_id uuid`);
    }
    for (const { table, skipped } of AUDITED) {
      await recreateCaptureTrigger(queryRunner, { table, skipped: [...skipped, 'reporting_entity_id'] });
    }

    // Migrate.
    await backfillReportingEntity(queryRunner);

    // Contract.
    for (const { table } of INHERITING) {
      await queryRunner.query(`ALTER TABLE core.${table} ALTER COLUMN reporting_entity_id SET NOT NULL`);
    }

    await queryRunner.query(`
      CREATE FUNCTION core.inherit_reporting_entity() RETURNS trigger
        LANGUAGE plpgsql SET search_path = pg_catalog, core AS $fn$
      BEGIN
        -- TG_ARGV[0] the parent table, TG_ARGV[1] the key naming it. Read under the writer's own policies: a parent
        -- the writer cannot see yields no entity, and the column's NOT NULL refuses the row.
        EXECUTE format('SELECT reporting_entity_id FROM core.%I WHERE id = $1', TG_ARGV[0])
          INTO NEW.reporting_entity_id
          USING (to_jsonb(NEW) ->> TG_ARGV[1])::uuid;
        RETURN NEW;
      END
      $fn$
    `);
    for (const { table, parent, key } of INHERITING) {
      await queryRunner.query(`
        CREATE TRIGGER inherit_reporting_entity
          BEFORE INSERT OR UPDATE OF reporting_entity_id, ${key} ON core.${table}
          FOR EACH ROW EXECUTE FUNCTION core.inherit_reporting_entity('${parent}', '${key}')
      `);
    }

    const scoped = [
      ...NAMED,
      ...INHERITING.map(({ table }) => ({ table, column: 'reporting_entity_id' })),
    ];
    for (const { table, column } of scoped) {
      await queryRunner.query(`
        CREATE POLICY ${table}_entity_scope ON core.${table} AS RESTRICTIVE
          FOR ALL USING (core.entity_in_scope(${column})) WITH CHECK (core.entity_in_scope(${column}))
      `);
    }

    // The change trail: a column for new rows, written by the capture trigger, and a policy for reading.
    await queryRunner.query(`ALTER TABLE core.field_change ADD COLUMN reporting_entity_id uuid`);
    await queryRunner.query(captureFunction({ withEntity: true }));
    await queryRunner.query(`
      CREATE POLICY field_change_entity_scope ON core.field_change AS RESTRICTIVE
        FOR SELECT USING (
          core.entity_in_scope(reporting_entity_id)
          OR (reporting_entity_id IS NULL AND table_name IN (${quoted(ORGANIZATION_LEVEL)}))
        )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP POLICY field_change_entity_scope ON core.field_change`);
    await queryRunner.query(captureFunction({ withEntity: false }));
    await queryRunner.query(`ALTER TABLE core.field_change DROP COLUMN reporting_entity_id`);

    for (const { table } of [...NAMED, ...INHERITING]) {
      await queryRunner.query(`DROP POLICY ${table}_entity_scope ON core.${table}`);
    }
    for (const { table } of INHERITING) {
      await queryRunner.query(`DROP TRIGGER inherit_reporting_entity ON core.${table}`);
    }
    await queryRunner.query(`DROP FUNCTION core.inherit_reporting_entity()`);
    for (const { table, skipped } of AUDITED) {
      await recreateCaptureTrigger(queryRunner, { table, skipped });
    }
    for (const { table } of INHERITING) {
      await queryRunner.query(`ALTER TABLE core.${table} DROP COLUMN reporting_entity_id`);
    }
    await queryRunner.query(`DROP FUNCTION core.entity_in_scope(uuid)`);
  }
}

/**
 * This migration's data step: every row that reaches an entity through a parent takes its parent's. Exported so
 * `test/migration-data-steps.e2e-spec.ts` runs it against rows. Parents before children — the order of `INHERITING` —
 * so a report child reads a report already filled. `FORCE` is lifted on every table read or written, since the owner
 * binds no organization; the tables' own triggers are disabled around each update, since the lock guards refuse a
 * locked period's rows and the capture trigger would record a derived column as a change.
 */
export async function backfillReportingEntity(queryRunner: QueryRunner): Promise<void> {
  const touched = ['reporting_period', ...INHERITING.map(({ table }) => table)];
  for (const table of touched) {
    await queryRunner.query(`ALTER TABLE core.${table} NO FORCE ROW LEVEL SECURITY`);
  }
  for (const { table, parent, key } of INHERITING) {
    await queryRunner.query(`ALTER TABLE core.${table} DISABLE TRIGGER USER`);
    await queryRunner.query(`
      UPDATE core.${table} AS child
         SET reporting_entity_id = parent.reporting_entity_id
        FROM core.${parent} AS parent
       WHERE parent.id = child.${key}
         AND child.reporting_entity_id IS NULL
    `);
    await queryRunner.query(`ALTER TABLE core.${table} ENABLE TRIGGER USER`);
  }
  for (const table of touched) {
    await queryRunner.query(`ALTER TABLE core.${table} FORCE ROW LEVEL SECURITY`);
  }
}

async function recreateCaptureTrigger(
  queryRunner: QueryRunner,
  input: { readonly table: string; readonly skipped: readonly string[] },
): Promise<void> {
  await queryRunner.query(`DROP TRIGGER capture_field_change ON core.${input.table}`);
  await queryRunner.query(`
    CREATE TRIGGER capture_field_change
      AFTER INSERT OR UPDATE OR DELETE ON core.${input.table}
      FOR EACH ROW EXECUTE FUNCTION core.capture_field_change('organization_id', ${quoted(input.skipped)})
  `);
}

/**
 * `core.capture_field_change` as task 14 wrote it, and with the recorded row's entity (row (2)): the entity's own id
 * for `core.reporting_entity`, the row's `reporting_entity_id` where it has one, and none where it has neither.
 */
function captureFunction(input: { readonly withEntity: boolean }): string {
  const entityDeclaration = input.withEntity
    ? `entity  uuid  := CASE WHEN TG_TABLE_SCHEMA = 'core' AND TG_TABLE_NAME = 'reporting_entity'
                             THEN coalesce(after ->> 'id', before ->> 'id')
                             ELSE coalesce(after ->> 'reporting_entity_id', before ->> 'reporting_entity_id')
                        END::uuid;`
    : '';
  const entityColumn = input.withEntity ? ', reporting_entity_id' : '';
  const entityValue = input.withEntity ? ', entity' : '';
  return `
    CREATE OR REPLACE FUNCTION core.capture_field_change() RETURNS trigger
      LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, core AS $fn$
    DECLARE
      before  jsonb := CASE WHEN TG_OP = 'INSERT' THEN '{}'::jsonb ELSE to_jsonb(OLD) END;
      after   jsonb := CASE WHEN TG_OP = 'DELETE' THEN '{}'::jsonb ELSE to_jsonb(NEW) END;
      tenant  uuid  := coalesce(after ->> TG_ARGV[0], before ->> TG_ARGV[0])::uuid;
      subject uuid  := coalesce(after ->> 'id', before ->> 'id')::uuid;
      actor   uuid  := NULLIF(current_setting('app.current_user', true), '')::uuid;
      ${entityDeclaration}
      field   text;
    BEGIN
      -- The union of both images, so a column present in only one of them is still compared.
      FOR field IN SELECT jsonb_object_keys(before || after)
      LOOP
        CONTINUE WHEN field = ANY (TG_ARGV[1:]);
        CONTINUE WHEN (before -> field) IS NOT DISTINCT FROM (after -> field);

        INSERT INTO core.field_change
          (organization_id, actor_id, table_name, record_id, field_name,
           old_value, new_value, operation${entityColumn})
        VALUES
          (tenant, actor, TG_TABLE_SCHEMA || '.' || TG_TABLE_NAME, subject, field,
           before ->> field, after ->> field, TG_OP${entityValue});
      END LOOP;

      RETURN NULL;
    END
    $fn$
  `;
}
