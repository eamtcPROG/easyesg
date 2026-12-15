import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The help articles a person saved (task 235; `architecture.md` §12.5.6's task-235 row (5)) — **one row per account and
 * article key**, with the time it was saved: S-33's *Save this article for later* writes it and S-32's *Saved* reads it,
 * newest first.
 *
 * **The account's, so no `organization_id` and no row security** — `notification.preference`'s shape: a saved article
 * follows the person into every organization, and the request tier names the session's account on every statement.
 * **Deleted with the account**, by the key's cascade — an account's own choices leave with it, as its memberships do —
 * which is why it sits in `identity`, beside the table it hangs off, rather than in `config` beside the library.
 *
 * **Kept while the article is withdrawn**: the read lists only what is in force, so an article republished under its key
 * returns to the list. `esg_app` reads, saves and unsaves; nothing updates — saving again keeps the first time.
 */
export class SavedHelpArticle1794960000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE identity.saved_help_article (
        account_id  uuid        NOT NULL REFERENCES identity.account (id) ON DELETE CASCADE,
        article_key text        NOT NULL,
        saved_at    timestamptz NOT NULL DEFAULT now(),

        PRIMARY KEY (account_id, article_key),
        -- The console's own shape for a key (isContentKey), so a row can name only what an article could be published under.
        CONSTRAINT saved_help_article_key CHECK (article_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(article_key) <= 80)
      )
    `);
    // The read's order: one account's rows, newest first.
    await queryRunner.query(`
      CREATE INDEX saved_help_article_newest ON identity.saved_help_article (account_id, saved_at DESC)
    `);

    await queryRunner.query(`GRANT SELECT, INSERT, DELETE ON identity.saved_help_article TO esg_app`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE identity.saved_help_article`);
  }
}
