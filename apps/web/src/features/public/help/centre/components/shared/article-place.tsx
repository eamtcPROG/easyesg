import type { HelpArticleSummary } from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { getFormatter, getTranslations } from 'next-intl/server';
import { HELP_READING_MESSAGES } from '../../../shared/help-reading-messages';
import pageStyles from '../../../shared/help-page.module.css';

/**
 * **In `components/shared/` on one test: is it read by more than one sibling?** The library's rows and *Asked most this
 * month*'s ranked rows both draw it.
 *
 * An article's place in a row (tasks 229, 230): the module it belongs to as the reader is told it, then the day its
 * revision was published, as artboard 01's rows draw *B3 · Energy and emissions · updated 4 August 2026*. Inside a row
 * marked in the article's language, the page's own words say their language again (`pageWords`).
 */
export async function ArticlePlace({
  article,
  pageWords,
}: {
  readonly article: HelpArticleSummary;
  /** The page's language where the row is marked in another, else `undefined`. */
  readonly pageWords: Locale | undefined;
}) {
  const [reading, format] = await Promise.all([getTranslations(HELP_READING_MESSAGES), getFormatter()]);

  return (
    <span className={`t-caption ${pageStyles.muted}`}>
      {article.module}
      {article.publishedAt === null ? null : (
        <span lang={pageWords}>
          {' · '}
          {reading('updated', { day: format.dateTime(new Date(article.publishedAt), 'long') })}
        </span>
      )}
    </span>
  );
}
