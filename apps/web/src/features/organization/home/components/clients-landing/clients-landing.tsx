import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { isFirm, isMonitor, readsThroughMonitor } from '@/lib/membership';
import { readActiveMembership } from '@/server/data/memberships';

/**
 * An organization that holds no reports lands on its *Clients* entry, never on S-05's overview, which is of reporting
 * periods: an advisory firm on S-40 (tasks 116.5, 118.1; `architecture.md` §12.5.6's task-116 row (8)), and a monitoring
 * organization on S-44 (task 245.3; the task-245 row (6), (9)). Every way to `/home` — §4.3's branch after sign-in,
 * S-04's exit, the band's brand mark, a switch landing — arrives there.
 *
 * **Rendered first and outside every boundary**, like `OrganizationChoiceGate`, so the redirect is the response's
 * status rather than a navigation arriving in the stream. Its read is the `cache()`d membership the global tier already
 * awaited, so it costs no request; for a company it renders nothing. Named for where it sends, since task 245.3 gave it
 * a second organization type to send. Since task 248.2 a session reading a client through a monitor lands on S-06.
 */
export async function ClientsLanding() {
  const [membership, locale] = await Promise.all([readActiveMembership(), getLocale()]);
  // A monitor's officer inside a client lands on its named reports (task 248.2; §12.5.6's task-248 row (f)): S-05's
  // overview is of the client's periods, which the entry does not open.
  if (readsThroughMonitor(membership)) redirect({ href: ROUTES.REPORTS, locale });
  if (isFirm(membership)) redirect({ href: ROUTES.CLIENTS, locale });
  if (isMonitor(membership)) redirect({ href: ROUTES.MONITOR_CLIENTS, locale });
  return null;
}
