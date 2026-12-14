import { MonitorRosterSection } from '@/features/monitor/roster/components/section/monitor-roster-section';
import { MONITOR_ROSTER_MESSAGES } from '@/features/monitor/shared/monitor-roster-messages';
import { activateRequestLocale, localizedPageTitle, type LocaleParams } from '@/i18n/page';

/**
 * S-44 — Monitored-client roster · MO · UC-219, UC-220 · Index (task 245.3)
 *
 * The monitoring organization's clients in all six states, its *Clients* entry and its Home (§4.3; `architecture.md`
 * §12.5.6's task-245 row (9), (12)). States (§8.1): ready · empty — first use (the Administrator's, and an officer's with
 * no client assigned) · empty — filtered · error — not a monitor · error — recoverable · loading — initial
 * (`loading.tsx`).
 *
 * **This file is a shell** (`shell-composes-only`): it pins the locale and renders the section, which reads, decides the
 * arm and draws.
 */
type Props = {
  params: LocaleParams;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const generateMetadata = localizedPageTitle(MONITOR_ROSTER_MESSAGES);

export default async function MonitorRosterPage({ params, searchParams }: Props) {
  await activateRequestLocale(params);
  return <MonitorRosterSection searchParams={searchParams} />;
}
