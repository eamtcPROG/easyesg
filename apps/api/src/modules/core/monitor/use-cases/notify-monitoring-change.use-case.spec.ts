import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import type { MonitoringChange } from '../interfaces/monitoring-announcements.interface';
import type { MonitoringNoticeClient, MonitoringNoticeMonitor } from '../interfaces/monitoring-notice-parties.interface';
import { CLIENT_ID, MONITOR_ID } from '../testing/monitor.fakes';
import { BoundParties, BoundWork, RecordingNotifications, cadences } from '../testing/notice.fakes';
import { NotifyMonitoringChange } from './notify-monitoring-change.use-case';

const CLIENT: MonitoringNoticeClient = { name: 'Brutăria Lina SRL', administrators: ['client-admin'], editors: [] };
const MONITOR: MonitoringNoticeMonitor = { name: 'Banca Verde SA', recipients: ['monitor-admin', 'officer'] };

const change = (overrides: Partial<MonitoringChange> = {}): MonitoringChange => ({
  notice: MONITORING_NOTICE.REPORT_REQUESTED,
  relationshipId: 'rel-1',
  monitorOrganizationId: MONITOR_ID,
  clientOrganizationId: CLIENT_ID,
  request: {
    requestId: 'req-1',
    fiscalYear: 2026,
    scope: 'basic',
    dueDate: { date: '2027-05-31', timezone: 'Europe/Chisinau' },
    namedReportId: null,
  },
  actorAccountId: null,
  note: null,
  daysRemaining: null,
  ...overrides,
});

const build = (input: { client?: MonitoringNoticeClient | null; monitor?: MonitoringNoticeMonitor | null; leadTimes?: readonly number[] | null } = {}) => {
  const work = new BoundWork();
  const parties = new BoundParties(work, {
    client: input.client === undefined ? CLIENT : input.client,
    monitor: input.monitor === undefined ? MONITOR : input.monitor,
  });
  const notifications = new RecordingNotifications(work);
  const notify = new NotifyMonitoringChange(work, parties, notifications, cadences(input.leadTimes === undefined ? [14, 7, 1] : input.leadTimes));
  return { notify, notifications, parties };
};

describe('NotifyMonitoringChange (task 251.1; FR-228)', () => {
  it('tells the client’s administrators of a report request, in the client, keyed by the occurrence', async () => {
    const { notify, notifications } = build();
    await notify.execute({ change: change(), occurrence: 'job-1' });
    expect(notifications.raised).toEqual([
      expect.objectContaining({
        categoryKey: 'monitoring.relationship',
        organizationId: CLIENT_ID,
        boundTo: CLIENT_ID,
        recipientUserIds: ['client-admin'],
        subjectRef: 'monitoring/rel-1/requested/job-1',
        deepLink: '/organization/users/monitoring/rel-1',
        params: expect.objectContaining({ monitorName: 'Banca Verde SA', clientName: 'Brutăria Lina SRL', fiscalYear: '2026' }) as unknown,
      }),
    ]);
  });

  it('tells the monitor’s administrators and officers of a grant, in the monitor', async () => {
    const { notify, notifications } = build();
    await notify.execute({ change: change({ notice: MONITORING_NOTICE.GRANTED, request: null }), occurrence: 'job-2' });
    expect(notifications.raised).toEqual([
      expect.objectContaining({ organizationId: MONITOR_ID, boundTo: MONITOR_ID, recipientUserIds: ['monitor-admin', 'officer'] }),
    ]);
  });

  it('tells the client’s administrators of an ending, and the monitor’s people but the one who acted (FR-217)', async () => {
    const { notify, notifications } = build();
    await notify.execute({
      change: change({ notice: MONITORING_NOTICE.ENDED, request: null, actorAccountId: 'monitor-admin' }),
      occurrence: 'job-3',
    });
    expect(notifications.raised.map((raised) => [raised.boundTo, raised.recipientUserIds, raised.deepLink])).toEqual([
      [CLIENT_ID, ['client-admin'], '/organization/users/monitoring'],
      [MONITOR_ID, ['officer'], '/monitor/clients'],
    ]);
  });

  it('tells both sides of an expiring grant, each in its own organization, with the days left (FR-219)', async () => {
    const { notify, notifications } = build();
    await notify.execute({
      change: change({ notice: MONITORING_NOTICE.EXPIRING, request: null, daysRemaining: 14 }),
      occurrence: 'job-11',
    });
    expect(notifications.raised).toEqual([
      expect.objectContaining({
        organizationId: CLIENT_ID,
        recipientUserIds: ['client-admin'],
        params: expect.objectContaining({ side: 'client', daysRemaining: 14 }) as unknown,
      }),
      expect.objectContaining({
        organizationId: MONITOR_ID,
        recipientUserIds: ['monitor-admin', 'officer'],
        params: expect.objectContaining({ side: 'monitor', daysRemaining: 14 }) as unknown,
      }),
    ]);
    expect(notifications.cancelled).toEqual([]);
  });

  it('raises nothing where nobody but the actor would be told', async () => {
    const { notify, notifications } = build({
      client: { ...CLIENT, administrators: [] },
      monitor: { ...MONITOR, recipients: ['monitor-admin'] },
    });
    await notify.execute({
      change: change({ notice: MONITORING_NOTICE.ENDED, request: null, actorAccountId: 'monitor-admin' }),
      occurrence: 'job-4',
    });
    expect(notifications.raised).toEqual([]);
  });

  it('reminds the administrators and the named report’s editors once each, about that report', async () => {
    const { notify, notifications, parties } = build({
      client: { ...CLIENT, administrators: ['client-admin'], editors: ['client-admin', 'editor'] },
    });
    await notify.execute({
      change: change({
        notice: MONITORING_NOTICE.REMINDER,
        request: { ...change().request!, namedReportId: 'rep-9' },
        note: 'Vă rugăm.',
      }),
      occurrence: 'job-5',
    });
    expect(parties.reportsAskedAbout).toEqual(['rep-9']);
    expect(notifications.raised).toEqual([
      expect.objectContaining({ recipientUserIds: ['client-admin', 'editor'], deepLink: '/reports/rep-9' }),
    ]);
  });

  it('asks no editors for any notice but a reminder', async () => {
    const { notify, parties } = build();
    await notify.execute({ change: change({ request: { ...change().request!, namedReportId: 'rep-9' } }), occurrence: 'job-6' });
    expect(parties.reportsAskedAbout).toEqual([null]);
  });

  it('tells nobody where either side is gone', async () => {
    for (const gone of [{ client: null }, { monitor: null }]) {
      const { notify, notifications } = build(gone);
      await notify.execute({ change: change({ notice: MONITORING_NOTICE.REPORT_WITHDRAWN }), occurrence: 'job-7' });
      expect(notifications.raised).toEqual([]);
      expect(notifications.cancelled).toEqual([]);
    }
  });

  it('withdraws the request’s deadline notices at each lead time, in the client, when it is withdrawn', async () => {
    const { notify, notifications } = build();
    await notify.execute({ change: change({ notice: MONITORING_NOTICE.REPORT_WITHDRAWN }), occurrence: 'job-8' });
    expect(notifications.cancelled.map((cancelled) => [cancelled.subjectRef, cancelled.boundTo])).toEqual([
      ['monitor-request:req-1:deadline:14', CLIENT_ID],
      ['monitor-request:req-1:deadline:7', CLIENT_ID],
      ['monitor-request:req-1:deadline:1', CLIENT_ID],
    ]);
  });

  it('withdraws every request’s deadline notices when access ends', async () => {
    const { notify, notifications } = build({ leadTimes: [1] });
    await notify.execute({ change: change({ notice: MONITORING_NOTICE.REVOKED, request: null }), occurrence: 'job-9' });
    expect(notifications.cancelled.map((cancelled) => cancelled.subjectRef)).toEqual([
      'monitor-request:req-1:deadline:1',
      'monitor-request:req-2:deadline:1',
    ]);
  });

  it('withdraws nothing for a change that leaves the request running', async () => {
    const { notify, notifications } = build();
    await notify.execute({ change: change({ notice: MONITORING_NOTICE.REPORT_CHANGED }), occurrence: 'job-10' });
    expect(notifications.cancelled).toEqual([]);
  });
});
