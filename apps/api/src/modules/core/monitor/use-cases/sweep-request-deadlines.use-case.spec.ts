import { NOTIFICATION_CATEGORY } from '@api/contracts/notification.port';
import type { LegalDate } from '@api/contracts/types/time';
import type { MonitoringNoticeClient, RequestDeadline } from '../interfaces/monitoring-notice-parties.interface';
import type { OpenRequestDeadline, RequestDeadlineDirectory } from '../interfaces/request-deadline-directory.interface';
import { CLIENT_ID, MONITOR_ID } from '../testing/monitor.fakes';
import { BoundParties, BoundWork, RecordingNotifications, cadences } from '../testing/notice.fakes';
import { SweepRequestDeadlines } from './sweep-request-deadlines.use-case';

// 07:00 in Chișinău on 8 December 2026 — the morning's slot.
const AS_OF = new Date('2026-12-08T05:00:00.000Z');
const CHISINAU = 'Europe/Chisinau';
const inDays = (days: number): LegalDate => ({
  date: new Date(Date.UTC(2026, 11, 8 + days)).toISOString().slice(0, 10),
  timezone: CHISINAU,
});

const anOpenRequest = (overrides: Partial<OpenRequestDeadline> = {}): OpenRequestDeadline => ({
  requestId: 'req-1',
  monitorOrganizationId: MONITOR_ID,
  clientOrganizationId: CLIENT_ID,
  dueDate: inDays(7),
  relationshipExpiresOn: null,
  ...overrides,
});

/** The unbound list — read with nothing bound, as its policy holds only then. */
class Directory implements RequestDeadlineDirectory {
  constructor(
    private readonly work: BoundWork,
    private readonly rows: readonly OpenRequestDeadline[],
  ) {}

  openRequests(): Promise<readonly OpenRequestDeadline[]> {
    if (this.work.bound !== null) throw new Error('the directory read bound');
    return Promise.resolve(this.rows);
  }
}

const CLIENT: MonitoringNoticeClient = { name: 'Brutăria Lina SRL', administrators: ['client-admin'], editors: ['editor'] };
const UNNAMED: RequestDeadline = { fiscalYear: 2026, named: null };
const NAMED: RequestDeadline = { fiscalYear: 2026, named: { reportId: 'report-1', entityName: 'Brutăria Lina', settled: false } };

const build = (input: {
  rows?: readonly OpenRequestDeadline[];
  deadline?: RequestDeadline | null;
  client?: MonitoringNoticeClient | null;
  leadTimes?: readonly number[] | null;
}) => {
  const work = new BoundWork();
  const notifications = new RecordingNotifications(work);
  const parties = new BoundParties(work, {
    client: input.client === undefined ? CLIENT : input.client,
    monitor: { name: 'Banca Verde SA', recipients: ['monitor-admin'] },
    deadline: input.deadline === undefined ? UNNAMED : input.deadline,
  });
  const sweep = new SweepRequestDeadlines(
    new Directory(work, input.rows ?? [anOpenRequest()]),
    work,
    parties,
    notifications,
    cadences(input.leadTimes === undefined ? [14, 7, 1] : input.leadTimes),
  );
  return { sweep, notifications, parties };
};

describe('SweepRequestDeadlines (task 251.1; FR-228 behaviour 3, AC-5)', () => {
  it('raises the deadline category in the client at a lead time, naming the monitor, to its Administrators while no report is named', async () => {
    const { sweep, notifications } = build({});
    await expect(sweep.execute({ asOf: AS_OF })).resolves.toEqual({ raised: 1, withdrawn: 0 });
    expect(notifications.raised).toEqual([
      {
        categoryKey: NOTIFICATION_CATEGORY.REPORT_DEADLINE,
        organizationId: CLIENT_ID,
        recipientUserIds: ['client-admin'],
        subjectRef: 'monitor-request:req-1:deadline:7',
        deepLink: '/organization/users/monitoring',
        params: {
          entityName: 'Brutăria Lina SRL',
          fiscalYear: '2026',
          dueDate: { calendarDate: '2026-12-15' },
          daysRemaining: 7,
          started: 'no',
          outstanding: 0,
          source: 'monitor',
          monitorName: 'Banca Verde SA',
        },
        boundTo: CLIENT_ID,
      },
    ]);
  });

  it('tells the named report’s editors, linking the report, once one is named', async () => {
    const { sweep, notifications, parties } = build({ deadline: NAMED });
    await sweep.execute({ asOf: AS_OF });
    expect(parties.reportsAskedAbout).toEqual(['report-1']);
    expect(notifications.raised[0]).toMatchObject({
      recipientUserIds: ['editor'],
      deepLink: '/reports/report-1',
      params: { entityName: 'Brutăria Lina', started: 'yes' },
    });
  });

  it('raises nothing on a day that is no lead time, and binds no client to find that out', async () => {
    const { sweep, notifications, parties } = build({ rows: [anOpenRequest({ dueDate: inDays(8) })] });
    await expect(sweep.execute({ asOf: AS_OF })).resolves.toEqual({ raised: 0, withdrawn: 0 });
    expect(notifications.raised).toEqual([]);
    expect(parties.reportsAskedAbout).toEqual([]);
  });

  it('counts the due date in its own zone: due today there is no lead time of 1', async () => {
    const { sweep, notifications } = build({ rows: [anOpenRequest({ dueDate: inDays(0) })], leadTimes: [1] });
    await sweep.execute({ asOf: AS_OF });
    expect(notifications.raised).toEqual([]);
  });

  it('withdraws the request’s open notices, raising none, once the named report is filed or ready (BR-NOT-4)', async () => {
    const { sweep, notifications } = build({
      deadline: { fiscalYear: 2026, named: { reportId: 'report-1', entityName: 'Brutăria Lina', settled: true } },
      leadTimes: [7, 1],
    });
    await expect(sweep.execute({ asOf: AS_OF })).resolves.toEqual({ raised: 0, withdrawn: 1 });
    expect(notifications.raised).toEqual([]);
    expect(notifications.cancelled.map((cancel) => [cancel.subjectRef, cancel.boundTo])).toEqual([
      ['monitor-request:req-1:deadline:7', CLIENT_ID],
      ['monitor-request:req-1:deadline:1', CLIENT_ID],
    ]);
  });

  it('owes nothing for a request withdrawn since the list was read, a grant run out, or a client with nobody to tell', async () => {
    expect((await build({ deadline: null }).sweep.execute({ asOf: AS_OF })).raised).toBe(0);
    expect(
      (await build({ rows: [anOpenRequest({ relationshipExpiresOn: inDays(-1) })] }).sweep.execute({ asOf: AS_OF })).raised,
    ).toBe(0);
    expect(
      (await build({ client: { ...CLIENT, administrators: [] } }).sweep.execute({ asOf: AS_OF })).raised,
    ).toBe(0);
  });

  it('raises nothing where the category’s lead times cannot be read', async () => {
    const { sweep, notifications } = build({ leadTimes: null });
    await expect(sweep.execute({ asOf: AS_OF })).resolves.toEqual({ raised: 0, withdrawn: 0 });
    expect(notifications.raised).toEqual([]);
  });
});
