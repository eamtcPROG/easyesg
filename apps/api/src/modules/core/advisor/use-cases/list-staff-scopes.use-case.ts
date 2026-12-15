import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import type { AdvisorStaffScopeStore, StaffScope } from '../interfaces/advisor-staff-scope-store.interface';
import { admitFirm } from './admit-firm';

/**
 * Every staff member's client scope in one read (FR-191; task 116.6) — what S-16's *Clients* cell says on each row, so
 * the screen asks once rather than once per person. A member it does not name is scoped to none (182/144).
 */
export class ListStaffScopes {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly scopes: AdvisorStaffScopeStore,
  ) {}

  async execute(): Promise<readonly StaffScope[]> {
    await admitFirm(this.organizations);
    return this.scopes.allScopes();
  }
}
