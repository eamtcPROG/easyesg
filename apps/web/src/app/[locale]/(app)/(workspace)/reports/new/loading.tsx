import { NewReportLoading } from '@/features/reports/creation/components/section/new-report-loading';

/**
 * S-39's loading state (§8.1, UX-90). **No `activateRequestLocale`**: Next passes `loading.tsx` no props, so its messages
 * resolve through `requestLocale` alone, correct only while `[locale]` declares `force-dynamic` — the file kind
 * `apps/web/CLAUDE.md` names first to check when §14.2's decision is taken.
 */
export default function NewReportRouteLoading() {
  return <NewReportLoading />;
}
