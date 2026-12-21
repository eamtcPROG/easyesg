import type { NotificationCadences } from '@api/contracts/notification-cadence.port';
import { NOTIFICATION_CATEGORY, type NotificationPort, type RaiseNotificationCommand } from '@api/contracts/notification.port';
import { REPORT_DEADLINE_SOURCE, REPORT_DEADLINE_STARTED, monitorRequestDeadlineSubject } from '@api/contracts/report-notices';
import type { TenantWork } from '@api/contracts/tenant-work.port';
import { hasExpired } from '@api/modules/core/advisor/domain/relationship-expiry';
import { daysRemaining } from '@api/modules/core/validation/domain/notice-days';
import type { MonitoringNoticeParties } from '../interfaces/monitoring-notice-parties.interface';
import type { OpenRequestDeadline, RequestDeadlineDirectory } from '../interfaces/request-deadline-directory.interface';

/** What one morning's sweep did: the deadline notices it raised and the requests whose open ones it withdrew. */
export interface RequestDeadlineSweep {
  readonly raised: number;
  readonly withdrawn: number;
}

/**
 * UC-235 step 3 — **the existing deadline notices serve a monitor's due date** (task 251.1; FR-228 behaviour 3;
 * `architecture.md` §12.5.6's task-251 row (3)): each morning, every open request under an active relationship whose due
 * date in its own zone is one of `reporting.report_deadline`'s lead times — configuration (AD-4) — raises that category
 * in the client, worded through its `source` select as the monitor's and naming it.
 *
 * **To the editors of the named report's entity, or while none is named the client's Organization Administrators**;
 * **none once the named report is filed or reads ready to file**, and those open withdrawn, their condition having
 * cleared as the period's own notice's does (BR-NOT-4). Its key names the request and the lead time, so a retried sweep
 * folds into the notice it opened and a second lead time opens its own.
 *
 * **Decided from the directory, told bound to each side**: which requests owe a notice is a calendar question asked of
 * the unbound list; each due request is then read bound to its client — still open? named? settled? — and the monitor's
 * name bound to the monitor, as FR-228's other notices are (`NotifyMonitoringChange`). No validation runs: the named
 * report's readiness is the last run's, which the client's own sweep keeps.
 */
export class SweepRequestDeadlines {
  constructor(
    private readonly directory: RequestDeadlineDirectory,
    private readonly tenantWork: TenantWork,
    private readonly parties: MonitoringNoticeParties,
    private readonly notifications: NotificationPort,
    private readonly cadences: NotificationCadences,
  ) {}

  async execute(command: { readonly asOf: Date }): Promise<RequestDeadlineSweep> {
    const leadTimesDays = this.cadences.leadTimesDays({ categoryKey: NOTIFICATION_CATEGORY.REPORT_DEADLINE });
    if (leadTimesDays === null || leadTimesDays.length === 0) return { raised: 0, withdrawn: 0 };

    let raised = 0;
    let withdrawn = 0;
    for (const request of await this.directory.openRequests()) {
      if (hasExpired({ expiresOn: request.relationshipExpiresOn, now: command.asOf })) continue;
      const leadTime = daysRemaining({ asOf: command.asOf, dueDate: request.dueDate });
      if (!leadTimesDays.includes(leadTime)) continue;
      const outcome = await this.settle({ request, leadTime, leadTimesDays });
      if (outcome === SETTLED.RAISED) raised += 1;
      if (outcome === SETTLED.WITHDRAWN) withdrawn += 1;
    }
    return { raised, withdrawn };
  }

  private async settle(input: {
    readonly request: OpenRequestDeadline;
    readonly leadTime: number;
    readonly leadTimesDays: readonly number[];
  }): Promise<Settled> {
    const { request } = input;
    const monitor = await this.tenantWork.inOrganization({ organizationId: request.monitorOrganizationId }, () =>
      this.parties.monitor({ clientOrganizationId: request.clientOrganizationId }),
    );
    if (monitor === null) return SETTLED.NONE;

    return this.tenantWork.inOrganization({ organizationId: request.clientOrganizationId }, async () => {
      const deadline = await this.parties.deadlineOf({ requestId: request.requestId });
      if (deadline === null) return SETTLED.NONE;
      if (deadline.named?.settled === true) {
        for (const leadTimeDays of input.leadTimesDays) {
          await this.notifications.cancel({
            categoryKey: NOTIFICATION_CATEGORY.REPORT_DEADLINE,
            organizationId: request.clientOrganizationId,
            subjectRef: monitorRequestDeadlineSubject({ requestId: request.requestId, leadTimeDays }),
          });
        }
        return SETTLED.WITHDRAWN;
      }
      const client = await this.parties.client({ reportId: deadline.named?.reportId ?? null });
      if (client === null) return SETTLED.NONE;
      const audience = deadline.named === null ? client.administrators : client.editors;
      if (audience.length === 0) return SETTLED.NONE;
      await this.notifications.raise(
        deadlineNotice({
          request,
          leadTime: input.leadTime,
          audience,
          fiscalYear: deadline.fiscalYear,
          named: deadline.named,
          clientName: client.name,
          monitorName: monitor.name,
        }),
      );
      return SETTLED.RAISED;
    });
  }
}

/** What one request came to — local to the sweep's count. */
const SETTLED = { RAISED: 'raised', WITHDRAWN: 'withdrawn', NONE: 'none' } as const;
type Settled = (typeof SETTLED)[keyof typeof SETTLED];

/**
 * The deadline category's notice for a monitor's due date — the period's own parameters, read from the request: the named
 * report's entity, or the client while none is named, and `started` saying whether a report is named at all. `outstanding`
 * is none, no run being made here; the wording's monitor variant reads none.
 */
const deadlineNotice = (input: {
  readonly request: OpenRequestDeadline;
  readonly leadTime: number;
  readonly audience: readonly string[];
  readonly fiscalYear: number;
  readonly named: { readonly reportId: string; readonly entityName: string } | null;
  readonly clientName: string;
  readonly monitorName: string;
}): RaiseNotificationCommand => ({
  categoryKey: NOTIFICATION_CATEGORY.REPORT_DEADLINE,
  organizationId: input.request.clientOrganizationId,
  recipientUserIds: [...input.audience],
  subjectRef: monitorRequestDeadlineSubject({ requestId: input.request.requestId, leadTimeDays: input.leadTime }),
  // S-16's *Monitoring* view leads to the request and its naming while none is named; the report itself once one is.
  deepLink: input.named === null ? '/organization/users/monitoring' : `/reports/${input.named.reportId}`,
  params: {
    entityName: input.named?.entityName || input.clientName,
    fiscalYear: String(input.fiscalYear),
    dueDate: { calendarDate: input.request.dueDate.date },
    daysRemaining: input.leadTime,
    started: input.named === null ? REPORT_DEADLINE_STARTED.NO : REPORT_DEADLINE_STARTED.YES,
    outstanding: 0,
    source: REPORT_DEADLINE_SOURCE.MONITOR,
    monitorName: input.monitorName,
  },
});
