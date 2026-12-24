import { MonitorRecordSection } from '@/features/organization/access/components/monitor/section/monitor-record-section';
import { RECORD_MESSAGES } from '@/features/organization/access/components/shared/record-messages';
import { ACCESS_TAB } from '@/features/organization/access/tools/access-tabs';
import { activateRequestLocale, localizedPageTitle, type LocaleParams } from '@/i18n/page';

/**
 * S-16 — one monitoring organization's access · OA · UC-223, UC-224, UC-227 · Record (task 289). Beneath *Monitoring*,
 * without the tabs. A shell: it pins the locale and renders the section, its openings paged by the address's `?page=`.
 *
 * States (§8.1): ready · no access running at this address · partial, the openings alone unread · error, recoverable and
 * permission · loading, beside it.
 */
export const generateMetadata = localizedPageTitle(RECORD_MESSAGES[ACCESS_TAB.MONITORING]);

export default async function MonitorAccessPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; relationshipId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { relationshipId } = await params;
  await activateRequestLocale(params as unknown as LocaleParams);
  return <MonitorRecordSection relationshipId={relationshipId} searchParams={searchParams} />;
}
