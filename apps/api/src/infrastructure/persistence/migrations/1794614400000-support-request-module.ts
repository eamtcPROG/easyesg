import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The module a member's support request is about (task 69.5; `architecture.md` §12.5.6's task-69 row (3)) — optional,
 * a module of the standard, `B1` … `C9`; the first part of task 236's *a section*, at the module's grain. Checked here
 * by shape and against the registered taxonomy by the use case. `esg_app`'s `INSERT` is table-wide, so it needs no
 * grant of its own; the column goes with the request at its 24-month purge.
 */
export class SupportRequestModule1794614400000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE identity.support_request
        ADD COLUMN module_key text,
        ADD CONSTRAINT support_request_module_key CHECK (module_key ~ '^[BC][1-9][0-9]?$')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE identity.support_request DROP CONSTRAINT support_request_module_key, DROP COLUMN module_key
    `);
  }
}
