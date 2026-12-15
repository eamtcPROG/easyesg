import { useTranslations } from 'use-intl';
import { LABEL_DIFF_MESSAGES } from '../shared/label-diff-messages';

/** The label diff's arm where EFRAG publishes no labels in this locale for both versions, so no official comparison. */
export function LabelDiffUnofficial() {
  const t = useTranslations(LABEL_DIFF_MESSAGES);
  return <p className="t-body text-[var(--text-muted)]">{t('unofficial')}</p>;
}
