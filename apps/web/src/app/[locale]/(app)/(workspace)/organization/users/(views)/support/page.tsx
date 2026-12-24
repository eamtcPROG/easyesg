import { SupportSection } from '@/features/organization/access/components/support/section/support-section';
import { SUPPORT_GRANTS_MESSAGES } from '@/features/organization/access/components/support/shared/support-grants-messages';
import { activateRequestLocale, localizedPageTitle, type LocaleParams } from '@/i18n/page';

/**
 * S-16 — Users & access, *Support access* · OA · Index (task 289; a region of the screen from task 238). A shell: it pins
 * the locale and renders the section, a page of grants and how many rows by the address (UX-4, UX-141).
 *
 * States (§8.1): ready · empty, first use · error, recoverable and permission · loading, beside it.
 */
type Props = {
  params: LocaleParams;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const generateMetadata = localizedPageTitle(SUPPORT_GRANTS_MESSAGES);

export default async function SupportAccessPage({ params, searchParams }: Props) {
  await activateRequestLocale(params);
  return <SupportSection searchParams={searchParams} />;
}
