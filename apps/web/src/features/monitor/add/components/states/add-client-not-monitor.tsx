import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { ADD_CLIENT_MESSAGES } from '../shared/add-client-messages';

/**
 * S-45 for an organization that is no monitor — a company's or a firm's member who typed the address. The body says
 * whose screen this is; there is no step here to offer.
 */
export async function AddClientNotMonitor() {
  const t = await getTranslations(`${ADD_CLIENT_MESSAGES}.notMonitor`);
  return (
    <Callout intent={CALLOUT_INTENT.WARNING} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
