import type { Clock } from '@api/contracts/clock.port';
import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import type { OfficerLimitStore } from '../interfaces/officer-limit-store.interface';
import { MONITOR_REMINDER_NOTE_MAX } from '../constants/monitor.constants';
import { progressOf } from '../domain/progress-board';
import { REMINDER_REFUSAL, reminderRefusal } from '../domain/reminder';
import { changeOfRequest } from '../domain/request-change';
import { MonitorReminderInvalidError, MonitorReminderThrottledError, ReportRequestNotOverdueError } from '../errors/monitor.errors';
import type { MonitoringAnnouncements } from '../interfaces/monitoring-announcements.interface';
import type { PortfolioReads } from '../interfaces/portfolio-reads.interface';
import type { ReportRequestStore } from '../interfaces/report-request-store.interface';
import type { RequestReminderStore } from '../interfaces/request-reminder-store.interface';
import type { ReportRequest } from '../models/report-request.model';
import { openRequestOrRefuse } from './open-request-or-refuse';
import { officerReach, reaches, type MonitorActor } from './officer-reach';

export interface RemindLateClientsCommand extends MonitorActor {
  /** The requests S-47 selected — one or many, each its own client's. */
  readonly requestIds: readonly string[];
  /** A note to every client reminded, up to 500 characters once trimmed; null or empty for none. */
  readonly note: string | null;
}

/**
 * UC-233 — the monitor reminds late clients (task 251.2; FR-228 behaviour 1, 5; `architecture.md` §12.5.6's task-251
 * row (4)): **the Administrator any client, an officer the clients assigned to them** (OQ-17; the task-245 row (7)) — a
 * request outside an officer's reach is *not found*, as for every act on a request. **Each request must be overdue on S-47 and not reminded in the last 24 hours**
 * (`reminderRefusal`), and **the reminder is sent to all or none**, as an ask is (task-247 row (b)): one request that
 * fails — not found, not overdue, reminded too recently — refuses the whole selection, nothing recorded and nobody told.
 *
 * Each request's row is locked before its last reminder is read, so two Administrators reminding at once are judged one
 * after the other and the second is refused. Each reminder is recorded and announced on the same transaction; the worker
 * tells the client's Organization Administrators and the named report's editors (`NotifyMonitoringChange`).
 */
export class RemindLateClients {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly limits: OfficerLimitStore,
    private readonly requests: ReportRequestStore,
    private readonly portfolio: PortfolioReads,
    private readonly reminders: RequestReminderStore,
    private readonly announcements: MonitoringAnnouncements,
    private readonly now: Clock,
  ) {}

  async execute(command: RemindLateClientsCommand): Promise<void> {
    const reach = await officerReach({ organizations: this.organizations, limits: this.limits, actor: command });
    const note = command.note?.trim() ?? '';
    if (note.length > MONITOR_REMINDER_NOTE_MAX) throw new MonitorReminderInvalidError();
    const now = this.now();

    const due: ReportRequest[] = [];
    for (const requestId of [...new Set(command.requestIds)].sort()) {
      due.push(
        openRequestOrRefuse({
          request: await this.requests.lockMonitors({ id: requestId }),
          now,
          admits: (found) => reaches(reach, found.clientOrganizationId),
        }),
      );
    }
    const progress = await this.portfolio.progress();
    for (const request of due) {
      const { state } = progressOf({ request, shared: progress.get(request.id) ?? null, now });
      const refusal = reminderRefusal({ state, remindedAt: await this.reminders.lastSentAt({ requestId: request.id }), now });
      if (refusal === REMINDER_REFUSAL.NOT_OVERDUE) throw new ReportRequestNotOverdueError();
      if (refusal === REMINDER_REFUSAL.RECENT) throw new MonitorReminderThrottledError();
    }

    for (const request of due) {
      await this.reminders.record({ requestId: request.id, sentBy: command.accountId });
      await this.announcements.announce(
        changeOfRequest({ notice: MONITORING_NOTICE.REMINDER, request, note: note === '' ? null : note }),
      );
    }
  }
}
