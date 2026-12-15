import { ReportsLoading } from '@/features/reports/index/components/section/reports-loading';

/**
 * S-06's loading state (§8.1, UX-90). **No `activateRequestLocale`**: Next passes `loading.tsx` no props, so its messages
 * resolve through `requestLocale` alone, correct only while `[locale]` declares `force-dynamic` — the file kind
 * `apps/web/CLAUDE.md` names first to check when §14.2's decision is taken.
 */
export default function ReportsIndexLoading() {
  return <ReportsLoading />;
}
