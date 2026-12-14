import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { MONITOR_PROGRESS_MESSAGES } from '../shared/monitor-progress-messages';

/** S-47 while its read failed (§8.1's *error — recoverable*): the body says to reload, the whole of the remedy. */
export async function MonitorProgressUnreachable() {
  const t = await getTranslations(`${MONITOR_PROGRESS_MESSAGES}.error.unreachable`);
  return (
    <Callout intent={CALLOUT_INTENT.ERROR} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
