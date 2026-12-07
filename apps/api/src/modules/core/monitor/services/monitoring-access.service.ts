import { Injectable } from '@nestjs/common';
import { boundOrganizationId } from '@api/modules/core/advisor/services/bound-organization';
import type { MonitoringAccess, MonitoringAccessEntry, ReportOpeningPage } from '../models/monitoring-access.model';
import { DeclineMonitoringRequest, type DeclineMonitoringRequestCommand } from '../use-cases/decline-monitoring-request.use-case';
import { GrantMonitoringAccess, type GrantMonitoringAccessCommand } from '../use-cases/grant-monitoring-access.use-case';
import { ListMonitoringAccess } from '../use-cases/list-monitoring-access.use-case';
import { ListReportOpenings } from '../use-cases/list-report-openings.use-case';
import { RevokeMonitoringAccess, type RevokeMonitoringAccessCommand } from '../use-cases/revoke-monitoring-access.use-case';

/**
 * The client's side of a monitoring relationship (FR-218 … FR-220; task 246.1): the region's read, the grant, the
 * decline, the revocation and the record of openings. The bound organization — the client — is resolved here.
 */
@Injectable()
export class MonitoringAccessService {
  constructor(
    private readonly listAccess: ListMonitoringAccess,
    private readonly grantAccess: GrantMonitoringAccess,
    private readonly declineRequest: DeclineMonitoringRequest,
    private readonly revokeAccess: RevokeMonitoringAccess,
    private readonly listOpenings: ListReportOpenings,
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
}
