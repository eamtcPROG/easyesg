import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { MemberNotFoundError } from '@api/modules/identity/membership/errors/membership.errors';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { StaffScopeInvalidError, StaffScopeOnAdministratorError } from '../errors/advisor.errors';
import type { AdvisorRelationshipStore } from '../interfaces/advisor-relationship-store.interface';
import type { AdvisorStaffScopeStore } from '../interfaces/advisor-staff-scope-store.interface';
import { admitFirm } from './admit-firm';

export interface SetStaffScopeCommand {
  readonly accountId: string;
  readonly clientOrganizationIds: readonly string[];
}

/**
 * UC-197 — the Advisor Administrator sets which clients a staff member may enter (FR-191; task 116.6). The member must
 * be an active member of the firm who is not its Administrator, whom no scope binds (182/144); every client named must
 * have an open relationship with the firm, `pending` included (§12.5.6's task-116 row (7)). Enforcement at entry is
 * 117.1's.
 */
export class SetStaffScope {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly scopes: AdvisorStaffScopeStore,
    private readonly relationships: AdvisorRelationshipStore,
  ) {}

  async execute(command: SetStaffScopeCommand): Promise<readonly string[]> {
    await admitFirm(this.organizations);
    const role = await this.scopes.memberRole({ accountId: command.accountId });
    if (role === null) throw new MemberNotFoundError();
    if (role === MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR) throw new StaffScopeOnAdministratorError();

    const clientOrganizationIds = [...new Set(command.clientOrganizationIds)];
    const open = new Set((await this.relationships.listFirmOpen()).map((relationship) => relationship.clientOrganizationId));
    if (!clientOrganizationIds.every((id) => open.has(id))) throw new StaffScopeInvalidError();

    await this.scopes.replace({ accountId: command.accountId, clientOrganizationIds });
    return clientOrganizationIds;
  }
}
