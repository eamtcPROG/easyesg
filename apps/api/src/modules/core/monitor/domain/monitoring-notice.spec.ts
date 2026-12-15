import { MONITORING_NOTICE, MONITORING_NOTICE_SIDE } from '@api/contracts/monitoring-notice';
import type { MonitoringChange } from '../interfaces/monitoring-announcements.interface';
import {
  DEADLINE_WITHDRAWAL,
  DEADLINE_WITHDRAWAL_OF_NOTICE,
  SIDES_OF_MONITORING_NOTICE,
  linkOfMonitoringNotice,
  paramsOfMonitoringNotice,
} from './monitoring-notice';

const change = (overrides: Partial<MonitoringChange> = {}): MonitoringChange => ({
  notice: MONITORING_NOTICE.REPORT_REQUESTED,
  relationshipId: 'rel-1',
  monitorOrganizationId: 'monitor-1',
  clientOrganizationId: 'client-1',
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

describe('FR-228’s notices (task 251.1)', () => {
  it('tells the client of what the monitor asks, the monitor of what the client answers, and both of the end of access', () => {
    expect(SIDES_OF_MONITORING_NOTICE).toEqual({
      access: ['client'],
      granted: ['monitor'],
      declined: ['monitor'],
      revoked: ['monitor'],
      ended: ['client', 'monitor'],
      expiring: ['client', 'monitor'],
      expired: ['client', 'monitor'],
      requested: ['client'],
      changed: ['client'],
      withdrawn: ['client'],
      named: ['monitor'],
      filed: ['monitor'],
      reminder: ['client'],
    });
  });

  it('withdraws a request’s deadline notices at its withdrawal and filing, and every request’s when access ends', () => {
    const withdrawing = Object.entries(DEADLINE_WITHDRAWAL_OF_NOTICE).filter(([, what]) => what !== DEADLINE_WITHDRAWAL.NONE);
    expect(Object.fromEntries(withdrawing)).toEqual({
      revoked: 'relationship',
      ended: 'relationship',
      expired: 'relationship',
      withdrawn: 'request',
      filed: 'request',
    });
  });

  it('opens a reminder about a named report on the report, and every other client notice on users and access', () => {
    const client = MONITORING_NOTICE_SIDE.CLIENT;
    expect(linkOfMonitoringNotice({ change: change({ notice: MONITORING_NOTICE.REMINDER }), side: client })).toBe(
      '/organization/users',
    );
    const named = { ...change().request!, namedReportId: 'rep-9' };
    expect(
      linkOfMonitoringNotice({ change: change({ notice: MONITORING_NOTICE.REMINDER, request: named }), side: client }),
    ).toBe('/reports/rep-9');
    expect(linkOfMonitoringNotice({ change: change({ request: named }), side: client })).toBe('/organization/users');
  });

  it('opens a naming and a filing on the progress board, and a change of access on the clients', () => {
    const monitor = MONITORING_NOTICE_SIDE.MONITOR;
    expect(linkOfMonitoringNotice({ change: change({ notice: MONITORING_NOTICE.REPORT_FILED }), side: monitor })).toBe(
      '/monitor/progress',
    );
    expect(linkOfMonitoringNotice({ change: change({ notice: MONITORING_NOTICE.REPORT_NAMED }), side: monitor })).toBe(
      '/monitor/progress',
    );
    const revoked = change({ notice: MONITORING_NOTICE.REVOKED, request: null });
    expect(linkOfMonitoringNotice({ change: revoked, side: monitor })).toBe('/monitor/clients');
  });

  it('opens an ending told to both sides on each side’s own screen', () => {
    const ended = change({ notice: MONITORING_NOTICE.ENDED, request: null });
    expect(linkOfMonitoringNotice({ change: ended, side: MONITORING_NOTICE_SIDE.CLIENT })).toBe('/organization/users');
    expect(linkOfMonitoringNotice({ change: ended, side: MONITORING_NOTICE_SIDE.MONITOR })).toBe('/monitor/clients');
  });

  it('carries a request’s year as text, its scope and due date, and the note only where one was written', () => {
    expect(
      paramsOfMonitoringNotice({ change: change(), side: MONITORING_NOTICE_SIDE.CLIENT, monitorName: 'Banca', clientName: 'Lina' }),
    ).toEqual({
      notice: 'requested',
      side: 'client',
      monitorName: 'Banca',
      clientName: 'Lina',
      fiscalYear: '2026',
      scope: 'basic',
      dueDate: { calendarDate: '2027-05-31' },
      hasNote: 'no',
      note: '',
      daysRemaining: 0,
    });
    const reminder = paramsOfMonitoringNotice({
      change: change({ notice: MONITORING_NOTICE.REMINDER, note: 'Vă rugăm.' }),
      side: MONITORING_NOTICE_SIDE.CLIENT,
      monitorName: 'Banca',
      clientName: 'Lina',
    });
    expect(reminder).toMatchObject({ hasNote: 'yes', note: 'Vă rugăm.' });
  });

  it('words the Comprehensive scope by a word of its own, never the scope’s snake_case value', () => {
    const asked = change();
    const comprehensive = change({ request: { ...asked.request!, scope: 'basic_and_comprehensive' } });
    expect(
      paramsOfMonitoringNotice({ change: comprehensive, side: MONITORING_NOTICE_SIDE.CLIENT, monitorName: 'B', clientName: 'L' }),
    ).toMatchObject({
      scope: 'comprehensive',
    });
  });

  it('carries no year, scope or due date for a change of the relationship', () => {
    expect(
      paramsOfMonitoringNotice({
        change: change({ notice: MONITORING_NOTICE.GRANTED, request: null }),
        side: MONITORING_NOTICE_SIDE.MONITOR,
        monitorName: 'B',
        clientName: 'L',
      }),
    ).toMatchObject({ fiscalYear: '', scope: '', dueDate: '', daysRemaining: 0 });
  });

  it('carries the side it is raised for, and an expiring notice’s days left', () => {
    const expiring = change({ notice: MONITORING_NOTICE.EXPIRING, request: null, daysRemaining: 14 });
    for (const side of [MONITORING_NOTICE_SIDE.CLIENT, MONITORING_NOTICE_SIDE.MONITOR]) {
      expect(paramsOfMonitoringNotice({ change: expiring, side, monitorName: 'B', clientName: 'L' })).toMatchObject({
        notice: 'expiring',
        side,
        daysRemaining: 14,
      });
    }
  });
});
