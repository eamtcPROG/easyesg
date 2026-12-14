import { BUTTON_VARIANT, Button, CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { DATA_REQUESTS_MESSAGES } from '../../shared/support-requests-messages';

/**
 * What an erasure would do could not be read (task 197), with a retry. Beside `SupportViewUnavailable` rather than
 * through it: that one speaks of a list, and what an operator needs here is that nothing was erased.
 */
export function RequesterErasureUnavailable({ onRetry }: { readonly onRetry: () => void }) {
  const t = useTranslations(`${DATA_REQUESTS_MESSAGES}.erasure.unavailable`);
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
