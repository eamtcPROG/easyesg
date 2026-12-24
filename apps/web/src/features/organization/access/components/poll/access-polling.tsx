import { readActiveMembership } from '@/server/data/memberships';
import { AccessPoll } from './access-poll';

/**
 * The poll for whichever of S-16's views or pages is on screen (tasks 149, 289), keyed to the session's active
 * organization — the membership the global tier already read in this request — so an `access.changed` frame for another
 * organization moves nothing. No membership, no poll: there is nothing of anyone's to read again.
 *
 * **Each view draws its own** rather than the frame around them, because each knows whether its own read failed, which
 * is what the poll backs off by. The refresh reads the whole address again, the tabs' numbers with it.
 */
export async function AccessPolling({ readFailed }: { readonly readFailed: boolean }) {
  const membership = await readActiveMembership();
  return membership ? <AccessPoll organizationId={membership.organizationId} readFailed={readFailed} /> : null;
}
