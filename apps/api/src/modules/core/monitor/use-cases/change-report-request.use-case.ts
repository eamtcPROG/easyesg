import type { Clock } from '@api/contracts/clock.port';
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
 * date alone never does (OQ-12; `architecture.md` §12.5.6's task-247 row (2)). Nobody is told until task 251.1.
 */
export class ChangeReportRequest {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly limits: OfficerLimitStore,
    private readonly store: ReportRequestStore,
    private readonly now: Clock,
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
    return this.store.change({ id: request.id, terms: command.terms, keepNaming });
  }
}
