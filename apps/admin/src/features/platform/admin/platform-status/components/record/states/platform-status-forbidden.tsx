import { CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { PLATFORM_STATUS_MESSAGES } from '../shared/platform-status-messages';

/**
 * A-24's *error — permission* (task 233): an operator whose roles do not publish the status — a Billing Operator, or a
 * Platform Administrator without the operations role. It names who publishes it — the boundary explained rather than
 * hidden.
 */
export function PlatformStatusForbidden() {
  const t = useTranslations(`${PLATFORM_STATUS_MESSAGES}.forbidden`);

  return (
    <Callout intent={CALLOUT_INTENT.ATTENTION} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
