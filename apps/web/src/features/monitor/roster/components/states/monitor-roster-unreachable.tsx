import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { MONITOR_ROSTER_MESSAGES } from '../../../shared/monitor-roster-messages';

/** S-44 while its read failed (§8.1's *error — recoverable*): the body says to reload, the whole of the remedy. */
export async function MonitorRosterUnreachable() {
  const t = await getTranslations(`${MONITOR_ROSTER_MESSAGES}.error.unreachable`);
  return (
    <Callout intent={CALLOUT_INTENT.ERROR} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
