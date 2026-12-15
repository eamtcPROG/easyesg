import type { HelpArticleSummary } from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { HELP_READING_MESSAGES } from '../../../shared/help-reading-messages';
import { languageOf } from '../../../shared/help-language';
import pageStyles from '../../../shared/help-page.module.css';
import { draftHref, type OpenDraft } from '../../../shared/open-draft';
import { HELP_CENTRE_MESSAGES } from '../shared/help-centre-messages';
import styles from './work.module.css';

/** Where a module's name is worded — the wizard's own, so the help names a module as S-07 does. */
const MODULE_NAMES = 'organization.wizard.modules';

/**
 * S-32's *Because you have a draft open* (task 235; artboard 01; `architecture.md` §12.5.6's task-235 rows (2), (3)) —
 * the draft the reader was working in, named as S-07 names its module, then its entity and year, with *Back to* it;
 * beneath, at most three of the module's articles in the library's order. With no module the block names the report
 * and leads back to its entry, and holds no articles. The section draws it only where there is a draft.
 */
export async function DraftOpen({
  draft,
  articles,
  page,
  query,
}: {
  readonly draft: OpenDraft;
  readonly articles: readonly HelpArticleSummary[];
  readonly page: Locale;
  readonly query: Readonly<Record<string, string>>;
}) {
  const [t, modules, reading] = await Promise.all([
    getTranslations(HELP_CENTRE_MESSAGES),
    getTranslations(MODULE_NAMES),
    getTranslations(HELP_READING_MESSAGES),
  ]);
  const { module, report } = draft;

  return (
    <section aria-labelledby="help-draft-open" className={`${pageStyles.card} ${pageStyles.lead}`}>
      <div className={styles.head}>
        <div className={styles.named}>
          <h2 id="help-draft-open" className={pageStyles.eyebrow}>
            {t('draft.eyebrow')}
          </h2>
          <p className={`t-body ${styles.title}`}>
            {module === null ? null : <span>{t('draft.module', { code: module, name: modules(module) })}</span>}
            <span>{report.subject.entityName}</span>
            <span>{report.subject.fiscalYear}</span>
          </p>
        </div>
        <Button asChild variant={BUTTON_VARIANT.PRIMARY}>
          <Link href={draftHref(draft)}>
            {module === null ? t('draft.backReport') : t('draft.back', { code: module })}
          </Link>
        </Button>
      </div>
      {articles.length === 0 ? null : (
        <ul className={styles.articles}>
          {articles.map((article) => {
            const written = languageOf({ written: article.locale, page });
            return (
              <li key={article.key}>
                <Link
                  className={pageStyles.rowLink}
                  href={{ pathname: `${ROUTES.HELP_CENTRE}/${encodeURIComponent(article.key)}`, query }}
                  lang={written}
                >
                  <span className={`t-body ${pageStyles.rowTitle}`}>{article.title}</span>
                  <span className={`t-caption ${pageStyles.muted} ${styles.meta}`}>
                    <span>{article.summary}</span>
                    <span lang={written === undefined ? undefined : page}>
                      {reading('minutes', { minutes: article.readingMinutes })}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
