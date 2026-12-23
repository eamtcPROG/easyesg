import { BUTTON_VARIANT, Button, CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import type { SupportViewMessages } from './support-requests-messages';

/**
 * A view's *error — recoverable* (tasks 239, 196), in its own words, with a retry. In `components/shared/` because both
 * views draw it.
 */
export function SupportViewUnavailable({
  messages,
  onRetry,
}: {
  readonly messages: SupportViewMessages;
  readonly onRetry: () => void;
}) {
  const t = useTranslations(messages);
  return (
    <Callout
      intent={CALLOUT_INTENT.ERROR}
      title={t('unavailable.title')}
      action={
        <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onRetry}>
          {t('unavailable.action')}
        </Button>
      }
    >
      {t('unavailable.body')}
    </Callout>
  );
}
