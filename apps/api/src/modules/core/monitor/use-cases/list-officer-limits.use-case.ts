import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import type { OfficerLimitStore } from '../interfaces/officer-limit-store.interface';
import type { OfficerLimit } from '../models/monitor-relationship.model';
import { admitMonitor } from './admit-monitor';

/** UC-217 step 2's read — every limited officer of the monitor; an officer not listed follows every client (FR-214). */
export class ListOfficerLimits {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly limits: OfficerLimitStore,
  ) {}

  async execute(): Promise<readonly OfficerLimit[]> {
    await admitMonitor(this.organizations);
    return this.limits.all();
  }
}
