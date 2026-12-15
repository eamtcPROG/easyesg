import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { REQUEST_ACCESS_MESSAGES } from '../shared/request-access-messages';

/**
 * S-41 for an organization that reports for itself: a company asks nobody for access, and the address is reachable by
 * typing it. The body says where a company's work is; there is no step on this screen to offer.
 */
export async function RequestAccessNotFirm() {
  const t = await getTranslations(`${REQUEST_ACCESS_MESSAGES}.notFirm`);
  return (
    <Callout intent={CALLOUT_INTENT.WARNING} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
