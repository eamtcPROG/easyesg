import { getTranslations } from 'next-intl/server';
import { AccessViewLoading } from '@/features/organization/access/components/section/access-view-loading';
import { ADVISOR_ACCESS_MESSAGES } from '@/features/organization/access/components/advisor/shared/advisor-access-messages';

/** *Advisors*' **loading — initial** (§8.1) — the list alone; the title and the tabs are the layout's. */
export default async function AdvisorsLoading() {
  const t = await getTranslations(ADVISOR_ACCESS_MESSAGES);
  return <AccessViewLoading>{t('loading')}</AccessViewLoading>;
}
