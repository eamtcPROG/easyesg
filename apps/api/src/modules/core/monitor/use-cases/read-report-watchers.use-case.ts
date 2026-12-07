import type { Clock } from '@api/contracts/clock.port';
import type { FirmWork } from '@api/contracts/firm-work.port';
import { isOpenRequest } from '../domain/request-listing';
import type { ClientReportRequestStore } from '../interfaces/client-report-request-store.interface';
import type { MonitorReads } from '../interfaces/monitor-reads.interface';

/**
 * FR-222 behaviour 5 — **who can see this report as it is filled in** (task 247.1; `architecture.md` §12.5.6's
 * task-247 row (4)): the monitoring organizations whose open request names it, under access that is active today. S-07
 * says so to every member of the client for as long as the access lasts (UC-227 rule: no report is shared without its
 * author knowing). Each name is read inside the monitor's own scoped query, as S-16's region reads it, A to Z.
 */
export class ReadReportWatchers {
  constructor(
    private readonly store: ClientReportRequestStore,
    private readonly monitorWork: FirmWork,
    private readonly monitorReads: MonitorReads,
    private readonly now: Clock,
  ) {}

  async execute(command: { readonly reportId: string; readonly organizationId: string }): Promise<readonly string[]> {
    const now = this.now();
    const monitors = new Set(
      (await this.store.naming({ reportId: command.reportId }))
        .filter((request) => isOpenRequest({ request, now }))
        .map((request) => request.monitorOrganizationId),
    );
    const names: string[] = [];
    for (const monitorOrganizationId of monitors) {
      const side = await this.monitorWork.inFirm({ organizationId: monitorOrganizationId }, () =>
        this.monitorReads.monitorSide({
          clientOrganizationId: command.organizationId,
          requestedBy: null,
          withOpeners: false,
        }),
      );
      names.push(side.monitorName);
    }
    return names.sort((a, b) => a.localeCompare(b, 'ro'));
  }
}
