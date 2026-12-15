import type { HelpArticleSummary } from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { HELP_READING_MESSAGES } from '../../../shared/help-reading-messages';
import { languageOf } from '../../../shared/help-language';
import pageStyles from '../../../shared/help-page.module.css';
import { ArticlePlace } from '../shared/article-place';
import styles from './asked.module.css';

/**
 * One row of *Asked most this month* (task 230; artboard 01): its rank in the mono face, its title as the link that
 * opens it, its place — module and day — beneath, and its reading time at the end. **No summary**, which the artboard's
 * rows do not draw and the library's do. The rank is the ordered list's own, so it is drawn for the eye and hidden from
 * a screen reader, which announces the list's numbering already.
 */
export async function RankedArticleRow({
  article,
  rank,
  page,
  query,
}: {
  readonly article: HelpArticleSummary;
  /** Its place in the list, from one. */
  readonly rank: number;
  readonly page: Locale;
  readonly query: Readonly<Record<string, string>>;
}) {
  const reading = await getTranslations(HELP_READING_MESSAGES);
  const written = languageOf({ written: article.locale, page });
  const pageWords = written === undefined ? undefined : page;

  return (
    <Link
      className={`${pageStyles.rowLink} ${styles.rankedRow}`}
      href={{ pathname: `${ROUTES.HELP_CENTRE}/${encodeURIComponent(article.key)}`, query }}
      lang={written}
    >
      <span className={styles.rank} aria-hidden="true">
        {String(rank).padStart(2, '0')}
      </span>
      <span className={styles.rankedText}>
        <span className={`t-body ${pageStyles.rowTitle}`}>{article.title}</span>
        <ArticlePlace article={article} pageWords={pageWords} />
      </span>
      <span className={`t-caption ${styles.rankedMinutes}`} lang={pageWords}>
        {reading('minutes', { minutes: article.readingMinutes })}
      </span>
    </Link>
  );
}
