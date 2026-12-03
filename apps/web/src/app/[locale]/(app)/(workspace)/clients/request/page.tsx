import { RequestAccessSection } from '@/features/advisor/components/request-access-section';
import { REQUEST_ACCESS_MESSAGES } from '@/features/advisor/components/request-access-messages';
import { activateRequestLocale, localizedPageTitle, type LocaleParams } from '@/i18n/page';

/**
 * S-41 — Request access to a client · AD · UC-198 · Focus inside the workspace chrome (task 116.7)
 *
 * **The advisory firm's *Clients* entry and its landing until task 118.1 builds the roster S-40 at `/clients`**
 * (`architecture.md` §12.5.6's task-116 row (8)). So the heading draws no breadcrumb, no arrow and no *cancel*, all three
 * of which `design_spec.md` S-41 points at S-40: a way back to a screen that does not exist is a link that 404s.
 *
 * **One way to identify a client, the Administrator's address.** The access code is task 119.5's, which builds the
 * client's half — the code — and adds the second field here (row (2)). The client counter is S-40's, with task 118.1;
 * with no plan in force there is no ceiling for it to state, as with S-16's seats.
 *
 * **This file is a shell** (`shell-composes-only`): it pins the locale, and the section reads the membership and chooses
 * the arm.
 */
export const generateMetadata = localizedPageTitle(REQUEST_ACCESS_MESSAGES);

export default async function RequestAccessPage({ params }: { params: LocaleParams }) {
  await activateRequestLocale(params);
  return <RequestAccessSection />;
}
