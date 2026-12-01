import { CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useTranslations } from 'use-intl';

/**
 * A-24's *error — permission* (task 233): an operator whose roles do not publish the status — a Billing Operator, or a
 * Platform Administrator without the operations role. It names who publishes it — the boundary explained rather than
 * hidden.
 */
export function PlatformStatusForbidden() {
  const t = useTranslations('platform.platformStatus.forbidden');

  return (
    <Callout intent={CALLOUT_INTENT.ATTENTION} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
