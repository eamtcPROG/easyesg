export const SAVED_HELP_ARTICLE_STORE = Symbol('SAVED_HELP_ARTICLE_STORE');

/** An article a person saved, and when (task 235). */
export interface SavedHelpArticle {
  readonly key: string;
  readonly savedAt: Date;
}

/**
 * `identity.saved_help_article` (task 235; `architecture.md` §12.5.6's task-235 row (5)) — the articles one account
 * saved. **Every operation names the account**, which the service takes from the session: the table has no row security
 * and no organization, so the account id is what confines a statement to one person.
 */
export interface SavedHelpArticleStore {
  /** The account's saved articles, newest saved first, whether or not each is in force. */
  saved(query: { readonly accountId: string }): Promise<readonly SavedHelpArticle[]>;

  /** Saves the article for the account; one already saved keeps the time it was first saved. */
  save(command: { readonly accountId: string; readonly key: string }): Promise<void>;

  /** Unsaves it; one not saved is left as it is. */
  unsave(command: { readonly accountId: string; readonly key: string }): Promise<void>;
}
