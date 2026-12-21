import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * How a person has the signed-in screens drawn — light, dark, or the device's own (task 288; FR-9; `design_spec.md` §4.2,
 * OQ-14; `architecture.md` §12.5.6's task-288 row).
 *
 * **`NOT NULL DEFAULT 'automatic'`**, so the accounts already there and every path that creates one start as they are
 * drawn today, and no insert has to name it. **A `CHECK`, where the three languages have none**: the set of locales is
 * the platform's to grow, and this one is closed by what a screen can be drawn in.
 */
export class AccountAppearance1797292800000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE identity.account
        ADD COLUMN appearance text NOT NULL DEFAULT 'automatic',
        ADD CONSTRAINT account_appearance_known CHECK (appearance IN ('light', 'dark', 'automatic'))
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE identity.account
        DROP CONSTRAINT account_appearance_known,
        DROP COLUMN appearance
    `);
  }
}
