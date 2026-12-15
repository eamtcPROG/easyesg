import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { REQUEST_ACCESS_MESSAGES } from '../shared/request-access-messages';

/**
 * S-41 for a firm's staff member (§8.1's *error — permission*): the request is the Administrator's (UC-198), and the body
 * names them.
 */
export async function RequestAccessNotPermitted() {
  const t = await getTranslations(`${REQUEST_ACCESS_MESSAGES}.permission`);
  return (
    <Callout intent={CALLOUT_INTENT.WARNING} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
