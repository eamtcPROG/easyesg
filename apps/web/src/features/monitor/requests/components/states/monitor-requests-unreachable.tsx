import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { MONITOR_REQUESTS_MESSAGES } from '../shared/monitor-requests-messages';

/** S-46 while its read failed (§8.1's *error — recoverable*): the body says to reload, the whole of the remedy. */
export async function MonitorRequestsUnreachable() {
  const t = await getTranslations(`${MONITOR_REQUESTS_MESSAGES}.error.unreachable`);
  return (
    <Callout intent={CALLOUT_INTENT.ERROR} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
