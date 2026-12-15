import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { MONITOR_ROSTER_MESSAGES } from '../../../shared/monitor-roster-messages';

/**
 * S-44 for an organization that is no monitor — a company's or a firm's member who typed the address. The body says
 * whose screen this is; their work is elsewhere, and nothing here leads there.
 */
export async function MonitorRosterNotMonitor() {
  const t = await getTranslations(`${MONITOR_ROSTER_MESSAGES}.error.notMonitor`);
  return (
    <Callout intent={CALLOUT_INTENT.WARNING} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
