import 'server-only';
import { isMembershipRole } from '@easyesg/contracts';
import type { KnownReader } from '@/features/public/help/contact/tools/known-reader';
import { readActiveMembership } from '@/server/data/memberships';
import type { SessionPayload } from './session-codec';

/**
 * Who S-34's signed-in reader is, as the request will name them (tasks 77, 236; `architecture.md` §12.5.6's task-77 row
 * (3), (10)) — the account's id, name and address from the session, and the active organization's name and role from the
 * membership the chrome reads. **Read here, beside the session, and handed to the screen by its route**, so nothing
 * under `features/public` reads a session (§5.1b as amended). What the api records is its own reading of the same
 * session; this is only what the reader is shown.
 *
 * **The route asks for it and does not wait** (task 275.1; the task-275 row (1)). Whether anybody is signed in is the
 * route's to say from the session it holds, with no request, and that is all S-32 and S-34 need before their own reads
 * start; the sections take this promise and await it beside them. Their prop is a promise, so a route that awaits it
 * first does not compile.
 */
export function knownReaderOf(session: SessionPayload): Promise<KnownReader> {
  const reader = readerOf(session);
  // The section awaits this one render pass later. A membership read that refused before then — an ended session, whose
  // refusal is a redirect — would otherwise be reported as a rejection nobody handles; whoever awaits it still meets it.
  reader.catch(() => undefined);
  return reader;
}

async function readerOf(session: SessionPayload): Promise<KnownReader> {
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
