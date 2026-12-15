import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { MemberNotFoundError } from '@api/modules/identity/membership/errors/membership.errors';
import type { AdvisorStaffScopeStore } from '../interfaces/advisor-staff-scope-store.interface';
import { admitFirm } from './admit-firm';

export interface ReadStaffScopeCommand {
  readonly accountId: string;
}

/** A staff member's client scope (FR-191; task 116.6) — none until set (182/144). */
export class ReadStaffScope {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly scopes: AdvisorStaffScopeStore,
  ) {}

  async execute(command: ReadStaffScopeCommand): Promise<readonly string[]> {
    await admitFirm(this.organizations);
    if ((await this.scopes.memberRole({ accountId: command.accountId })) === null) throw new MemberNotFoundError();
    return this.scopes.clientsOf({ accountId: command.accountId });
  }
}
