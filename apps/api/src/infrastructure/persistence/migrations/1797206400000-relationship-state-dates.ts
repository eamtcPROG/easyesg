import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * A relationship's state is dated when it moves, and only then (task 284; `architecture.md` §12.5.6's task-284 row).
 * Tasks 282 and 283 said which columns each side of `core.org_relationship` may write, `state_changed_at` among them,
 * and neither said what may be written there: an ending, a grant, a decline and a revocation were each tried as
 * `esg_app` with another day's date, and admitted, and so was an active grant dated again with its state unmoved.
 *
 * **One rule for both sides, so one trigger beside the two** and neither's list restated: a statement that moves the
 * state writes `now()`, the transaction's own, and one that does not leaves the date where it was. The second half is
 * task 119's change of an active grant, which keeps when it was granted.
 *
 * - **Refused and not corrected.** Writing the date here instead would hide a statement that forgot it.
 * - **An unbound statement passes**, as it does both other guards: the night's expiry, which dates its move itself, and
 *   `identity.erase_requester`, which moves no state.
 * - **It speaks last.** Triggers of one kind fire by name, so a write that is not its side's to make is refused in those
 *   guards' words, and this one answers for the date alone.
 *
 * Rows already there are untouched, and no data step could tell a false date from a true one.
 */
export class RelationshipStateDates1797206400000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE FUNCTION core.guard_relationship_state_date() RETURNS trigger LANGUAGE plpgsql AS $fn$
      DECLARE
        dated timestamptz := CASE WHEN NEW.state = OLD.state THEN OLD.state_changed_at ELSE now() END;
      BEGIN
        IF NULLIF(current_setting('app.current_org', true), '') IS NOT NULL
           AND NEW.state_changed_at IS DISTINCT FROM dated THEN
          RAISE EXCEPTION 'the state of a relationship is dated when it moves, and only then'
            USING ERRCODE = 'insufficient_privilege';
        END IF;
        RETURN NEW;
      END
      $fn$
    `);
    await queryRunner.query(`
      CREATE TRIGGER guard_relationship_state_date BEFORE UPDATE ON core.org_relationship
        FOR EACH ROW EXECUTE FUNCTION core.guard_relationship_state_date()
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER guard_relationship_state_date ON core.org_relationship`);
    await queryRunner.query(`DROP FUNCTION core.guard_relationship_state_date()`);
  }
}
