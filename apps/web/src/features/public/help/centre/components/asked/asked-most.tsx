import type { HelpArticleSummary } from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { getTranslations } from 'next-intl/server';
import pageStyles from '../../../shared/help-page.module.css';
import { HELP_CENTRE_MESSAGES } from '../shared/help-centre-messages';
import { RankedArticleRow } from './ranked-article-row';

/**
 * A member's *Asked most this month* (task 230; artboard 01; `architecture.md` §12.5.6's task-230 row (3)) — the articles
 * read most over the last thirty days, most first, as the api ranks them. Its line says what the ranking is, *by
 * readings*, where the artboard's said *from search*, which nothing here counts. The section draws it only where the api
 * answered at least one article.
 */
export async function AskedMost({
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
    <section aria-labelledby="help-most-read" className={pageStyles.region}>
      <div className={pageStyles.regionHead}>
        <h2 id="help-most-read" className={pageStyles.regionTitle}>
          {t('mostRead.title')}
        </h2>
        <p className={`t-caption ${pageStyles.muted}`}>{t('mostRead.aside')}</p>
      </div>
      <ol className={`${pageStyles.card} ${pageStyles.rows}`}>
        {articles.map((article, index) => (
          <li key={article.key}>
            <RankedArticleRow article={article} rank={index + 1} page={page} query={query} />
          </li>
        ))}
      </ol>
    </section>
  );
}
