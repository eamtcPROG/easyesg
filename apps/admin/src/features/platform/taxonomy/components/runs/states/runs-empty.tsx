import { useTranslations } from 'use-intl';
import { RUNS_MESSAGES } from '../shared/runs-messages';

/** The runs region's empty arm (task 67.7): no run has been started yet. */
export function RunsEmpty() {
  const t = useTranslations(RUNS_MESSAGES);
  return <p className="t-body text-[var(--text-muted)]">{t('empty')}</p>;
}
