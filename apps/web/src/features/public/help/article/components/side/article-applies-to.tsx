import type { HelpArticle } from '@easyesg/contracts';
import { getTranslations } from 'next-intl/server';
import { HELP_ARTICLE_MESSAGES } from '../shared/help-article-messages';
import styles from './side.module.css';

/**
 * S-33's *Applies to* (tasks 227, 229; artboard 03) — the part of the report the article is about, beneath the contents
 * (`architecture.md` §12.5.6's task-229 row (1), (2)): each module it names, its code beside **the name the exported
 * report gives it** (`reportModules`, so the help and the file never call a module two things); the fields it is about,
 * labelled by the api in the article's language and marked as such; and the taxonomy version it was written for.
 * **An article naming no module draws the module as it tells the reader** — *B1 – B11 · Basic Module*, *Export* — the
 * line it always carried, so the column never opens on fields with no part of the report above them.
 */
export async function ArticleAppliesTo({
  article,
  lang,
}: {
  readonly article: HelpArticle;
  /** The article's language where it differs from the page's. */
  readonly lang: string | undefined;
}) {
  const [t, modules] = await Promise.all([getTranslations(HELP_ARTICLE_MESSAGES), getTranslations('reportModules')]);
  // A code from the wire read as a catalogue key — the one cast, and `has` is what makes it safe: the store admits only
  // the standard's twenty, each named; one a later release adds before its name is shown by its code alone.
  const moduleName = (code: string): string => {
    const key = code as Parameters<typeof modules.has>[0];
    return modules.has(key) ? `${code} · ${modules(key)}` : code;
  };

  return (
    <section aria-labelledby="article-applies" className={styles.applies}>
      <h2 id="article-applies" className={styles.eyebrow}>
        {t('appliesTo')}
      </h2>
      {article.modules.length === 0 ? (
        <p className={`t-caption ${styles.module}`} lang={lang}>
          {article.module}
        </p>
      ) : (
        <ul className={styles.modules}>
          {article.modules.map((code) => (
            <li key={code} className={`t-caption ${styles.module}`}>
              {moduleName(code)}
            </li>
          ))}
        </ul>
      )}
      {article.fields.length === 0 ? null : (
        <p className={`t-caption ${styles.fields}`} lang={lang}>
          {article.fields.map((field) => field.label).join(', ')}
        </p>
      )}
      {article.taxonomyVersion === null ? null : (
        <p className={`t-caption ${styles.version}`}>{t('taxonomy', { version: article.taxonomyVersion })}</p>
      )}
    </section>
  );
}
