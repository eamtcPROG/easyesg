import { CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { METRICS_MESSAGES } from '../shared/metrics-messages';

/** §5.2's permission state: the operator's roles do not hold `metrics.read` (task 69; row (6)). */
export function MetricsForbidden() {
  const t = useTranslations(`${METRICS_MESSAGES}.forbidden`);
  return (
    <Callout intent={CALLOUT_INTENT.ATTENTION} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
