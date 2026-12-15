import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The events A-06's funnel and rule firings read (task 62.5; `architecture.md` §12.5.6's task-69 row (2) … (4)).
 *
 * **Two columns, each checked**: `module_key`, a module of the standard (`B1` … `C9`), and `rule_key`, a validation
 * rule's id as the rule set names it. Added to the partitioned parent, so every partition takes them; nothing about
 * the table's append-only sealing changes, since a column is not a privilege, a trigger or a policy.
 *
 * **Each new action states what it must carry**, as an export's event does (task 62.4): a module's reaching or
 * completion its report and module, a rule's firing its report and rule, and a support request its module where it
 * names one. The literals are this migration's, a migration being frozen history (root `CLAUDE.md`).
 */
export class MeteringProgress1794528000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE audit.metering_event
        ADD COLUMN module_key text,
        ADD COLUMN rule_key   text,
        ADD CONSTRAINT metering_event_module_key CHECK (module_key ~ '^[BC][1-9][0-9]?$'),
        ADD CONSTRAINT metering_event_rule_key CHECK (rule_key ~ '^[a-z0-9][a-z0-9_.-]{0,99}$'),
        ADD CONSTRAINT metering_event_module_progress_complete CHECK (
          action NOT IN ('report.module_reached', 'report.module_completed')
          OR (report_id IS NOT NULL AND module_key IS NOT NULL)
        ),
        ADD CONSTRAINT metering_event_rule_fired_complete CHECK (
          action <> 'validation.rule_fired' OR (report_id IS NOT NULL AND rule_key IS NOT NULL)
        ),
        ADD CONSTRAINT metering_event_ready_complete CHECK (
          action <> 'report.ready_to_file' OR report_id IS NOT NULL
        )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE audit.metering_event
        DROP CONSTRAINT metering_event_ready_complete,
        DROP CONSTRAINT metering_event_rule_fired_complete,
        DROP CONSTRAINT metering_event_module_progress_complete,
        DROP CONSTRAINT metering_event_rule_key,
        DROP CONSTRAINT metering_event_module_key,
        DROP COLUMN rule_key,
        DROP COLUMN module_key
    `);
  }
}
