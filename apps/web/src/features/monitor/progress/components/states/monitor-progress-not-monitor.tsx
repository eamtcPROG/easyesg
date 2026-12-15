import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { MONITOR_PROGRESS_MESSAGES } from '../shared/monitor-progress-messages';

/**
 * S-47 for an organization that is no monitor — a company's or a firm's member who typed the address. The body says
 * whose screen this is, and there is no step here to offer.
 */
export async function MonitorProgressNotMonitor() {
  const t = await getTranslations(`${MONITOR_PROGRESS_MESSAGES}.error.notMonitor`);
  return (
    <Callout intent={CALLOUT_INTENT.WARNING} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
