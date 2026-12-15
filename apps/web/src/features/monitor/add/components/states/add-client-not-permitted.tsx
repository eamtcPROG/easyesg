import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { ADD_CLIENT_MESSAGES } from '../shared/add-client-messages';

/**
 * S-45 for an officer (§8.1's *error — permission*): adding a client is the Administrator's (`architecture.md` §12.5.6's
 * task-245 row (7)), and the body names them.
 */
export async function AddClientNotPermitted() {
  const t = await getTranslations(`${ADD_CLIENT_MESSAGES}.permission`);
  return (
    <Callout intent={CALLOUT_INTENT.WARNING} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
