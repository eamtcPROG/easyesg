import { BUTTON_VARIANT, Button, CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { SUPPORT_REQUESTS_MESSAGES } from '../shared/support-requests-messages';

/** A-22's *error — recoverable* (task 239), with a retry. */
export function SupportRequestsUnavailable({ onRetry }: { readonly onRetry: () => void }) {
  const t = useTranslations(`${SUPPORT_REQUESTS_MESSAGES}.unavailable`);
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
