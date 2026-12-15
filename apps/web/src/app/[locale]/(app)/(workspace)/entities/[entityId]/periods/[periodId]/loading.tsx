import { PeriodRecordLoading } from '@/features/periods/components/section/period-record-loading';

/**
 * S-14's record's loading state (§8.1, UX-90; task 137). It stands where the periods index's used to, which drew the
 * list's heading over one period. **No `activateRequestLocale`**: Next passes `loading.tsx` no props, so its messages
 * resolve through `requestLocale` alone, correct only while `[locale]` declares `force-dynamic` — the file kind
 * `apps/web/CLAUDE.md` names first to check when §14.2's decision is taken.
 */
export default function ReportingPeriodRecordLoading() {
  return <PeriodRecordLoading />;
}
