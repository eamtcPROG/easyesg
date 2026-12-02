import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * What travels with a support request (task 236; `architecture.md` §12.5.6's task-236 row (1) … (3)), **kept as it was
 * when the request was sent**, as the organization's name already is: the report a member named — its id, a bare
 * `uuid` with no foreign key, since §7.1 permits one cross-schema key and a request outlives the report it named — with
 * the entity's name, the fiscal year, the taxonomy version it pins and the factor set its figures used; the member's
 * role; and for every sender the interface's language and the browser's summary.
 *
 * **The report's four facts come together or not at all**, and a factor set only with a report. `esg_app`'s `INSERT` is
 * table-wide, so the columns need no grant of their own; they go with the request at its 24-month purge. The literals
 * are this migration's, a migration being frozen history (root `CLAUDE.md`).
 */
export class SupportRequestContext1795046400000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE identity.support_request
        ADD COLUMN report_id          uuid,
        ADD COLUMN report_entity_name text,
        ADD COLUMN report_fiscal_year integer,
        ADD COLUMN taxonomy_version   text,
        ADD COLUMN factor_set         text,
        ADD COLUMN member_role        text,
        ADD COLUMN interface_locale   text,
        ADD COLUMN browser            text,
        ADD CONSTRAINT support_request_report_whole CHECK (
          (report_id IS NULL AND report_entity_name IS NULL AND report_fiscal_year IS NULL AND taxonomy_version IS NULL
            AND factor_set IS NULL)
          OR (report_id IS NOT NULL AND report_entity_name IS NOT NULL AND report_fiscal_year IS NOT NULL
            AND taxonomy_version IS NOT NULL)
        ),
        ADD CONSTRAINT support_request_report_entity_bounded
          CHECK (report_entity_name IS NULL OR char_length(report_entity_name) BETWEEN 1 AND 300),
        ADD CONSTRAINT support_request_taxonomy_version_bounded
          CHECK (taxonomy_version IS NULL OR char_length(taxonomy_version) BETWEEN 1 AND 32),
        ADD CONSTRAINT support_request_factor_set_bounded
          CHECK (factor_set IS NULL OR char_length(factor_set) BETWEEN 1 AND 100),
        ADD CONSTRAINT support_request_member_role_known
          CHECK (member_role IN ('organization_administrator', 'editor', 'viewer')),
        ADD CONSTRAINT support_request_interface_locale_shaped CHECK (interface_locale ~ '^[a-z]{2}$'),
        ADD CONSTRAINT support_request_browser_bounded
          CHECK (browser IS NULL OR char_length(browser) BETWEEN 1 AND 120)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE identity.support_request
        DROP CONSTRAINT support_request_browser_bounded,
        DROP CONSTRAINT support_request_interface_locale_shaped,
        DROP CONSTRAINT support_request_member_role_known,
        DROP CONSTRAINT support_request_factor_set_bounded,
        DROP CONSTRAINT support_request_taxonomy_version_bounded,
        DROP CONSTRAINT support_request_report_entity_bounded,
        DROP CONSTRAINT support_request_report_whole,
        DROP COLUMN browser,
        DROP COLUMN interface_locale,
        DROP COLUMN member_role,
        DROP COLUMN factor_set,
        DROP COLUMN taxonomy_version,
        DROP COLUMN report_fiscal_year,
        DROP COLUMN report_entity_name,
        DROP COLUMN report_id
    `);
  }
}
