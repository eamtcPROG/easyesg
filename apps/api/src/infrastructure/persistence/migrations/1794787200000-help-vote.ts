import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * S-33's *Did this answer your question?* (task 231; `architecture.md` §12.5.6's task-231 row (1)) — **one row per article
 * key and calendar month in Chișinău**, with how many said yes and how many no. `config.help_reading`'s shape, a month
 * where it has a day, and written in the vote's own request rather than gathered.
 *
 * **It names no reader**: no account, no organization, no address, so the table has no row security and nothing in it is
 * personal. **Kept with no limit** (row (1), the owner's answer): `esg_app` adds and reads, and holds no `DELETE`.
 *
 * `month` is the month's first day, a `date` the `CHECK` holds to the first — and not a legal date: no legal or
 * regulatory answer turns on it, so it is on the schema invariants' list of dates that carry no `_tz` (§7.9). The key
 * is the primary key, which is the one read.
 */
export class HelpVote1794787200000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE config.help_vote (
        article_key text   NOT NULL,
        month       date   NOT NULL,
        yes         bigint NOT NULL,
        no          bigint NOT NULL,

        PRIMARY KEY (article_key, month),
        CONSTRAINT help_vote_month CHECK (extract(day FROM month) = 1),
        CONSTRAINT help_vote_counts CHECK (yes >= 0 AND no >= 0 AND yes + no > 0)
      )
    `);

    await queryRunner.query(`GRANT SELECT, INSERT, UPDATE ON config.help_vote TO esg_app`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE config.help_vote`);
  }
}
