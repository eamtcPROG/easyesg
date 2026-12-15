import type { Clock } from '@api/contracts/clock.port';
import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import { changeOfRequest } from '../domain/request-change';
import type { MonitoringAnnouncements } from '../interfaces/monitoring-announcements.interface';
import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { keepsNaming } from '../domain/report-answer';
import type { OfficerLimitStore } from '../interfaces/officer-limit-store.interface';
import type { ReportRequestStore, RequestTerms } from '../interfaces/report-request-store.interface';
import type { ReportRequest } from '../models/report-request.model';
import { admitTerms } from './admit-terms';
import { openRequestOrRefuse } from './open-request-or-refuse';
import { officerReach, reaches, type MonitorActor } from './officer-reach';

export interface ChangeReportRequestCommand extends MonitorActor {
  readonly requestId: string;
  readonly terms: RequestTerms;
}

/**
 * UC-226 — the monitor changes a request's year, scope or due date (FR-221 behaviour 4; task 247.1). **A change the
 * named report no longer answers un-names it**, in the change's own statement, ending its sharing; a change of the due
 * date alone never does (OQ-12; `architecture.md` §12.5.6's task-247 row (2)). The client's Administrators are told of the
 * terms the change left, on the same transaction (task 251.1; FR-228 behaviour 2).
 */
export class ChangeReportRequest {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly limits: OfficerLimitStore,
    private readonly store: ReportRequestStore,
    private readonly now: Clock,
    private readonly announcements: MonitoringAnnouncements,
  ) {}

  async execute(command: ChangeReportRequestCommand): Promise<ReportRequest> {
    const reach = await officerReach({ organizations: this.organizations, limits: this.limits, actor: command });
    const now = this.now();
    const request = openRequestOrRefuse({
      request: await this.store.lockMonitors({ id: command.requestId }),
      now,
      admits: (found) => reaches(reach, found.clientOrganizationId),
    });
    admitTerms({ terms: command.terms, now });
    const keepNaming =
      request.named === null ||
      keepsNaming({ before: request, after: command.terms, namedScope: request.named.scope });
    const settled = await this.store.change({ id: request.id, terms: command.terms, keepNaming });
    await this.announcements.announce(changeOfRequest({ notice: MONITORING_NOTICE.REPORT_CHANGED, request: settled }));
    return settled;
  }
}
