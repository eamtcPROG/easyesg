import { AddClientSection } from '@/features/monitor/add/components/section/add-client-section';
import { ADD_CLIENT_MESSAGES } from '@/features/monitor/add/components/shared/add-client-messages';
import { activateRequestLocale, localizedPageTitle, type LocaleParams } from '@/i18n/page';

/**
 * S-45 — Add a client · MO · UC-218 · Focus inside the workspace chrome (task 245.3)
 *
 * The monitoring organization asks a company, by its easyESG name and an Administrator's address, to let it follow its
 * reporting (`architecture.md` §12.5.6's task-245 row (1), (5)). States (§8.1): ready, the company's name filled in where S-44's *ask again*
 * led here (`?again=`, task 293) · submitting · invalid · success —
 * requested, or invited and waiting · error — recoverable (the api's refusal as received) · error — permission (an
 * officer) · error — not a monitor · loading — initial (`loading.tsx`).
 *
 * **This file is a shell** (`shell-composes-only`).
 */
type Props = {
  params: LocaleParams;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const generateMetadata = localizedPageTitle(ADD_CLIENT_MESSAGES);

export default async function AddClientPage({ params, searchParams }: Props) {
  await activateRequestLocale(params);
  return <AddClientSection searchParams={searchParams} />;
}
