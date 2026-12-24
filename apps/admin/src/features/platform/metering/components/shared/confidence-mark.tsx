import { STATUS_MEANING, StatusChip } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { METRICS_MESSAGES } from './metrics-messages';

/**
 * FR-83's confidence marking — **a required presentation, not an optional annotation** (A-06's validation behaviour;
 * 182/55): how many organizations a figure rests on, always, and the low-confidence chip where that is below its
 * metric's threshold. Admitted to `shared/` because the figures, the funnel and the rule firings all draw it.
 */
export function ConfidenceMark({ contributing, lowConfidence }: { readonly contributing: number; readonly lowConfidence: boolean }) {
  const t = useTranslations(METRICS_MESSAGES);
  return (
    <span className="inline-flex flex-wrap items-center gap-[var(--space-2)]">
      <span className="t-caption text-[var(--text-muted)]">{t('confidence.contributing', { count: contributing })}</span>
      {lowConfidence ? <StatusChip meaning={STATUS_MEANING.ATTENTION}>{t('confidence.low')}</StatusChip> : null}
    </span>
  );
}
