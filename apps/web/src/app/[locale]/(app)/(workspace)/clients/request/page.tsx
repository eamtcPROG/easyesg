import { RequestAccessSection } from '@/features/advisor/request/components/section/request-access-section';
import { REQUEST_ACCESS_MESSAGES } from '@/features/advisor/request/components/shared/request-access-messages';
import { activateRequestLocale, localizedPageTitle, type LocaleParams } from '@/i18n/page';

/**
 * S-41 — Request access to a client · AD · UC-198 · Focus inside the workspace chrome (task 116.7)
 *
 * Reached from S-40's *request access* and its first-use state (task 118.1), and led back to it by the breadcrumb, the
 * arrow and *cancel* (`design_spec.md` S-41).
 *
 * **One way to identify a client, the Administrator's address.** The access code is task 119.5's, which builds the
 * client's half — the code — and adds the second field here (row (2)). The client counter stands above the form (task
 * 118.1); with no plan in force it states the count alone, as S-16's seats do.
 *
 * **This file is a shell** (`shell-composes-only`): it pins the locale, and the section reads the membership and chooses
 * the arm.
 */
export const generateMetadata = localizedPageTitle(REQUEST_ACCESS_MESSAGES);

export default async function RequestAccessPage({ params }: { params: LocaleParams }) {
  await activateRequestLocale(params);
  return <RequestAccessSection />;
}
