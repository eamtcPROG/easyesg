import { useTranslations } from 'use-intl';
import { LABEL_DIFF_MESSAGES } from '../shared/label-diff-messages';

/** The label diff's empty arm: an official comparison in which no label changed. */
export function LabelDiffUnchanged() {
  const t = useTranslations(LABEL_DIFF_MESSAGES);
  return <p className="t-body text-[var(--text-muted)]">{t('unchanged')}</p>;
}
