import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The organization records its own type (task 116.4; FR-13, FR-14, FR-190; §12.5.6's task-182 identity and
 * organization row, 182/8).
 *
 * **A key of the registered `organization_relationship_type` vocabulary, guarded by the database as a lower-case
 * identifier only** — the `org_relationship_type_key` CHECK's shape, for the same reason: NFR-9 requires a fourth type
 * to arrive as configuration with no schema migration, so the set is the application's to admit and the database's
 * guarantee is only that the value is a key. A membership CHECK here would be exactly the migration NFR-9 forbids.
 *
 * **Expand → migrate → contract**, in one migration: the column is added nullable, every existing organization is set
 * to `direct_sme` by the exported step below, then the column is made `NOT NULL`, constrained, and given `direct_sme`
 * as its default. **The default is 182/8's own rule** — an omitted type means `direct_sme` — stated where every writer
 * meets it: the use case still sends a type on every insert, so the default decides nothing it does, and an insert
 * that names none (the suites' fixtures, an operator's repair) gets the type every organization had before this
 * migration rather than a refusal (§12.5.6's task-116 row (10)).
 *
 * No grant: `esg_app` holds table-level privileges on `core.organization`, which cover a new column. The capture
 * trigger records the backfill as a change with no actor, which is what a migration is.
 */
export class OrganizationType1795392000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE core.organization ADD COLUMN type text`);

    await backfillOrganizationType(queryRunner);

    await queryRunner.query(`
      ALTER TABLE core.organization
        ALTER COLUMN type SET NOT NULL,
        ALTER COLUMN type SET DEFAULT 'direct_sme',
        ADD CONSTRAINT organization_type_key CHECK (type ~ '^[a-z][a-z0-9_]*$')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE core.organization DROP COLUMN type`);
  }
}

/**
 * This migration's data step (task 164's rule): every organization that exists is a direct SME, the only type any
 * caller could create before it. Exported so `test/migration-data-steps.e2e-spec.ts` runs it against rows; `FORCE` is
 * lifted around the statement because the owner binds no organization, and under it the update would match nothing
 * and say nothing.
 */
export async function backfillOrganizationType(queryRunner: QueryRunner): Promise<void> {
  await queryRunner.query(`ALTER TABLE core.organization NO FORCE ROW LEVEL SECURITY`);
  await queryRunner.query(`UPDATE core.organization SET type = 'direct_sme' WHERE type IS NULL`);
  await queryRunner.query(`ALTER TABLE core.organization FORCE ROW LEVEL SECURITY`);
}
