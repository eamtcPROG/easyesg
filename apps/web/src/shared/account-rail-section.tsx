import { mayAdminister, organizationTypeOf, readsThroughMonitor } from '@/lib/membership';
import { readActiveMembership } from '@/server/data/memberships';
import { AccountRail } from './account-rail';
import { workspaceSectionsFor } from './workspace-sections';

/**
 * The account rail's read (task 173): which workspace sections this reader's role opens — the band's read, for the
 * two screens where the rail is the workspace tier (§4.2's amendment of 24 Sep 2026).
 *
 * **Its own Server Component because the layout is a shell** and the rail is a Client Component, which cannot read.
 * **No request of its own**: `readActiveMembership` is built on the `cache()`d read the global tier makes in the same
 * render, so `GET /memberships` still goes out once.
 *
 * **In `shared/` because no feature owns it**: the `(account)` layout draws it beside S-27 and S-28, which are two
 * features' screens.
 */
export async function AccountRailSection() {
  const membership = await readActiveMembership();

  return <AccountRail sections={workspaceSectionsFor({ administers: mayAdminister(membership), organizationType: organizationTypeOf(membership), throughMonitor: readsThroughMonitor(membership) })} />;
}
