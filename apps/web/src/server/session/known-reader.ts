import 'server-only';
import { isMembershipRole } from '@easyesg/contracts';
import type { KnownReader } from '@/features/public/help/contact/tools/known-reader';
import { readActiveMembership } from '@/server/data/memberships';
import { readSession } from './session';

/**
 * Who S-34's signed-in reader is, as the request will name them (tasks 77, 236; `architecture.md` §12.5.6's task-77 row
 * (3), (10)) — the account's id, name and address from the session, and the active organization's name and role from the
 * membership the chrome already read — or `null` for a visitor. **Read here, beside the session, and handed to the screen by its
 * route**, so nothing under `features/public` reads a session (§5.1b as amended). What the api records is its own
 * reading of the same session; this is only what the reader is shown.
 */
export async function readKnownReader(): Promise<KnownReader | null> {
  const session = await readSession();
  if (session === null) return null;
  const membership = await readActiveMembership();
  return {
    accountId: session.account.id,
    name: session.account.displayName,
    email: session.account.email,
    organizationName: membership?.organizationName ?? null,
    // A monitor's officer holds no role in the client to name (task 248.2) — what the api records for them too.
    role: isMembershipRole(membership?.role) ? membership.role : null,
  };
}
