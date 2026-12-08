import type { Clock } from '@api/contracts/clock.port';
import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import { changeOfRequest } from '../domain/request-change';
import type { MonitoringAnnouncements } from '../interfaces/monitoring-announcements.interface';
import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import type { OfficerLimitStore } from '../interfaces/officer-limit-store.interface';
import type { ReportRequestStore } from '../interfaces/report-request-store.interface';
import type { ReportRequest } from '../models/report-request.model';
import { openRequestOrRefuse } from './open-request-or-refuse';
import { officerReach, reaches, type MonitorActor } from './officer-reach';

export interface WithdrawReportRequestCommand extends MonitorActor {
  readonly requestId: string;
}

/**
 * UC-226 — the monitor withdraws a request (FR-221 behaviour 4, 5; task 247.1). The row stays with its moment, and **its
 * naming is cleared in the same statement**, so no later reader of a named report has to remember to ask whether its
 * request still stands; the per-field trail keeps what was named until when. The figures shared against it are task
 * 249's to remove, there being none before it (`architecture.md` §12.5.6's task-247 row (f)). The client's Administrators
 * are told, and the worker withdraws the request's open deadline notices (task 251.1; FR-228 behaviour 2, 3).
 */
export class WithdrawReportRequest {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly limits: OfficerLimitStore,
    private readonly store: ReportRequestStore,
    private readonly now: Clock,
    private readonly announcements: MonitoringAnnouncements,
  ) {}

  async execute(command: WithdrawReportRequestCommand): Promise<ReportRequest> {
    const reach = await officerReach({ organizations: this.organizations, limits: this.limits, actor: command });
    const request = openRequestOrRefuse({
      request: await this.store.lockMonitors({ id: command.requestId }),
      now: this.now(),
      admits: (found) => reaches(reach, found.clientOrganizationId),
    });
    const settled = await this.store.withdraw({ id: request.id });
    await this.announcements.announce(changeOfRequest({ notice: MONITORING_NOTICE.REPORT_WITHDRAWN, request: settled }));
    return settled;
  }
}
