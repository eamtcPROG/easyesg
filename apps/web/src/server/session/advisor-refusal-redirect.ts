import 'server-only';
import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import type { AdvisorRefusal } from '@/lib/advisor-refusal';
import { advisorRefusalRoute } from '@/lib/routes';

/**
 * Where the api client sends a firm's person whose request found them inside a client they may no longer enter
 * (task 267; FR-197 AC-2, AC-3; UC-203 step 3; 182/143): S-37, signed in, with the reason and the client's name.
 *
 * **`sign-in-redirect.ts`'s shape, without its `?return=`**: the address asked for is the client's, which the reader
 * can no longer reach, so S-37 goes on to the organization chosen, as after sign-in.
 *
 * **It cannot loop**: the api refuses this way only a request acting for an organization, and S-37 makes none — its
 * list and the band's are `GET /memberships`, the band draws nothing organization-scoped where no membership is active,
 * and the support-access banners read only where one is (§12.5.6's task-267 row (5)).
 */
export async function redirectToAdvisorRefusal(refusal: AdvisorRefusal | null): Promise<never> {
  return redirect({ href: advisorRefusalRoute(refusal), locale: await getLocale() });
}
