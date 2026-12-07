import { Injectable } from '@nestjs/common';
import { boundOrganizationId } from '@api/modules/core/advisor/services/bound-organization';
import type { MonitoringAccess, MonitoringAccessEntry, ReportOpeningPage } from '../models/monitoring-access.model';
import type { ReportRequest } from '../models/report-request.model';
import { DeclineMonitoringRequest, type DeclineMonitoringRequestCommand } from '../use-cases/decline-monitoring-request.use-case';
import { GrantMonitoringAccess, type GrantMonitoringAccessCommand } from '../use-cases/grant-monitoring-access.use-case';
import { ListMonitoringAccess } from '../use-cases/list-monitoring-access.use-case';
import { ListReportOpenings } from '../use-cases/list-report-openings.use-case';
import { NameReport, type NameReportCommand } from '../use-cases/name-report.use-case';
import { ReadReportWatchers } from '../use-cases/read-report-watchers.use-case';
import { RevokeMonitoringAccess, type RevokeMonitoringAccessCommand } from '../use-cases/revoke-monitoring-access.use-case';
import { UnnameReport } from '../use-cases/unname-report.use-case';

/**
 * The client's side of a monitoring relationship (FR-218 … FR-220; task 246.1): the region's read, the grant, the
 * decline, the revocation and the record of openings; since task 247.1 the naming of the report that answers a request,
 * and who can see a report as it is filled in (FR-222). The bound organization — the client — is resolved here.
 */
@Injectable()
export class MonitoringAccessService {
  constructor(
    private readonly listAccess: ListMonitoringAccess,
    private readonly grantAccess: GrantMonitoringAccess,
    private readonly declineRequest: DeclineMonitoringRequest,
    private readonly revokeAccess: RevokeMonitoringAccess,
    private readonly listOpenings: ListReportOpenings,
    private readonly nameReport: NameReport,
    private readonly unnameReport: UnnameReport,
    private readonly readWatchers: ReadReportWatchers,
  ) {}

  list(): Promise<readonly MonitoringAccessEntry[]> {
    return this.listAccess.execute({ organizationId: boundOrganizationId() });
  }

  grant(input: Omit<GrantMonitoringAccessCommand, 'organizationId'>): Promise<MonitoringAccess> {
    return this.grantAccess.execute({ ...input, organizationId: boundOrganizationId() });
  }

  decline(input: Omit<DeclineMonitoringRequestCommand, 'organizationId'>): Promise<MonitoringAccess> {
    return this.declineRequest.execute({ ...input, organizationId: boundOrganizationId() });
  }

  revoke(input: Omit<RevokeMonitoringAccessCommand, 'organizationId'>): Promise<MonitoringAccess> {
    return this.revokeAccess.execute({ ...input, organizationId: boundOrganizationId() });
  }

  openings(input: { readonly skip: number; readonly take: number }): Promise<ReportOpeningPage> {
    return this.listOpenings.execute(input);
  }

  name(input: NameReportCommand): Promise<ReportRequest> {
    return this.nameReport.execute(input);
  }

  unname(input: { readonly requestId: string }): Promise<ReportRequest> {
    return this.unnameReport.execute(input);
  }

  watchers(input: { readonly reportId: string }): Promise<readonly string[]> {
    return this.readWatchers.execute({ ...input, organizationId: boundOrganizationId() });
  }
}
