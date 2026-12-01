import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * S-32's searches and A-23's chips (task 232; `architecture.md` §12.5.6's task-232 row).
 *
 * **`config.help_search` — one row per search, naming no reader** (row (1)): the words folded, the help's language, how
 * many articles a search kept — `null` for a reader's *Nothing here answered it?*, a `report` — and the instant it was
 * made. No account, no organization, no address, so no row security. **Kept twelve months, then deleted by the worker's
 * nightly purge**: `esg_app` holds `SELECT` and `INSERT` and never deletes, `esg_worker` holds `SELECT` and `DELETE` and
 * never writes — `identity.cookie_choice`'s split. The `searched_at` index is the purge's range and A-23's window; the
 * second is A-23's language.
 *
 * **`config.help_search_chip` — what S-32 shows, as an operator wrote it** (row (4)): the language, the recorded words it
 * was chosen from and its label. `esg_app` chooses and removes; nothing updates one. Not purged: it holds an operator's
 * words, not a reader's. At most one chip per words in a language — the unique key; at most five, the store's lock.
 *
 * The `CHECK`s are the database's copies of the api's bounds: the kinds, a match count exactly where a search has one,
 * and the 200 characters the field allows.
 */
export class HelpSearch1794873600000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE config.help_search (
        id          uuid        PRIMARY KEY DEFAULT uuidv7(),
        kind        text        NOT NULL,
        words       text        NOT NULL,
        locale      text        NOT NULL,
        matched     integer,
        searched_at timestamptz NOT NULL DEFAULT now(),

        CONSTRAINT help_search_kind CHECK (kind IN ('search', 'report')),
        CONSTRAINT help_search_matched CHECK ((kind = 'search') = (matched IS NOT NULL) AND (matched IS NULL OR matched >= 0)),
        CONSTRAINT help_search_words_bounded CHECK (char_length(words) BETWEEN 1 AND 200),
        CONSTRAINT help_search_locale_bounded CHECK (char_length(locale) BETWEEN 2 AND 8)
      )
    `);
    await queryRunner.query(`CREATE INDEX help_search_searched_at_idx ON config.help_search (searched_at)`);
    await queryRunner.query(`CREATE INDEX help_search_locale_idx ON config.help_search (locale, searched_at)`);

    await queryRunner.query(`
      CREATE TABLE config.help_search_chip (
        id        uuid        PRIMARY KEY DEFAULT uuidv7(),
        locale    text        NOT NULL,
        words     text        NOT NULL,
        label     text        NOT NULL,
        chosen_at timestamptz NOT NULL DEFAULT now(),

        CONSTRAINT help_search_chip_words UNIQUE (locale, words),
        CONSTRAINT help_search_chip_words_bounded CHECK (char_length(words) BETWEEN 1 AND 200),
        CONSTRAINT help_search_chip_label_bounded CHECK (char_length(label) BETWEEN 1 AND 200),
        CONSTRAINT help_search_chip_locale_bounded CHECK (char_length(locale) BETWEEN 2 AND 8)
      )
    `);

    await queryRunner.query(`GRANT SELECT, INSERT ON config.help_search TO esg_app`);
    await queryRunner.query(`GRANT SELECT, DELETE ON config.help_search TO esg_worker`);
    await queryRunner.query(`GRANT SELECT, INSERT, DELETE ON config.help_search_chip TO esg_app`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE config.help_search_chip`);
    await queryRunner.query(`DROP TABLE config.help_search`);
  }
}
