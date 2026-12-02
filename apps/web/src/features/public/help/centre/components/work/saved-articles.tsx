import type { HelpArticleSummary } from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { getTranslations } from 'next-intl/server';
import pageStyles from '../../../shared/help-page.module.css';
import { ArticleRow } from '../library/article-row';
import { HELP_CENTRE_MESSAGES } from '../shared/help-centre-messages';

/**
 * S-32's *Saved* (task 235; `architecture.md` §12.5.6's task-235 row (6)) — every article the account saved that is in
 * force, newest saved first, drawn as the library's rows. The section draws it only for a signed-in reader with at
 * least one.
 */
export async function SavedArticles({
  articles,
  page,
  query,
}: {
  readonly articles: readonly HelpArticleSummary[];
  readonly page: Locale;
  readonly query: Readonly<Record<string, string>>;
}) {
  const t = await getTranslations(HELP_CENTRE_MESSAGES);

  return (
    <section aria-labelledby="help-saved" className={pageStyles.region}>
      <div className={pageStyles.regionHead}>
        <h2 id="help-saved" className={pageStyles.regionTitle}>
          {t('saved.title')}
        </h2>
        <p className={`t-caption ${pageStyles.muted}`}>{t('saved.aside')}</p>
      </div>
      <ul className={`${pageStyles.card} ${pageStyles.rows}`}>
        {articles.map((article) => (
          <li key={article.key}>
            <ArticleRow article={article} page={page} query={query} />
          </li>
        ))}
      </ul>
    </section>
  );
}
