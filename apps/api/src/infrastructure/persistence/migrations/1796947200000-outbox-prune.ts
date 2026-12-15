import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * How long a dispatched outbox row is kept after it was handed to the queue. **Hours, not days**: a timestamp less
 * `'30 days'` is reckoned in the session's time zone and is an hour off across a clock change (task 200's reason).
 */
const KEPT = `interval '720 hours'`;

/**
 * The outbox's dispatched rows, pruned (task 279; `architecture.md` §12.5.6's task-279 row, OQ-54).
 *
 * A dispatched row keeps what it carried — an address and, for a verification, a reset or an invitation, the raw link
 * token — and nothing removed one. Two functions do, for the worker's nightly `audit.outbox_prune`:
 *
 * - **`audit.outbox_past_retention(after, batch)`** names the rows past thirty days since their dispatch, oldest first.
 *   It runs as its caller, which holds `SELECT` already, and exists so that the period is written in the database alone.
 * - **`audit.prune_outbox(ids)`** deletes those it is given, **and only where the row is past the same thirty days**. It
 *   is `SECURITY DEFINER` and `esg_worker` holds no `DELETE` on the table, so whatever a defect above the database
 *   names, a row still to be dispatched or dispatched lately stays — task 200's shape.
 *
 * **The caller names ids because the database cannot see the queue**: a row goes once its job is done, and only the
 * worker can ask Redis that. What it may not do is widen the period, which is why neither function takes one.
 *
 * **A row never dispatched has no period** — the queue refused it ten times, so nothing was sent — and no arm reaches it.
 */
export class OutboxPrune1796947200000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE FUNCTION audit.outbox_past_retention(after uuid, batch integer)
        RETURNS TABLE (id uuid, idempotency_key text, event_type text)
        LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $fn$
        SELECT e.id, e.idempotency_key, e.event_type
          FROM audit.outbox_event e
         WHERE e.dispatched_at <= now() - ${KEPT}
           AND (after IS NULL OR e.id > after)
         ORDER BY e.id
         LIMIT batch
      $fn$
    `);
    await queryRunner.query(`
      CREATE FUNCTION audit.prune_outbox(ids uuid[]) RETURNS integer
        LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $fn$
        WITH gone AS (
          DELETE FROM audit.outbox_event e
           WHERE e.id = ANY(ids) AND e.dispatched_at <= now() - ${KEPT}
          RETURNING e.id
        )
        SELECT count(*)::integer FROM gone
      $fn$
    `);
    for (const fn of ['outbox_past_retention(uuid, integer)', 'prune_outbox(uuid[])']) {
      await queryRunner.query(`REVOKE ALL ON FUNCTION audit.${fn} FROM PUBLIC`);
      await queryRunner.query(`GRANT EXECUTE ON FUNCTION audit.${fn} TO esg_worker`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP FUNCTION audit.prune_outbox(uuid[])`);
    await queryRunner.query(`DROP FUNCTION audit.outbox_past_retention(uuid, integer)`);
  }
}
