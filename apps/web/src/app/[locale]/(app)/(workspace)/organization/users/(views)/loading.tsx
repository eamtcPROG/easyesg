import { getTranslations } from 'next-intl/server';
import { AccessViewLoading } from '@/features/organization/access/components/section/access-view-loading';
import { ACCESS_MESSAGES } from '@/features/organization/access/components/shared/access-messages';

/**
 * *People*'s **loading — initial** (§8.1, UX-90) — the list alone, since the title and the tabs are the layout's.
 *
 * **No `activateRequestLocale` here**: Next passes `loading.tsx` no props, so messages resolve
 * through `requestLocale` alone. That is correct only while `[locale]` declares `force-dynamic` —
 * the same coupling S-03's loading state records, and the reason `apps/web/CLAUDE.md` names
 * `loading.tsx` as the first file to check when §14.2's caching decision is taken.
 */
export default async function PeopleLoading() {
  const t = await getTranslations(ACCESS_MESSAGES);
  return <AccessViewLoading>{t('loading')}</AccessViewLoading>;
}
