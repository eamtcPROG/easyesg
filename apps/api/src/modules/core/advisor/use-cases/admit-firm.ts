import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { ORGANIZATION_TYPE } from '@api/modules/core/organization/models/organization.model';
import { InsufficientRoleError } from '@api/modules/identity/membership/errors/membership.errors';

/**
 * The firm's side of every firm route (task 116): the bound organization must be an advisor, or the caller is the wrong
 * actor — 403 `insufficient-role` (182/147). A collaborator of the use cases, as `actOnRelationship` is.
 */
export const admitFirm = async (organizations: OrganizationStore): Promise<{ readonly id: string }> => {
  const firm = await organizations.findBoundOrganization();
  if (firm === null || firm.type !== ORGANIZATION_TYPE.ADVISOR) throw new InsufficientRoleError();
  return firm;
};
