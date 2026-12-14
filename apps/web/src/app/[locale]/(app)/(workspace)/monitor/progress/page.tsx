import { MONITOR_PROGRESS_MESSAGES } from '@/features/monitor/progress/components/shared/monitor-progress-messages';
import { MonitorProgressSection } from '@/features/monitor/progress/components/section/monitor-progress-section';
import { activateRequestLocale, localizedPageTitle, type LocaleParams } from '@/i18n/page';

/**
 * S-47 — Portfolio progress board · MO · UC-228, UC-232 · Index (task 250.1)
 *
 * The monitoring organization's open report requests, each in one of five places with the completion read from the
 * report the company named, and the board's workbook (`architecture.md` §12.5.6's task-250 row). States (§8.1): ready ·
 * empty — first use (no open request) · empty — filtered · error — not a monitor · error — recoverable · loading —
 * initial (`loading.tsx`).
 *
 * **This file is a shell** (`shell-composes-only`): it pins the locale and renders the section, which reads, decides the
 * arm and draws.
 */
type Props = {
  params: LocaleParams;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const generateMetadata = localizedPageTitle(MONITOR_PROGRESS_MESSAGES);

export default async function MonitorProgressPage({ params, searchParams }: Props) {
  await activateRequestLocale(params);
  return <MonitorProgressSection searchParams={searchParams} />;
}
