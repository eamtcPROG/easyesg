import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { MemberNotFoundError } from '@api/modules/identity/membership/errors/membership.errors';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { OfficerLimitInvalidError, OfficerLimitOnAdministratorError } from '../errors/monitor.errors';
import type { MonitorRelationshipStore } from '../interfaces/monitor-relationship-store.interface';
import type { OfficerLimitStore } from '../interfaces/officer-limit-store.interface';
import { admitMonitor } from './admit-monitor';

export interface SetOfficerLimitCommand {
  readonly accountId: string;
  /** Exactly these clients, none for an empty list; null lifts the limit, and the officer follows every client. */
  readonly clientOrganizationIds: readonly string[] | null;
}

/**
 * UC-217 step 2 — the Administrator limits an officer to assigned clients, or lifts the limit (FR-214; task 245.2;
 * §12.5.6's task-245 row (8)). The Administrator is bound by no limit, so one on them is refused rather than stored
 * unread; a client is assignable while its relationship is open and names an organization.
 */
export class SetOfficerLimit {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly limits: OfficerLimitStore,
    private readonly relationships: MonitorRelationshipStore,
  ) {}

  async execute(command: SetOfficerLimitCommand): Promise<readonly string[] | null> {
    await admitMonitor(this.organizations);
    const role = await this.limits.memberRole({ accountId: command.accountId });
    if (role === null) throw new MemberNotFoundError();
    if (role === MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR) throw new OfficerLimitOnAdministratorError();

    const clientOrganizationIds =
      command.clientOrganizationIds === null ? null : [...new Set(command.clientOrganizationIds)];
    if (clientOrganizationIds !== null) {
      const assignable = new Set(await this.relationships.assignable());
      if (!clientOrganizationIds.every((id) => assignable.has(id))) throw new OfficerLimitInvalidError();
    }

    await this.limits.replace({ accountId: command.accountId, clientOrganizationIds });
    return clientOrganizationIds;
  }
}
