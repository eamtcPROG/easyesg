import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { MEMBERSHIP_ROLE, type MembershipRole } from '@api/modules/identity/membership/models/membership.model';
import type { OfficerLimitStore } from '../interfaces/officer-limit-store.interface';
import { admitMonitor } from './admit-monitor';

/** Who acts on the monitor's side: the request's account and its role in the monitor, which the service resolves. */
export interface MonitorActor {
  readonly accountId: string;
  readonly role: MembershipRole;
}

/**
 * Which clients a member of the monitor works (`architecture.md` §12.5.6's task-245 row (7); task-247 row (d)): the
 * Administrator every one — `null` — and an officer those their limit names, or every one where they have none. The
 * bound organization must be a monitor first (`admitMonitor`). Read by every act on a report request, so an officer
 * asking, changing or withdrawing for a client not assigned to them meets the same *not found* as an unknown one.
 */
export const officerReach = async (input: {
  readonly organizations: OrganizationStore;
  readonly limits: OfficerLimitStore;
  readonly actor: MonitorActor;
}): Promise<ReadonlySet<string> | null> => {
  await admitMonitor(input.organizations);
  if (input.actor.role === MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR) return null;
  const limit = await input.limits.limitOf({ accountId: input.actor.accountId });
  return limit === null ? null : new Set(limit);
};

/** Whether a reach admits a client. */
export const reaches = (reach: ReadonlySet<string> | null, clientOrganizationId: string): boolean =>
  reach === null || reach.has(clientOrganizationId);
