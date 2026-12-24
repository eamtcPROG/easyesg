import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * How many a threshold change reaches, asked before it is published (task 296; UX-123; `architecture.md` §12.5.6's
 * task-296 row (1), (9)). The comparison reads every open report, which is the worker's (DR-10), so the question waits
 * here for its answer: the rules proposed, the revision they would replace, and then two numbers.
 *
 * **It names nobody and no organization.** The console never learns which organizations a change reaches (D-5), and the
 * operator who asked is not recorded, because a question changes nothing. A question is kept a day: the next one asked
 * removes those before it, which is why the request tier may delete here.
 *
 * `esg_app` asks and reads the answer; `esg_worker` writes the answer's three columns and nothing the question was
 * asked with, so a count can never be of rules other than those proposed. `esg_admin_ro` has no part in it.
 */
export class ApplicabilityReachCount1797379200000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE config.applicability_reach_count (
        id               uuid        PRIMARY KEY DEFAULT uuidv7(),
        standard         text        NOT NULL,
        leaving_revision integer     NOT NULL,
        proposed         jsonb       NOT NULL,
        requested_at     timestamptz NOT NULL DEFAULT now(),
        organizations    integer,
        reports          integer,
        counted_at       timestamptz,
        CONSTRAINT applicability_reach_count_answer_whole CHECK (
          (counted_at IS NULL) = (organizations IS NULL) AND (counted_at IS NULL) = (reports IS NULL)
        ),
        CONSTRAINT applicability_reach_count_answer_possible CHECK (organizations >= 0 AND reports >= organizations)
      )
    `);
    await queryRunner.query(`CREATE INDEX applicability_reach_count_requested_idx ON config.applicability_reach_count (requested_at)`);
    await queryRunner.query(`GRANT SELECT, INSERT, DELETE ON config.applicability_reach_count TO esg_app`);
    await queryRunner.query(`GRANT SELECT ON config.applicability_reach_count TO esg_worker`);
    await queryRunner.query(`GRANT UPDATE (organizations, reports, counted_at) ON config.applicability_reach_count TO esg_worker`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE config.applicability_reach_count`);
  }
}
