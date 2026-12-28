import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * A third use of a reset-token row: the registration grant (task 308; §12.5.6's task-308 row (3)).
 *
 * Registering answers the browser it was done in a single-use value that signs it in once the address is confirmed. It
 * lives in `identity.password_reset_token` so that whatever retires an account's reset links retires it as well, and
 * `purpose` keeps it from every route but its own — so the vocabulary's CHECK is all that changes.
 *
 * **No GRANT**, for the reason `1790380800000-account-setup.ts` records: `esg_app` holds the table's.
 *
 * **`down` deletes the grants it cannot represent.** The restored CHECK would refuse them, and one lost costs its holder
 * a sign-in by the password they chose — unlike a grant relabelled as a reset, which would open a route it was never for.
 */
export class RegistrationGrant1797724800000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE identity.password_reset_token
        DROP CONSTRAINT password_reset_token_purpose_known,
        ADD CONSTRAINT password_reset_token_purpose_known
          CHECK (purpose IN ('reset', 'account_setup', 'registration'))
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await deleteRegistrationGrants(queryRunner);
    await queryRunner.query(`
      ALTER TABLE identity.password_reset_token
        DROP CONSTRAINT password_reset_token_purpose_known,
        ADD CONSTRAINT password_reset_token_purpose_known
          CHECK (purpose IN ('reset', 'account_setup'))
    `);
  }
}

/**
 * This migration's `down` data step (task 164's rule): the rows the restored CHECK would refuse. The table carries no
 * row security — it is an account's, with no organization — so there is no `FORCE` to lift. Exported so
 * `test/migration-data-steps.e2e-spec.ts` can run it against rows; the SQL is the migration's own.
 */
export async function deleteRegistrationGrants(queryRunner: QueryRunner): Promise<void> {
  await queryRunner.query(`DELETE FROM identity.password_reset_token WHERE purpose = 'registration'`);
}
