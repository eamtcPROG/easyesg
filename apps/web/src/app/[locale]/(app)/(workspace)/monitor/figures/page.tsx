import { MONITOR_FIGURES_MESSAGES } from '@/features/monitor/figures/components/shared/monitor-figures-messages';
import { MonitorFiguresSection } from '@/features/monitor/figures/components/section/monitor-figures-section';
import { activateRequestLocale, localizedPageTitle, type LocaleParams } from '@/i18n/page';

/**
 * S-48 — Combined figures · MO · UC-229, UC-232 · Index (task 250.2)
 *
 * One year's named requests, a column per figure the reader chooses and their totals beneath, from the copy the
 * clients share, and the table's workbook (`architecture.md` §12.5.6's task-250 row). States (§8.1): ready · empty —
 * first use (no report shared) · empty — filtered · error — not a monitor · error — recoverable · loading — initial
 * (`loading.tsx`).
 *
 * **This file is a shell** (`shell-composes-only`): it pins the locale and renders the section, which reads, decides the
 * arm and draws.
 */
type Props = {
  params: LocaleParams;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const generateMetadata = localizedPageTitle(MONITOR_FIGURES_MESSAGES);

export default async function MonitorFiguresPage({ params, searchParams }: Props) {
  await activateRequestLocale(params);
  return <MonitorFiguresSection searchParams={searchParams} />;
}
