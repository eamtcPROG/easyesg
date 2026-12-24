import { getNow } from 'next-intl/server';
import { readsThroughMonitor } from '@/lib/membership';
import { readActiveMembership } from '@/server/data/memberships';
import { readSupportAccess } from '@/server/data/support-access';
import { ActiveBar } from '../active/section/active-bar';
import { AwaitingRequests } from '../awaiting/section/awaiting-requests';

/**
 * UX-124's organization side (task 67.9; A-07's *organization's side*; FR-78 as amended 14 Sep 2026) — what stands on
 * every signed-in tenant screen saying that EasyESG support is asking to read the organization's reports, or
 * is reading them now.
 *
 * **In the `(app)` layout, beside the global tier**, because *every signed-in screen* is the requirement and that
 * layout is the one ancestor they share — S-04 and S-35 included, where no membership is active and this draws
 * nothing. **Since task 238 several may run at once** — an operator's, and grants given with requests to support,
 * one report each — so each running grant is a bar of its own.
 *
 * **The read is this section's; the parts take what was read.** Access running now is a slim bar under the band, and a
 * request waiting for an answer a card floating at the window's foot (task 288; UX-86, UX-124). A running grant's bar is handed the membership the global tier
 * already read in this request, which is what decides whether it offers *End access* — presentation only.
 *
 * **Read only where a membership is active** (task 267, §12.5.6's row (5)): the grants are an organization's, and a
 * session acting for none has none to show. It is also what keeps S-37 from sending itself to S-37 — a firm's person
 * taken out of a client acts for no organization while the session still names the client, and the api refuses any
 * organization's read with the reason. The membership comes from the per-request cache the global tier fills, so the
 * order costs no round trip.
 */
export async function SupportAccessBanners() {
  const [membership, now] = await Promise.all([readActiveMembership(), getNow()]);
  // A monitor's officer reading a client (task 248.2) is no member of it: the api refuses them the client's grants.
  if (membership === null || readsThroughMonitor(membership)) return null;
  const shown = await readSupportAccess();
  if (shown === null || (shown.active.length === 0 && shown.awaiting.length === 0)) return null;

  return (
    <>
      {shown.active.map((request) => (
        <ActiveBar key={request.id} request={request} now={now} membership={membership} />
      ))}
      {shown.awaiting.length === 0 ? null : <AwaitingRequests requests={shown.awaiting} />}
    </>
  );
}
