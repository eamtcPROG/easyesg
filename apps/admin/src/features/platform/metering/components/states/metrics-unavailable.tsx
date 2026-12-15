import { BUTTON_VARIANT, Button, CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { METRICS_MESSAGES } from '../shared/metrics-messages';

/** §5.2's recoverable error: the read failed, nothing is shown as a figure, and it can be asked again. */
export function MetricsUnavailable({ onRetry }: { readonly onRetry: () => void }) {
  const t = useTranslations(`${METRICS_MESSAGES}.unavailable`);
  return (
    <Callout
      intent={CALLOUT_INTENT.ERROR}
      title={t('title')}
      action={
        <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onRetry}>
          {t('action')}
        </Button>
      }
    >
      {t('body')}
    </Callout>
  );
}
