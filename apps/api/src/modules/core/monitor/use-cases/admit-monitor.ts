import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { ORGANIZATION_TYPE, type Organization } from '@api/modules/core/organization/models/organization.model';
import { InsufficientRoleError } from '@api/modules/identity/membership/errors/membership.errors';

/**
 * The monitor's side of every monitoring route (task 245): the bound organization must be a monitoring organization, or
 * the caller is the wrong actor — 403 `insufficient-role` (§12.5.6's task-245 row (7)), as `admitFirm` answers for a
 * firm. Which role within it may act is the route's `@RequiresRole`.
 */
export const admitMonitor = async (organizations: OrganizationStore): Promise<Organization> => {
  const monitor = await organizations.findBoundOrganization();
  if (monitor === null || monitor.type !== ORGANIZATION_TYPE.MONITOR) throw new InsufficientRoleError();
  return monitor;
};
