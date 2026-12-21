import type { MonitoringAccessEntry } from '@easyesg/contracts';
import { RecordSection } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { PeopleList } from '../../shared/people-list';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';

/**
 * Who at the organization can open the reports named (FR-220 behaviour 2) — its administrators and each officer whose
 * limit names this client or who has none, read inside the monitor's query.
 */
export async function MonitorOpeners({ entry }: { readonly entry: MonitoringAccessEntry }) {
  const t = await getTranslations(`${MONITOR_ACCESS_MESSAGES}.record.openers`);
  return (
    <RecordSection
      id="monitor-openers"
      heading={t('heading')}
      description={t('description', { monitor: entry.monitorName })}
    >
      <PeopleList people={entry.openers} organization={entry.monitorName} none={t('none')} />
    </RecordSection>
  );
}
