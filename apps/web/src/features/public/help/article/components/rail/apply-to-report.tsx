import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { fieldHref } from '@/lib/field-href';
import pageStyles from '../../../shared/help-page.module.css';
import type { OpenDraft } from '../../../shared/open-draft';
import type { ApplyField } from '../../tools/apply-field';
import { HELP_ARTICLE_MESSAGES } from '../shared/help-article-messages';
import styles from './rail.module.css';

/**
 * S-33's *Apply this to your report* (task 235; artboard 03; `architecture.md` §12.5.6's task-235 row (4)) — the
 * right-hand column's lead for a signed-in reader: the draft as S-32 names it, the one field it opens with the module
 * presenting it and whether it is still unanswered, *Open that field in …* to its address, and the save toggle. The
 * field's label is the article's, in the article's language.
 */
export async function ApplyToReport({
  draft,
  field,
  lang,
  save,
}: {
  readonly draft: OpenDraft;
  readonly field: ApplyField;
  /** The article's own language, where it differs from the page's. */
  readonly lang: string | undefined;
  /** The save toggle, drawn beneath the way to the field. */
  readonly save: ReactNode;
}) {
  const t = await getTranslations(HELP_ARTICLE_MESSAGES);
  const { standing } = field;
  // The label is the article's, in the article's language, so it carries that language inside the page's sentence.
  const where = {
    code: standing.module,
    label: field.label,
    field: (chunks: ReactNode) => <span lang={lang}>{chunks}</span>,
  };

  return (
    <section aria-labelledby="article-apply" className={`${pageStyles.card} ${pageStyles.lead}`}>
      <div className={pageStyles.cardHead}>
        <h2 id="article-apply" className={pageStyles.eyebrow}>
          {t('apply.eyebrow')}
        </h2>
        <p className={`t-body ${styles.draft}`}>
          <span>{draft.report.subject.entityName}</span>
          <span>{draft.report.subject.fiscalYear}</span>
        </p>
        <p className={`t-caption ${pageStyles.muted}`}>
          {standing.answered ? t.rich('apply.answered', where) : t.rich('apply.unanswered', where)}
        </p>
      </div>
      <div className={pageStyles.cardBody}>
        <Button asChild variant={BUTTON_VARIANT.PRIMARY}>
          <Link
            href={fieldHref({
              reportId: draft.report.id,
              module: standing.module,
              field: { elementKey: standing.elementKey, dimensionKey: standing.dimensionKey, ordinal: standing.ordinal },
            })}
          >
            {t('apply.open', { code: standing.module })}
          </Link>
        </Button>
        {save}
      </div>
    </section>
  );
}
