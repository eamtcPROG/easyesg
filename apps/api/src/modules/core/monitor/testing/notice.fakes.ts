import type { NotificationCadences } from '@api/contracts/notification-cadence.port';
import type { CancelNotificationCommand, NotificationPort, RaiseNotificationCommand } from '@api/contracts/notification.port';
import type { TenantWork } from '@api/contracts/tenant-work.port';
import type {
  MonitoringNoticeClient,
  MonitoringNoticeMonitor,
  MonitoringNoticeParties,
  RequestDeadline,
} from '../interfaces/monitoring-notice-parties.interface';
import { CLIENT_ID, MONITOR_ID } from './monitor.fakes';

/**
 * Doubles for FR-228's worker specs (task 251.1): a `TENANT_WORK` that remembers what is bound, parties that refuse a read
 * bound to the wrong side, and a notification port recording what it raised and withdrew under which binding.
 */

/** The organization each step runs bound to — the only one a party read, a raise or a cancellation may see (D-15). */
export class BoundWork implements TenantWork {
  bound: string | null = null;

  async inOrganization<T>(scope: { readonly organizationId: string }, work: () => Promise<T>): Promise<T> {
    this.bound = scope.organizationId;
    try {
      return await work();
    } finally {
      this.bound = null;
    }
  }
}

export class BoundParties implements MonitoringNoticeParties {
  readonly reportsAskedAbout: (string | null)[] = [];

  constructor(
    private readonly work: BoundWork,
    private readonly sides: {
      client: MonitoringNoticeClient | null;
      monitor: MonitoringNoticeMonitor | null;
      deadline?: RequestDeadline | null;
    },
  ) {}

  client(input: { readonly reportId: string | null }): Promise<MonitoringNoticeClient | null> {
    if (this.work.bound !== CLIENT_ID) throw new Error(`the client read bound to ${String(this.work.bound)}`);
    this.reportsAskedAbout.push(input.reportId);
    return Promise.resolve(this.sides.client);
  }

  monitor(input: { readonly clientOrganizationId: string }): Promise<MonitoringNoticeMonitor | null> {
    if (this.work.bound !== MONITOR_ID) throw new Error(`the monitor read bound to ${String(this.work.bound)}`);
    expect(input.clientOrganizationId).toBe(CLIENT_ID);
    return Promise.resolve(this.sides.monitor);
  }

  requestsOf(): Promise<readonly string[]> {
    if (this.work.bound !== CLIENT_ID) throw new Error('the requests read outside the client');
    return Promise.resolve(['req-1', 'req-2']);
  }

  deadlineOf(): Promise<RequestDeadline | null> {
    if (this.work.bound !== CLIENT_ID) throw new Error('the request’s deadline read outside the client');
    return Promise.resolve(this.sides.deadline ?? null);
  }
}

export class RecordingNotifications implements NotificationPort {
  readonly raised: (RaiseNotificationCommand & { boundTo: string | null })[] = [];
  readonly cancelled: (CancelNotificationCommand & { boundTo: string | null })[] = [];

  constructor(private readonly work: BoundWork) {}

  raise(command: RaiseNotificationCommand): Promise<{ notificationId: string }> {
    this.raised.push({ ...command, boundTo: this.work.bound });
    return Promise.resolve({ notificationId: `n-${this.raised.length}` });
  }

  cancel(command: CancelNotificationCommand): Promise<void> {
    this.cancelled.push({ ...command, boundTo: this.work.bound });
    return Promise.resolve();
  }
}

export const cadences = (leadTimes: readonly number[] | null): NotificationCadences => ({
  repeatIntervalDays: () => null,
  leadTimesDays: () => leadTimes,
});
