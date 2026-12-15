import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * S-32's *Asked most this month* (task 230; `architecture.md` §12.5.6's task-230 row (1)) — **one row per article key
 * and calendar day in Chișinău**, with how many readings S-33 posted for it. `config.content_fallback`'s shape: a count
 * the request tier gathers and upserts every few seconds, never a row per reading.
 *
 * **It names no reader**: no account, no organization, no address — a visitor's reading and a member's are the same
 * reading, so the table has no row security and nothing in it is personal. **Kept with no limit** (row (1), the owner's
 * answer): `esg_app` adds and sums, and holds no `DELETE`; nothing purges it.
 *
 * `article_key` is the article's key alone — the kind is implied by the table — and carries no foreign key, since an
 * article is a store slot, not a row. `day` is a `date`, as a day the help centre names is — and not a legal date: no legal
 * or regulatory answer turns on it, so it is on the schema invariants' list of dates that carry no `_tz` (§7.9). The index on `day` serves the thirty days' sum.
 */
export class HelpReading1794700800000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE config.help_reading (
        article_key text   NOT NULL,
        day         date   NOT NULL,
        readings    bigint NOT NULL,

        PRIMARY KEY (article_key, day),
        CONSTRAINT help_reading_read CHECK (readings > 0)
      )
    `);
    await queryRunner.query(`CREATE INDEX help_reading_day ON config.help_reading (day)`);

    await queryRunner.query(`GRANT SELECT, INSERT, UPDATE ON config.help_reading TO esg_app`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE config.help_reading`);
  }
}
