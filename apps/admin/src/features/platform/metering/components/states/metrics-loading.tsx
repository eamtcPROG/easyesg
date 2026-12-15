import { Skeleton } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { METRICS_MESSAGES } from '../shared/metrics-messages';

/** §5.2's initial loading: the figures' places held while the first read is in flight. */
export function MetricsLoading() {
  const t = useTranslations(METRICS_MESSAGES);
  return (
    <div role="status" aria-label={t('loading')} className="flex flex-col gap-[var(--space-4)]">
      <Skeleton />
      <Skeleton />
      <Skeleton />
    </div>
  );
}
