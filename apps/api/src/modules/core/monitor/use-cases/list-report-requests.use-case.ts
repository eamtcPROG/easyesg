import type { Clock } from '@api/contracts/clock.port';
import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { isOpenRequest } from '../domain/request-listing';
import type { OfficerLimitStore } from '../interfaces/officer-limit-store.interface';
import type { ReportRequestStore } from '../interfaces/report-request-store.interface';
import type { ReportRequest } from '../models/report-request.model';
import { officerReach, reaches, type MonitorActor } from './officer-reach';

/**
 * S-46's list (task 247.1; FR-221; UC-225, UC-226): the monitor's open requests — not withdrawn, under an active
 * relationship (`architecture.md` §12.5.6's task-247 row (c)) — soonest due first. **The Administrator reads them all
 * and an officer those of their assigned clients** (row (d)), enforced here rather than by the screen.
 */
export class ListReportRequests {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly limits: OfficerLimitStore,
    private readonly store: ReportRequestStore,
    private readonly now: Clock,
  ) {}

  async execute(command: MonitorActor): Promise<readonly ReportRequest[]> {
    const reach = await officerReach({ organizations: this.organizations, limits: this.limits, actor: command });
    const now = this.now();
    return (await this.store.list()).filter(
      (request) => isOpenRequest({ request, now }) && reaches(reach, request.clientOrganizationId),
    );
  }
}
