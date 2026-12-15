import { runInRequestContext } from '@api/infrastructure/persistence/request-context';
import { AuthenticationRequiredError } from '@api/modules/identity/membership/errors/membership.errors';
import { HelpArticleNotFoundError } from '../errors/content.errors';
import type { SavedHelpArticle, SavedHelpArticleStore } from '../interfaces/saved-help-article-store.interface';
import type { PublishedContentReader } from './published-content-reader.service';
import { SavedHelpArticles } from './saved-help-articles.service';

const ACCOUNT = '00000000-0000-0000-0000-0000000000a1';

/** The store as the table keeps it: one row per account and key, newest saved first. */
class FakeStore implements SavedHelpArticleStore {
  readonly rows: (SavedHelpArticle & { accountId: string })[] = [];
  private clock = 0;
  saved(input: { readonly accountId: string }): Promise<SavedHelpArticle[]> {
    return Promise.resolve(
      this.rows
        .filter((row) => row.accountId === input.accountId)
        .sort((a, b) => b.savedAt.getTime() - a.savedAt.getTime())
        .map(({ key, savedAt }) => ({ key, savedAt })),
    );
  }
  save(input: { readonly accountId: string; readonly key: string }): Promise<void> {
    if (!this.rows.some((row) => row.accountId === input.accountId && row.key === input.key)) {
      this.rows.push({ ...input, savedAt: new Date((this.clock += 1000)) });
    }
    return Promise.resolve();
  }
  unsave(input: { readonly accountId: string; readonly key: string }): Promise<void> {
    const at = this.rows.findIndex((row) => row.accountId === input.accountId && row.key === input.key);
    if (at >= 0) this.rows.splice(at, 1);
    return Promise.resolve();
  }
}

const inForce = (keys: string[]) =>
  ({ helpArticles: () => ({ items: keys.map((key) => ({ key })) }) }) as unknown as PublishedContentReader;

const asAccount = <T>(fn: () => Promise<T>): Promise<T> =>
  runInRequestContext({ correlationId: 'saved-articles', locale: 'ro', actorId: ACCOUNT }, fn);

describe('SavedHelpArticles', () => {
  it('lists the account’s saved articles newest first, saving one twice keeping its first moment', async () => {
    const store = new FakeStore();
    const saved = new SavedHelpArticles(store, inForce(['locking', 'what-vsme-asks']));

    await asAccount(() => saved.save({ key: 'locking' }));
    await asAccount(() => saved.save({ key: 'what-vsme-asks' }));
    await asAccount(() => saved.save({ key: 'locking' }));

    expect((await asAccount(() => saved.list())).map((article) => article.key)).toEqual(['what-vsme-asks', 'locking']);
  });

  it('refuses to save an article not in force, and keeps a withdrawn one out of the list until it returns', async () => {
    const store = new FakeStore();
    await asAccount(() => new SavedHelpArticles(store, inForce(['locking'])).save({ key: 'locking' }));

    await expect(
      asAccount(() => new SavedHelpArticles(store, inForce([])).save({ key: 'locking' })),
    ).rejects.toBeInstanceOf(HelpArticleNotFoundError);
    await expect(asAccount(() => new SavedHelpArticles(store, inForce([])).list())).resolves.toEqual([]);
    expect(store.rows).toHaveLength(1);
    await expect(asAccount(() => new SavedHelpArticles(store, inForce(['locking'])).list())).resolves.toHaveLength(1);
  });

  it('unsaves whether or not the article is in force', async () => {
    const store = new FakeStore();
    await asAccount(() => new SavedHelpArticles(store, inForce(['locking'])).save({ key: 'locking' }));

    await asAccount(() => new SavedHelpArticles(store, inForce([])).unsave({ key: 'locking' }));

    expect(store.rows).toEqual([]);
  });

  it('refuses a call with no account in its context', async () => {
    await expect(new SavedHelpArticles(new FakeStore(), inForce(['locking'])).list()).rejects.toBeInstanceOf(
      AuthenticationRequiredError,
    );
  });
});
