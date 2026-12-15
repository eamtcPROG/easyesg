import { BUTTON_VARIANT, Button, CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { HELP_SEARCHES_MESSAGES } from '../shared/help-searches-messages';

/** A-23's *error — recoverable* (task 232), with a retry. */
export function HelpSearchesUnavailable({ onRetry }: { readonly onRetry: () => void }) {
  const t = useTranslations(`${HELP_SEARCHES_MESSAGES}.unavailable`);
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
