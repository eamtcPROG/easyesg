import { MONITOR_REQUESTS_MESSAGES } from '@/features/monitor/requests/components/shared/monitor-requests-messages';
import { MonitorRequestsSection } from '@/features/monitor/requests/components/section/monitor-requests-section';
import { activateRequestLocale, localizedPageTitle, type LocaleParams } from '@/i18n/page';

/**
 * S-46 — Report requests · MO · UC-225, UC-226 · Index (task 247.2)
 *
 * The monitoring organization's open report requests, each with whether its company has named a report, and the ask,
 * change and withdrawal (`architecture.md` §12.5.6's task-247 row). States (§8.1): ready · empty — first use (with
 * clients to ask, and with none granted yet) · empty — filtered · error — not a monitor · error — recoverable ·
 * loading — initial (`loading.tsx`).
 *
 * **This file is a shell** (`shell-composes-only`): it pins the locale and renders the section, which reads, decides the
 * arm and draws.
 */
type Props = {
  params: LocaleParams;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const generateMetadata = localizedPageTitle(MONITOR_REQUESTS_MESSAGES);

export default async function MonitorRequestsPage({ params, searchParams }: Props) {
  await activateRequestLocale(params);
  return <MonitorRequestsSection searchParams={searchParams} />;
}
