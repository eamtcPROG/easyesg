import { getTranslations } from 'next-intl/server';
import { AccessViewLoading } from '@/features/organization/access/components/section/access-view-loading';
import { MONITOR_ACCESS_MESSAGES } from '@/features/organization/access/components/monitor/shared/monitor-access-messages';

/** *Monitoring*'s **loading — initial** (§8.1) — the list alone; the title and the tabs are the layout's. */
export default async function MonitoringLoading() {
  const t = await getTranslations(MONITOR_ACCESS_MESSAGES);
  return <AccessViewLoading>{t('loading')}</AccessViewLoading>;
}
