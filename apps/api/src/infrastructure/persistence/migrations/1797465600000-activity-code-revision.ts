import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Each stored activity code says which revision of the classifier it is from (task 297; `architecture.md` §12.5.6's
 * task-297 row): `10.71` becomes `2:10.71`, since CAEM Rev. 2 is the only revision there has been to choose from. From
 * 1 January 2027 new codes are Rev. 2.1's, which shares most of Rev. 2's codes and not always what they name.
 *
 * **The check makes a bare code unrepresentable rather than discouraged.** Written by hand after this, one would be
 * read as Rev. 2's, and a Rev. 2.1 code read that way is another activity with nothing failing.
 *
 * **A period's snapshot and the change trail are left as they were written** — both are immutable (§7.2, §7.7) — so
 * their readers take a bare code as Rev. 2's, which is what it was.
 */
export class ActivityCodeRevision1797465600000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await qualifyActivityCodes(queryRunner);
    await queryRunner.query(`
      ALTER TABLE core.reporting_entity
        ADD CONSTRAINT reporting_entity_nace_codes_carry_revision CHECK (
          array_to_string(nace_codes, ',') ~ '^([0-9.]+:[A-Z0-9.]+(,[0-9.]+:[A-Z0-9.]+)*)?$'
        )
    `);
  }

  /** **Lossy for a code of Rev. 2.1**, which reads as Rev. 2's afterwards: the column had no place to say otherwise. */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE core.reporting_entity DROP CONSTRAINT reporting_entity_nace_codes_carry_revision`);
    await unqualifyActivityCodes(queryRunner);
  }
}

/** `up`'s data step, for a code not yet carrying a revision. */
export const qualifyActivityCodes = (queryRunner: QueryRunner): Promise<void> =>
  rewriteCodes(queryRunner, `CASE WHEN code LIKE '%:%' THEN code ELSE '2:' || code END`);

/** `down`'s. */
export const unqualifyActivityCodes = (queryRunner: QueryRunner): Promise<void> =>
  rewriteCodes(queryRunner, `regexp_replace(code, '^[^:]*:', '')`);

/**
 * Rewrites every entity's codes in place and in order. **The owner meets the table's forced row security like anyone
 * else**, so it is lifted for the statement or nothing is rewritten and nothing says so. **The triggers are off too**:
 * nobody changed these entities, so the change trail must not say somebody did, and an archived entity's codes move
 * with the rest.
 */
async function rewriteCodes(queryRunner: QueryRunner, rewritten: string): Promise<void> {
  await queryRunner.query(`ALTER TABLE core.reporting_entity NO FORCE ROW LEVEL SECURITY`);
  await queryRunner.query(`ALTER TABLE core.reporting_entity DISABLE TRIGGER USER`);
  await queryRunner.query(`
    UPDATE core.reporting_entity
       SET nace_codes = ARRAY(
             SELECT ${rewritten} FROM unnest(nace_codes) WITH ORDINALITY AS held(code, position) ORDER BY position
           )
     WHERE cardinality(nace_codes) > 0
  `);
  await queryRunner.query(`ALTER TABLE core.reporting_entity ENABLE TRIGGER USER`);
  await queryRunner.query(`ALTER TABLE core.reporting_entity FORCE ROW LEVEL SECURITY`);
}
