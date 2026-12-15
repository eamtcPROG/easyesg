import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * A request's status, an operator's to set on A-22 (task 239; `architecture.md` §12.5.6's task-239 row (1), (2)):
 * `open` — S-34's *With us* — `answered` or `closed`, any to any, every request `open` when sent and every request
 * recorded before this migration `open` too.
 *
 * **The first answer is kept**: `first_answered_at` is written by the first mark to `answered` and refused any change
 * after, by `identity.keep_first_answer`, because S-34's median reply time is measured to it and a later mark — back to
 * *With us* when the sender writes again, then answered once more — must not move a reply already given.
 * `status_changed_at` is the latest mark's. **`esg_app` gains `UPDATE` on those three columns alone**, so the row is
 * otherwise as it was sent. The literals are this migration's, a migration being frozen history (root `CLAUDE.md`).
 */
export class SupportRequestStatus1795305600000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE identity.support_request
        ADD COLUMN status            text        NOT NULL DEFAULT 'open',
        ADD COLUMN status_changed_at timestamptz,
        ADD COLUMN first_answered_at timestamptz,
        ADD CONSTRAINT support_request_status_known CHECK (status IN ('open', 'answered', 'closed')),
        ADD CONSTRAINT support_request_answered_dated CHECK (status <> 'answered' OR first_answered_at IS NOT NULL),
        ADD CONSTRAINT support_request_first_answer_after_sending
          CHECK (first_answered_at IS NULL OR first_answered_at >= sent_at),
        ADD CONSTRAINT support_request_marked_with_answer
          CHECK (first_answered_at IS NULL OR status_changed_at IS NOT NULL)
    `);

    await queryRunner.query(`
      CREATE FUNCTION identity.keep_first_answer() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF OLD.first_answered_at IS NOT NULL AND NEW.first_answered_at IS DISTINCT FROM OLD.first_answered_at THEN
          RAISE EXCEPTION 'A request''s first answer is kept as it was marked'
            USING ERRCODE = 'check_violation';
        END IF;
        RETURN NEW;
      END
      $$
    `);
    await queryRunner.query(`
      CREATE TRIGGER keep_first_answer BEFORE UPDATE ON identity.support_request
        FOR EACH ROW EXECUTE FUNCTION identity.keep_first_answer()
    `);

    // The median's range — requests first answered in the last 30 days.
    await queryRunner.query(`
      CREATE INDEX support_request_first_answered_idx ON identity.support_request (first_answered_at)
        WHERE first_answered_at IS NOT NULL
    `);

    await queryRunner.query(
      `GRANT UPDATE (status, status_changed_at, first_answered_at) ON identity.support_request TO esg_app`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `REVOKE UPDATE (status, status_changed_at, first_answered_at) ON identity.support_request FROM esg_app`,
    );
    await queryRunner.query(`DROP INDEX identity.support_request_first_answered_idx`);
    await queryRunner.query(`DROP TRIGGER keep_first_answer ON identity.support_request`);
    await queryRunner.query(`DROP FUNCTION identity.keep_first_answer()`);
    await queryRunner.query(`
      ALTER TABLE identity.support_request
        DROP CONSTRAINT support_request_marked_with_answer,
        DROP CONSTRAINT support_request_first_answer_after_sending,
        DROP CONSTRAINT support_request_answered_dated,
        DROP CONSTRAINT support_request_status_known,
        DROP COLUMN first_answered_at,
        DROP COLUMN status_changed_at,
        DROP COLUMN status
    `);
  }
}
