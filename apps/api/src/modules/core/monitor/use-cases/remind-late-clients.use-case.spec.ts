import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import { FakeOrganizationStore, anOrganization } from '@api/modules/core/organization/testing/organization.fakes';
import { InsufficientRoleError } from '@api/modules/identity/membership/errors/membership.errors';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import {
  MonitorReminderInvalidError,
  MonitorReminderThrottledError,
  ReportRequestNotFoundError,
  ReportRequestNotOverdueError,
} from '../errors/monitor.errors';
import type { RequestReminderStore } from '../interfaces/request-reminder-store.interface';
import { SHARED_REPORT_STATE, type SharedReport } from '../models/shared-copy.model';
import {
  FakeMonitoringAnnouncements,
  FakeOfficerLimitStore,
  FakeReportRequestStore,
  MONITOR_ID,
  aReportRequest,
} from '../testing/monitor.fakes';
import { FakePortfolioReads } from '../testing/portfolio.fakes';
import { RemindLateClients } from './remind-late-clients.use-case';

// 12:00 in Chișinău on 8 December 2026; the fake requests fall due on 30 April 2027 unless overridden.
const NOW = new Date('2026-12-08T10:00:00.000Z');
const PAST = { date: '2026-12-01', timezone: 'Europe/Chisinau' };
const ADMIN = 'admin';
/** The Administrator, as the service resolves them. */
const AS_ADMIN = { accountId: ADMIN, role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR };
const OFFICER = 'officer';

class FakeReminders implements RequestReminderStore {
  readonly recorded: { requestId: string; sentBy: string }[] = [];

  constructor(private readonly last: Map<string, Date> = new Map()) {}

  lastSentAt(input: { readonly requestId: string }): Promise<Date | null> {
    return Promise.resolve(this.last.get(input.requestId) ?? null);
  }

  record(input: { readonly requestId: string; readonly sentBy: string }): Promise<void> {
    this.recorded.push({ ...input });
    return Promise.resolve();
  }
}

const filed: SharedReport = {
  state: SHARED_REPORT_STATE.FILED,
  completionStatus: 'complete',
  completionPercent: 100,
  filedOn: PAST,
};

const build = (
  input: {
    last?: Map<string, Date>;
    shared?: Map<string, SharedReport>;
    type?: string;
    officerClients?: readonly string[];
  } = {},
) => {
  const store = new FakeReportRequestStore([
    aReportRequest({
      id: 'late-a',
      relationshipId: 'rel-a',
      clientOrganizationId: 'client-a',
      dueDate: PAST,
      named: { reportId: 'report-a', scope: 'basic', namedAt: NOW },
    }),
    aReportRequest({ id: 'late-b', relationshipId: 'rel-b', clientOrganizationId: 'client-b', dueDate: PAST }),
    aReportRequest({ id: 'ahead', relationshipId: 'rel-c', clientOrganizationId: 'client-c' }),
  ]);
  const reminders = new FakeReminders(input.last);
  const announcements = new FakeMonitoringAnnouncements();
  const remind = new RemindLateClients(
    new FakeOrganizationStore(anOrganization({ id: MONITOR_ID, type: input.type ?? 'monitor' })),
    new FakeOfficerLimitStore({}, new Map(input.officerClients === undefined ? [] : [[OFFICER, input.officerClients]])),
    store,
    new FakePortfolioReads(input.shared ?? new Map<string, SharedReport>()),
    reminders,
    announcements,
    () => NOW,
  );
  return { remind, reminders, announcements };
};

describe('RemindLateClients (UC-233; FR-228 behaviour 1, 5)', () => {
  it('records and announces a reminder to each late client selected, with the note (AC-1)', async () => {
    const { remind, reminders, announcements } = build();
    await remind.execute({ requestIds: ['late-b', 'late-a', 'late-a'], note: '  Termenul a trecut.  ', ...AS_ADMIN });
    expect(reminders.recorded).toEqual([
      { requestId: 'late-a', sentBy: ADMIN },
      { requestId: 'late-b', sentBy: ADMIN },
    ]);
    expect(announcements.changes.map((change) => [change.notice, change.clientOrganizationId, change.note])).toEqual([
      [MONITORING_NOTICE.REMINDER, 'client-a', 'Termenul a trecut.'],
      [MONITORING_NOTICE.REMINDER, 'client-b', 'Termenul a trecut.'],
    ]);
  });

  it('carries no note where none, or only space, is given', async () => {
    const { remind, announcements } = build();
    await remind.execute({ requestIds: ['late-a'], note: '   ', ...AS_ADMIN });
    expect(announcements.changes[0].note).toBeNull();
  });

  it('refuses the whole selection where one request is not overdue — due ahead, or filed — reminding nobody (409)', async () => {
    const ahead = build();
    await expect(ahead.remind.execute({ requestIds: ['late-a', 'ahead'], note: null, ...AS_ADMIN })).rejects.toBeInstanceOf(
      ReportRequestNotOverdueError,
    );
    expect(ahead.reminders.recorded).toEqual([]);
    expect(ahead.announcements.changes).toEqual([]);

    const named = build({ shared: new Map([['late-a', filed]]) });
    await expect(named.remind.execute({ requestIds: ['late-a'], note: null, ...AS_ADMIN })).rejects.toBeInstanceOf(
      ReportRequestNotOverdueError,
    );
  });

  it('refuses a request reminded under a day ago (429), and admits it a day later', async () => {
    const recent = build({ last: new Map([['late-b', new Date(NOW.getTime() - 3_600_000)]]) });
    await expect(recent.remind.execute({ requestIds: ['late-a', 'late-b'], note: null, ...AS_ADMIN })).rejects.toBeInstanceOf(
      MonitorReminderThrottledError,
    );
    expect(recent.reminders.recorded).toEqual([]);

    const dayOld = build({ last: new Map([['late-b', new Date(NOW.getTime() - 86_400_000)]]) });
    await dayOld.remind.execute({ requestIds: ['late-b'], note: null, ...AS_ADMIN });
    expect(dayOld.reminders.recorded).toHaveLength(1);
  });

  it('answers an unknown request as not found, and refuses a note past 500 characters', async () => {
    const { remind } = build();
    await expect(remind.execute({ requestIds: ['nowhere'], note: null, ...AS_ADMIN })).rejects.toBeInstanceOf(
      ReportRequestNotFoundError,
    );
    await expect(remind.execute({ requestIds: ['late-a'], note: 'x'.repeat(501), ...AS_ADMIN })).rejects.toBeInstanceOf(
      MonitorReminderInvalidError,
    );
  });

  it('lets an officer remind the clients assigned to them, and answers any other as not found (OQ-17)', async () => {
    const { remind, reminders } = build({ officerClients: ['client-b'] });
    const asOfficer = { accountId: OFFICER, role: MEMBERSHIP_ROLE.VIEWER };
    await expect(remind.execute({ requestIds: ['late-a', 'late-b'], note: null, ...asOfficer })).rejects.toBeInstanceOf(
      ReportRequestNotFoundError,
    );
    expect(reminders.recorded).toEqual([]);
    await remind.execute({ requestIds: ['late-b'], note: null, ...asOfficer });
    expect(reminders.recorded).toEqual([{ requestId: 'late-b', sentBy: OFFICER }]);
  });

  it('refuses an organization that is not a monitor (403)', async () => {
    const { remind } = build({ type: 'direct_sme' });
    await expect(remind.execute({ requestIds: ['late-a'], note: null, ...AS_ADMIN })).rejects.toBeInstanceOf(
      InsufficientRoleError,
    );
  });
});
