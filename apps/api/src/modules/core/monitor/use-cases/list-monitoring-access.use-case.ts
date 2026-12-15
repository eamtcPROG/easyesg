import type { Clock } from '@api/contracts/clock.port';
import type { FirmWork } from '@api/contracts/firm-work.port';
import { stateAsRead } from '@api/modules/core/advisor/domain/state-as-read';
import { RELATIONSHIP_STATE, type RelationshipState } from '@api/modules/core/advisor/models/advisor-relationship.model';
import { answersRequest } from '../domain/report-answer';
import { isOpenRequest } from '../domain/request-listing';
import type { ClientReportRequestStore } from '../interfaces/client-report-request-store.interface';
import type { MonitorReads } from '../interfaces/monitor-reads.interface';
import type { MonitoringAccessStore } from '../interfaces/monitoring-access-store.interface';
import type { MonitoringAccessEntry } from '../models/monitoring-access.model';
import type { ClientReport, ClientReportRequest } from '../models/report-request.model';

/** The region's order (S-16): pending first, then active, then declined. Within each, the store's newest first. */
const REGION_ORDER: readonly RelationshipState[] = [
  RELATIONSHIP_STATE.PENDING,
  RELATIONSHIP_STATE.ACTIVE,
  RELATIONSHIP_STATE.DECLINED,
];

/**
 * UC-224 — the client's Organization Administrator reads, beside its members and advisors, every monitoring
 * organization that asked to follow it and every one that may (FR-220; task 246.1; §12.5.6's task-246 row (3)).
 *
 * **Task 119's rule, carried over**: `pending`, `active` and `declined` are listed; an `active` row past its last day
 * reads `expired` and is not listed, so a revoked monitor no longer appears among those holding access (AC-3). The
 * monitor's side — its name, who asked, and for an active grant the officers able to open — is read inside the monitor's
 * own scoped query, one monitor at a time, opened only for a relationship this read found listed.
 *
 * **Since task 247.2 each active entry carries its open report requests** (FR-222; `architecture.md` §12.5.6's task-247
 * row (4)), each with the client's reports that answer it — the naming dialogue's list, judged by `answersRequest` — and
 * the report named, if any.
 */
export class ListMonitoringAccess {
  constructor(
    private readonly store: MonitoringAccessStore,
    private readonly monitorWork: FirmWork,
    private readonly monitorReads: MonitorReads,
    private readonly requests: ClientReportRequestStore,
    private readonly now: Clock,
  ) {}

  async execute(command: { readonly organizationId: string }): Promise<readonly MonitoringAccessEntry[]> {
    const now = this.now();
    const listed = (await this.store.listClient())
      .map((access) => ({ access, state: stateAsRead({ relationship: access, now }) }))
      .filter((row) => REGION_ORDER.includes(row.state))
      .sort((a, b) => REGION_ORDER.indexOf(a.state) - REGION_ORDER.indexOf(b.state));

    const asked = await this.openRequests(now);

    const entries: MonitoringAccessEntry[] = [];
    // One monitor at a time: each read is a transaction of its own, and the region holds the few that asked.
    for (const { access, state } of listed) {
      const monitor = await this.monitorWork.inFirm({ organizationId: access.monitorOrganizationId }, () =>
        this.monitorReads.monitorSide({
          clientOrganizationId: command.organizationId,
          requestedBy: access.requestedBy,
          withOpeners: state === RELATIONSHIP_STATE.ACTIVE,
        }),
      );
      const requests = state === RELATIONSHIP_STATE.ACTIVE ? asked.filter((row) => row.request.relationshipId === access.id) : [];
      entries.push({ access, monitor, requests });
    }
    return entries;
  }

  /** The open requests asked of the organization, each with the reports that answer it. Read once for the region. */
  private async openRequests(now: Date): Promise<readonly ClientReportRequest[]> {
    const requests = (await this.requests.listClient()).filter((request) => isOpenRequest({ request, now }));
    if (requests.length === 0) return [];
    const reports = await this.requests.reports();
    const named = (reportId: string | undefined): ClientReport | null =>
      reports.find((report) => report.reportId === reportId) ?? null;
    return requests.map((request) => ({
      request,
      answering: reports.filter((report) => answersRequest({ request, report })),
      namedReport: named(request.named?.reportId),
    }));
  }
}
