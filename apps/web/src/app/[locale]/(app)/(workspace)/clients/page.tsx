import { RosterSection } from '@/features/advisor/roster/components/roster-section';
import { ROSTER_MESSAGES } from '@/features/advisor/roster/components/roster-messages';
import { activateRequestLocale, localizedPageTitle, type LocaleParams } from '@/i18n/page';

/**
 * S-40 — Client roster · AD · UC-199, UC-200, UC-205 · Index (task 118.1)
 *
 * The advisory firm's clients in all six states, its *Clients* entry and its Home (§4.3; `architecture.md` §12.5.6's
 * task-118 row). States (§8.1): ready · empty — first use · empty — filtered · error — permission (a staff member) ·
 * error — not a firm · error — recoverable · loading — initial (`loading.tsx`).
 *
 * **This file is a shell** (`shell-composes-only`): it pins the locale and renders the section, which reads, decides the
 * arm and draws.
 */
type Props = {
  params: LocaleParams;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const generateMetadata = localizedPageTitle(ROSTER_MESSAGES);

export default async function ClientRosterPage({ params, searchParams }: Props) {
  await activateRequestLocale(params);
  return <RosterSection searchParams={searchParams} />;
}
