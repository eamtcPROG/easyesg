import { NewPeriodLoading } from '@/features/periods/components/section/new-period-loading';

/**
 * S-14's create form's loading state (§8.1, UX-90). A record route under an index takes its own, or the index's would
 * draw the list's heading over the form. **No `activateRequestLocale`**: Next passes `loading.tsx` no props, so its messages
 * resolve through `requestLocale` alone, correct only while `[locale]` declares `force-dynamic` — the file kind
 * `apps/web/CLAUDE.md` names first to check when §14.2's decision is taken.
 */
export default function NewReportingPeriodLoading() {
  return <NewPeriodLoading />;
}
