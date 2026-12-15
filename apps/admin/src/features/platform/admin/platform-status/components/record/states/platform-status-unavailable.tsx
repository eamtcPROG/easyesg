import { BUTTON_VARIANT, Button, CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { PLATFORM_STATUS_MESSAGES } from '../shared/platform-status-messages';

/** A-24's *error — recoverable* (task 233), with a retry. */
export function PlatformStatusUnavailable({ onRetry }: { readonly onRetry: () => void }) {
  const t = useTranslations(`${PLATFORM_STATUS_MESSAGES}.unavailable`);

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
