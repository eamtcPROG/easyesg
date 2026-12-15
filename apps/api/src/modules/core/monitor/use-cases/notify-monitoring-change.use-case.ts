import { MONITORING_NOTICE, MONITORING_NOTICE_SIDE, type MonitoringNoticeSide } from '@api/contracts/monitoring-notice';
import type { NotificationCadences } from '@api/contracts/notification-cadence.port';
import { NOTIFICATION_CATEGORY, type NotificationPort } from '@api/contracts/notification.port';
import { monitorRequestDeadlineSubject } from '@api/contracts/report-notices';
import type { TenantWork } from '@api/contracts/tenant-work.port';
import {
  DEADLINE_WITHDRAWAL,
  DEADLINE_WITHDRAWAL_OF_NOTICE,
  SIDES_OF_MONITORING_NOTICE,
  linkOfMonitoringNotice,
  paramsOfMonitoringNotice,
} from '../domain/monitoring-notice';
import type { MonitoringChange } from '../interfaces/monitoring-announcements.interface';
import type {
  MonitoringNoticeClient,
  MonitoringNoticeMonitor,
  MonitoringNoticeParties,
} from '../interfaces/monitoring-notice-parties.interface';

export interface NotifyMonitoringChangeCommand {
  readonly change: MonitoringChange;
  /**
   * What makes this change its own notice (FR-167's key): its outbox row's key. A retry carries the same and folds into
   * the notice it opened; a second change of the same kind, another row, opens its own.
   */
  readonly occurrence: string;
}

/**
 * UC-235 and UC-233 step 3 — tells each side FR-228 names what changed (task 251.1; `architecture.md` §12.5.6's task-251
 * row (1) … (3)), on the worker. **Each side is read bound to itself and told bound to itself** (`TENANT_WORK`), the
 * advisor's shape (task-121 row (2)): neither side's people are readable from the other, and a notice opens in the centre
 * of the organization whose people it reaches.
 *
 * **The client is told through its Organization Administrators**, and a reminder also through the editors of the named
 * report's entity; **the monitor through its Administrators and each officer whose limit admits the client** (OQ-13).
 * **The person who acted is told nothing of their own act** — an Administrator ending a relationship tells the client's
 * administrators and the monitor's other people. **A side that is gone is told nothing, nor the other**: every notice names both.
 *
 * **It withdraws the request's deadline notices** where the change ends what they count down to (row (3)): a withdrawal or
 * a filing the request's own, an end of access every request of the relationship.
 */
export class NotifyMonitoringChange {
  constructor(
    private readonly tenantWork: TenantWork,
    private readonly parties: MonitoringNoticeParties,
    private readonly notifications: NotificationPort,
    private readonly cadences: NotificationCadences,
  ) {}

  async execute(command: NotifyMonitoringChangeCommand): Promise<void> {
    const { change } = command;
    const reminded = change.notice === MONITORING_NOTICE.REMINDER ? (change.request?.namedReportId ?? null) : null;
    const monitor = await this.tenantWork.inOrganization({ organizationId: change.monitorOrganizationId }, () =>
      this.parties.monitor({ clientOrganizationId: change.clientOrganizationId }),
    );
    const client = await this.tenantWork.inOrganization({ organizationId: change.clientOrganizationId }, () =>
      this.parties.client({ reportId: reminded }),
    );
    if (monitor === null || client === null) return;

    for (const side of SIDES_OF_MONITORING_NOTICE[change.notice]) {
      await this.tell({ change, occurrence: command.occurrence, side, monitor, client });
    }
    await this.withdrawDeadlines(change);
  }

  /** Tells one side, in its own organization, every person it reaches but the one who acted. */
  private async tell(input: {
    readonly change: MonitoringChange;
    readonly occurrence: string;
    readonly side: MonitoringNoticeSide;
    readonly monitor: MonitoringNoticeMonitor;
    readonly client: MonitoringNoticeClient;
  }): Promise<void> {
    const { change, side, monitor, client } = input;
    const reached =
      side === MONITORING_NOTICE_SIDE.CLIENT ? [...client.administrators, ...client.editors] : [...monitor.recipients];
    const recipients = [...new Set(reached)].filter((accountId) => accountId !== change.actorAccountId).sort();
    if (recipients.length === 0) return;
    const organizationId = side === MONITORING_NOTICE_SIDE.CLIENT ? change.clientOrganizationId : change.monitorOrganizationId;
    await this.tenantWork.inOrganization({ organizationId }, () =>
      this.notifications.raise({
        categoryKey: NOTIFICATION_CATEGORY.MONITORING_RELATIONSHIP,
        organizationId,
        recipientUserIds: recipients,
        // One subject on both sides: FR-167's key is the organization's, so each side's notice is its own.
        subjectRef: `monitoring/${change.relationshipId}/${change.notice}/${input.occurrence}`,
        deepLink: linkOfMonitoringNotice({ change, side }),
        params: paramsOfMonitoringNotice({ change, side, monitorName: monitor.name, clientName: client.name }),
      }),
    );
  }

  private async withdrawDeadlines(change: MonitoringChange): Promise<void> {
    const withdrawal = DEADLINE_WITHDRAWAL_OF_NOTICE[change.notice];
    if (withdrawal === DEADLINE_WITHDRAWAL.NONE) return;
    const leadTimesDays = this.cadences.leadTimesDays({ categoryKey: NOTIFICATION_CATEGORY.REPORT_DEADLINE }) ?? [];
    if (leadTimesDays.length === 0) return;
    const scope = { organizationId: change.clientOrganizationId };
    await this.tenantWork.inOrganization(scope, async () => {
      const requestIds =
        withdrawal === DEADLINE_WITHDRAWAL.REQUEST
          ? change.request === null
            ? []
            : [change.request.requestId]
          : await this.parties.requestsOf({ relationshipId: change.relationshipId });
      for (const requestId of requestIds) {
        for (const leadTimeDays of leadTimesDays) {
          await this.notifications.cancel({
            categoryKey: NOTIFICATION_CATEGORY.REPORT_DEADLINE,
            organizationId: change.clientOrganizationId,
            subjectRef: monitorRequestDeadlineSubject({ requestId, leadTimeDays }),
          });
        }
      }
    });
  }
}
