import type { HelpArticleLink } from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { HELP_READING_MESSAGES } from '../../../shared/help-reading-messages';
import { languageOf } from '../../../shared/help-language';
import pageStyles from '../../../shared/help-page.module.css';
import { HELP_ARTICLE_MESSAGES } from '../shared/help-article-messages';
import styles from './rail.module.css';

/**
 * S-33's *Read next* (tasks 77, 227, 229; artboard 03) — the articles this one names that are in force, as rows in a
 * card of the right-hand column, each its title over its module and reading time — *B3 · 3 min* — in its own language
 * where it fell back, the minutes in the page's, and keeping the help's. Absent where it names none.
 */
export async function ArticleReadNext({
  related,
  page,
  query,
}: {
  readonly related: readonly HelpArticleLink[];
  readonly page: Locale;
  readonly query: Readonly<Record<string, string>>;
}) {
  if (related.length === 0) return null;
  const [t, reading] = await Promise.all([
    getTranslations(HELP_ARTICLE_MESSAGES),
    getTranslations(HELP_READING_MESSAGES),
  ]);

  return (
    <section aria-labelledby="article-next" className={pageStyles.card}>
      <div className={pageStyles.cardHead}>
        <h2 id="article-next" className={pageStyles.eyebrow}>
          {t('readNext')}
        </h2>
      </div>
      <ul className={pageStyles.rows}>
        {related.map((link) => {
          const written = languageOf({ written: link.locale, page });
          return (
            <li key={link.key}>
              <Link
                className={pageStyles.rowLink}
                href={{ pathname: `${ROUTES.HELP_CENTRE}/${encodeURIComponent(link.key)}`, query }}
                lang={written}
              >
                <span className={`t-body ${pageStyles.rowTitle}`}>{link.title}</span>
                <span className={`t-caption ${pageStyles.muted} ${styles.linkMeta}`}>
                  <span>{link.module}</span>
                  <span lang={written === undefined ? undefined : page}>
                    {reading('minutes', { minutes: link.readingMinutes })}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
