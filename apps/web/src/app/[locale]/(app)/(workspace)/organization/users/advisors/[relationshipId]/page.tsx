import { AdvisorRecordSection } from '@/features/organization/access/components/advisor/section/advisor-record-section';
import { RECORD_MESSAGES } from '@/features/organization/access/components/shared/record-messages';
import { ACCESS_TAB } from '@/features/organization/access/tools/access-tabs';
import { activateRequestLocale, localizedPageTitle, type LocaleParams } from '@/i18n/page';

/**
 * S-16 — one advisory firm's access · OA · UC-203, UC-204 · Record (task 289). Beneath *Advisors*, without the tabs: the
 * way back is the bar's (UX-139). A shell: it pins the locale and renders the section.
 *
 * States (§8.1): ready · no access running at this address · error, recoverable and permission · loading, beside it.
 */
export const generateMetadata = localizedPageTitle(RECORD_MESSAGES[ACCESS_TAB.ADVISORS]);

export default async function AdvisorAccessPage({
  params,
}: {
  params: Promise<{ locale: string; relationshipId: string }>;
}) {
  const { relationshipId } = await params;
  await activateRequestLocale(params as unknown as LocaleParams);
  return <AdvisorRecordSection relationshipId={relationshipId} />;
}
