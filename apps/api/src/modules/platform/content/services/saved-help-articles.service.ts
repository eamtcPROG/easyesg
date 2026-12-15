import { Inject, Injectable } from '@nestjs/common';
import { SOURCE_LOCALE } from '@easyesg/i18n';
import { requestContext } from '@api/infrastructure/persistence/request-context';
import { AuthenticationRequiredError } from '@api/modules/identity/membership/errors/membership.errors';
import { HelpArticleNotFoundError } from '../errors/content.errors';
import {
  SAVED_HELP_ARTICLE_STORE,
  type SavedHelpArticle,
  type SavedHelpArticleStore,
} from '../interfaces/saved-help-article-store.interface';
import { PublishedContentReader } from './published-content-reader.service';

/**
 * The help articles a person saved (task 235; `architecture.md` §12.5.6's task-235 rows (5), (6)) — S-33 saves and
 * unsaves, S-32's *Saved* lists. **The account is the session's**, never the caller's to name.
 *
 * **What is listed is what is in force**, newest saved first; a withdrawn article's row stays, so it returns if its key
 * is published again. **Only an article in force can be saved** — the reading's and the vote's rule (tasks 230, 231) —
 * while unsaving asks nothing, so a row whose article was withdrawn can still be taken away.
 */
@Injectable()
export class SavedHelpArticles {
  constructor(
    @Inject(SAVED_HELP_ARTICLE_STORE) private readonly store: SavedHelpArticleStore,
    private readonly published: PublishedContentReader,
  ) {}

  async list(): Promise<SavedHelpArticle[]> {
    const saved = await this.store.saved({ accountId: sessionAccount() });
    const inForce = this.keysInForce();
    return saved.filter((article) => inForce.has(article.key));
  }

  async save(input: { readonly key: string }): Promise<void> {
    if (!this.keysInForce().has(input.key)) throw new HelpArticleNotFoundError();
    await this.store.save({ accountId: sessionAccount(), key: input.key });
  }

  async unsave(input: { readonly key: string }): Promise<void> {
    await this.store.unsave({ accountId: sessionAccount(), key: input.key });
  }

  /** Every article in force — any language's library holds them all, so the source locale's is asked. */
  private keysInForce(): ReadonlySet<string> {
    return new Set(this.published.helpArticles({ locale: SOURCE_LOCALE }).items.map((item) => item.key));
  }
}

/** `AuthGuard` closes the surface, so no actor here is a wiring defect, refused as `NotificationPreferencesService` does. */
const sessionAccount = (): string => {
  const actorId = requestContext()?.actorId;
  if (actorId === undefined) throw new AuthenticationRequiredError();
  return actorId;
};
