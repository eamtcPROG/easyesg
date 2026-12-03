import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { isFirm, readActiveMembership } from '@/server/data/memberships';

/**
 * An advisory firm's *Home* is its *Clients* entry (task 116.5; `architecture.md` §12.5.6's task-116 row (8)): S-05's
 * overview is of reporting periods, and a firm holds none, so it is not offered — every way to `/home` (§4.3's branch
 * after sign-in, S-04's exit, the band's brand mark, a switch landing) arrives at S-41, the request form, until task
 * 118.1 puts the roster S-40 there.
 *
 * **Rendered first and outside every boundary**, like `OrganizationChoiceGate`, so the redirect is the response's
 * status rather than a navigation arriving in the stream. Its read is the `cache()`d membership the global tier already
 * awaited, so it costs no request; for a company it renders nothing.
 */
export async function FirmLanding() {
  const [membership, locale] = await Promise.all([readActiveMembership(), getLocale()]);
  if (isFirm(membership)) redirect({ href: ROUTES.CLIENT_REQUEST, locale });
  return null;
}
