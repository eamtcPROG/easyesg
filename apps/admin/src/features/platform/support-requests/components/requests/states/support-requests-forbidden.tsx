import { CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { SUPPORT_REQUESTS_MESSAGES } from '../shared/support-requests-messages';

/** A-22's *error — permission* (task 239): the operator's roles do not hold the support requests' permission. */
export function SupportRequestsForbidden() {
  const t = useTranslations(`${SUPPORT_REQUESTS_MESSAGES}.forbidden`);
  return (
    <Callout intent={CALLOUT_INTENT.ATTENTION} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
