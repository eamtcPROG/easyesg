import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import pageStyles from '../../../shared/help-page.module.css';
import { HELP_ARTICLE_MESSAGES } from '../shared/help-article-messages';

/**
 * S-33's save toggle on a card of its own (task 235; `architecture.md` §12.5.6's task-235 row (5)) — where *Apply this to
 * your report* is left out: no draft, an article naming no field, or a report presenting none of them.
 */
export async function SaveForLater({ save }: { readonly save: ReactNode }) {
  const t = await getTranslations(HELP_ARTICLE_MESSAGES);

  return (
    <section aria-labelledby="article-save" className={pageStyles.card}>
      <div className={pageStyles.cardHead}>
        <h2 id="article-save" className={pageStyles.eyebrow}>
          {t('save.title')}
        </h2>
      </div>
      <div className={pageStyles.cardBody}>{save}</div>
    </section>
  );
}
