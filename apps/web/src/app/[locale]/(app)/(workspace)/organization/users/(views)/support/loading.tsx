import { getTranslations } from 'next-intl/server';
import { AccessViewLoading } from '@/features/organization/access/components/section/access-view-loading';
import { SUPPORT_GRANTS_MESSAGES } from '@/features/organization/access/components/support/shared/support-grants-messages';

/** *Support access*'s **loading — initial** (§8.1) — the list alone; the title and the tabs are the layout's. */
export default async function SupportAccessLoading() {
  const t = await getTranslations(SUPPORT_GRANTS_MESSAGES);
  return <AccessViewLoading>{t('loading')}</AccessViewLoading>;
}
