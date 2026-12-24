import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The guard beneath a report's answers holds the report it reads (task 303; `architecture.md` §12.5.6's task-303 row).
 * It read whether the report was locked and kept nothing, so a write it had passed could commit after the period's lock
 * had: an invoice line, a calculation or a replaced figure landing in a locked report, against FR-22.
 *
 * **`FOR SHARE`, kept until the write's transaction ends.** The period's lock writes the report's row, so it waits for
 * the write; a write that comes second waits for the lock and is refused. Two people writing to one report share it and
 * neither waits. One function serves every table that takes answers, so none is left out and no caller has to ask.
 *
 * - **The hold comes before either question**, so both are answered as things stand after any wait.
 * - **The row security of an `UPDATE` applies to it**, and admits what the `SELECT`'s does for every role that writes
 *   these tables. A report it cannot see is held by nobody and refused by nothing, as before: a cascade has already
 *   removed the report by the time its answers go.
 * - **The archive is judged as it stands and not held** (the row's (4)).
 */
export class LockGuardHoldsReport1797552000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(guard({ holdsReport: true }));
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(guard({ holdsReport: false }));
  }
}

/** Both bodies from one text, so the revert restores task 214's rather than a second copy of it that could drift. */
function guard(input: { readonly holdsReport: boolean }): string {
  const hold = input.holdsReport
    ? `
        PERFORM 1 FROM core.report r WHERE r.id = subject FOR SHARE;
`
    : '';
  return `
      CREATE OR REPLACE FUNCTION core.refuse_locked_disclosure_write() RETURNS trigger
        LANGUAGE plpgsql AS $$
      DECLARE
        subject uuid;
      BEGIN
        IF TG_OP = 'DELETE' THEN subject := OLD.report_id; ELSE subject := NEW.report_id; END IF;
${hold}
        IF core.report_entity_archived(subject) THEN
          RAISE EXCEPTION 'report % belongs to an archived entity', subject USING ERRCODE = '45002';
        END IF;

        IF EXISTS (
          SELECT 1 FROM core.report r
           WHERE r.id = subject AND r.status = 'locked'
        ) THEN
          RAISE EXCEPTION 'report % is locked', subject USING ERRCODE = '45001';
        END IF;

        IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
        RETURN NEW;
      END;
      $$
    `;
}
