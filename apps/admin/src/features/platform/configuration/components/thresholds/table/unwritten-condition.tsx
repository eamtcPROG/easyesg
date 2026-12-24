import { useTranslations } from 'use-intl';
import { THRESHOLD_MESSAGES } from '../shared/threshold-messages';

/** A condition with nothing chosen yet: said, so the row does not read as one that always holds. */
export function UnwrittenCondition() {
  const t = useTranslations(`${THRESHOLD_MESSAGES}.when`);
  return <p className="py-[6px] text-[var(--text-muted)]">{t('unwritten')}</p>;
}
