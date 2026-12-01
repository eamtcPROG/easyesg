import type { HelpArticleSummary } from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { HELP_READING_MESSAGES } from '../../../shared/help-reading-messages';
import { languageOf } from '../../../shared/help-language';
import pageStyles from '../../../shared/help-page.module.css';
import styles from './library.module.css';

/**
 * One article as a row of S-32's results (tasks 77, 227, 229), drawn as artboard 01's *Asked most this month* rows: its
 * title as the link that opens it, its summary, the module it belongs to (S-32: *every article names the module it
 * belongs to*) with the day its revision was published, and its reading time at the row's end (`architecture.md`
 * §12.5.6's task-229 row (2)). Read in Romanian on another language's page, its own parts carry that language and the
 * page's words keep the page's (UX-97; WCAG 2.2 3.1.2).
 */
export async function ArticleRow({
  article,
  page,
  query,
}: {
  readonly article: HelpArticleSummary;
  readonly page: Locale;
  readonly query: Readonly<Record<string, string>>;
}) {
  const [reading, format] = await Promise.all([getTranslations(HELP_READING_MESSAGES), getFormatter()]);
  const written = languageOf({ written: article.locale, page });
  // The page's words inside a row marked in the article's language say so again.
  const pageWords = written === undefined ? undefined : page;

  return (
    <Link
      className={`${pageStyles.rowLink} ${styles.timedRow}`}
      href={{ pathname: `${ROUTES.HELP_CENTRE}/${encodeURIComponent(article.key)}`, query }}
      lang={written}
    >
      <span className={`t-body ${pageStyles.rowTitle}`}>{article.title}</span>
      <span className={`t-caption ${pageStyles.body}`}>{article.summary}</span>
      <span className={`t-caption ${pageStyles.muted}`}>
        {article.module}
        {article.publishedAt === null ? null : (
          <span lang={pageWords}>
            {' · '}
            {reading('updated', { day: format.dateTime(new Date(article.publishedAt), 'long') })}
          </span>
        )}
      </span>
      <span className={`t-caption ${styles.minutes}`} lang={pageWords}>
        {reading('minutes', { minutes: article.readingMinutes })}
      </span>
    </Link>
  );
}
