import { MonitoringSection } from '@/features/organization/access/components/monitor/section/monitoring-section';
import { MONITOR_ACCESS_MESSAGES } from '@/features/organization/access/components/monitor/shared/monitor-access-messages';
import { activateRequestLocale, localizedPageTitle, type LocaleParams } from '@/i18n/page';

/**
 * S-16 — Users & access, *Monitoring* · OA · UC-221 … UC-224 · Index (task 289; a region of the screen from task 246).
 * A shell: it pins the locale and renders the section, the record of openings paged by the address's `?page=`.
 *
 * States (§8.1): ready · empty, first use · partial, the list or the record alone unread · error, permission · loading,
 * beside it. **Not found** for a firm and a monitoring organization, whose tabs do not offer it.
 */
type Props = {
  params: LocaleParams;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const generateMetadata = localizedPageTitle(MONITOR_ACCESS_MESSAGES);

export default async function MonitoringPage({ params, searchParams }: Props) {
  await activateRequestLocale(params);
  return <MonitoringSection searchParams={searchParams} />;
}
