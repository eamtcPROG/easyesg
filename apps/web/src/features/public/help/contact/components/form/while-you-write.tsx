'use client';

import type { HelpArticleSummary } from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { useTranslations } from 'next-intl';
import { useDeferredValue, useMemo } from 'react';
import { useWatch, type Control } from 'react-hook-form';
import { Link } from '@/i18n/navigation';
import { helpOriginQuery } from '@/lib/help-origin';
import { ROUTES } from '@/lib/routes';
import { languageOf } from '../../../shared/help-language';
import { HELP_READING_MESSAGES } from '../../../shared/help-reading-messages';
import type { ContactFields } from '../../tools/contact-request';
import { whileYouWriteOf, yesShareOf } from '../../tools/while-you-write';
import { CONTACT_MESSAGES } from '../shared/contact-messages';
import styles from '../shared/contact.module.css';

/**
 * S-34's *While you write* (task 236; artboard 04; `architecture.md` §12.5.6's task-236 row (5)) — beside the question,
 * at most two articles of the library the route read, matched in the browser as the question grows, each with its
 * module, reading time and, from twenty votes, its share of *yes*; nothing is drawn until one matches. **Read from the
 * question deferred**, so matching never holds up a keystroke. A link carries the help's origin, as every link inside
 * the help does (task 235).
 */
export function WhileYouWrite({
  control,
  articles,
  locale,
  origin,
}: {
  readonly control: Control<ContactFields>;
  readonly articles: readonly HelpArticleSummary[];
  /** The interface's language, which the library was read in. */
  readonly locale: Locale;
  readonly origin: string | null;
}) {
  const t = useTranslations(CONTACT_MESSAGES);
  const reading = useTranslations(HELP_READING_MESSAGES);
  const question = useDeferredValue(useWatch({ control, name: 'question' }));
  const section = useWatch({ control, name: 'module' });
  const matched = useMemo(
    () => whileYouWriteOf({ question, articles, module: section === '' ? null : section, locale }),
    [question, articles, section, locale],
  );
  const query = useMemo(() => helpOriginQuery(origin), [origin]);

  if (matched.length === 0) return null;

  return (
    <section aria-labelledby="contact-while" aria-live="polite" className={styles.while}>
      <h2 id="contact-while" className={styles.knownHeading}>
        {t('whileYouWrite.heading')}
      </h2>
      <p className={styles.hint}>{t('whileYouWrite.lede', { count: matched.length })}</p>
      <ul className={styles.whileList}>
        {matched.map((article) => {
          const shown = article.modules.includes(section) ? section : (article.modules[0] ?? null);
          const share = yesShareOf(article.votes);
          return (
            <li key={article.key}>
              <Link
                className={styles.whileLink}
                href={{ pathname: `${ROUTES.HELP_CENTRE}/${encodeURIComponent(article.key)}`, query }}
                lang={languageOf({ written: article.locale, page: locale })}
              >
                {article.title}
              </Link>
              <span className={styles.whileMeta}>
                {shown === null ? null : <span>{shown}</span>}
                <span>{reading('minutes', { minutes: article.readingMinutes })}</span>
                {share === null ? null : <span>{t('whileYouWrite.share', { share })}</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
