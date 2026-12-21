import { AdvisorsSection } from '@/features/organization/access/components/advisor/section/advisors-section';
import { ADVISOR_ACCESS_MESSAGES } from '@/features/organization/access/components/advisor/shared/advisor-access-messages';
import { activateRequestLocale, localizedPageTitle, type LocaleParams } from '@/i18n/page';

/**
 * S-16 — Users & access, *Advisors* · OA · UC-198, UC-201 … UC-204 · Index (task 289; a region of the screen from task
 * 119). A shell: it pins the locale and renders the section.
 *
 * States (§8.1): ready · empty, first use · error, recoverable and permission · loading, beside it. **Not found** for a
 * firm and a monitoring organization, whose tabs do not offer it.
 */
export const generateMetadata = localizedPageTitle(ADVISOR_ACCESS_MESSAGES);

export default async function AdvisorsPage({ params }: { params: LocaleParams }) {
  await activateRequestLocale(params);
  return <AdvisorsSection />;
}
