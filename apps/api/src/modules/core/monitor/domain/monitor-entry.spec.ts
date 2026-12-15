import type { MonitorEntryPath } from '../models/monitor-entry.model';
import { isReadablePath, judgeMonitorEntry } from './monitor-entry';

const NOW = new Date('2026-12-08T10:00:00Z');
const ZONE = 'Europe/Chisinau';

const path = (over: {
  readonly monitor?: string;
  readonly monitorRole?: MonitorEntryPath['monitorRole'];
  readonly inAssignment?: boolean;
  readonly state?: MonitorEntryPath['relationship']['state'];
  readonly expiresOn?: string | null;
  readonly changed?: string;
  readonly clientName?: string;
  readonly reports?: readonly string[];
}): MonitorEntryPath => ({
  monitorOrganizationId: over.monitor ?? 'bank',
  monitorName: `Banca ${over.monitor ?? 'bank'}`,
  monitorRole: over.monitorRole ?? 'viewer',
  inAssignment: over.inAssignment ?? true,
  relationship: {
    state: over.state ?? 'active',
    expiresOn: over.expiresOn ? { date: over.expiresOn, timezone: ZONE } : null,
    stateChangedAt: new Date(over.changed ?? '2026-11-01T00:00:00Z'),
    clientName: over.clientName ?? 'Brutăria Lina',
  },
  namedReportIds: over.reports ?? ['r-2026'],
});

describe('judgeMonitorEntry (task 248.1; FR-225)', () => {
  it('admits an officer within their assignment over the named report, recording one opening (AC-1, AC-4)', () => {
    expect(judgeMonitorEntry({ paths: [path({})], now: NOW })).toEqual({
      kind: 'entered',
      reportScope: ['r-2026'],
      openings: [{ monitorOrganizationId: 'bank', monitorName: 'Banca bank', reportId: 'r-2026' }],
    });
  });

  it('admits the monitor’s Administrator, whom no limit binds (the task-245 row (d))', () => {
    const entry = judgeMonitorEntry({
      paths: [path({ monitorRole: 'organization_administrator', inAssignment: false })],
      now: NOW,
    });
    expect(entry).toMatchObject({ kind: 'entered', reportScope: ['r-2026'] });
  });

  it('reads every report named on the relationship’s requests, once each, sorted', () => {
    const entry = judgeMonitorEntry({ paths: [path({ reports: ['r-2026', 'r-2025', 'r-2026'] })], now: NOW });
    expect(entry).toMatchObject({ kind: 'entered', reportScope: ['r-2025', 'r-2026'] });
    expect(entry.kind === 'entered' && entry.openings.map((opening) => opening.reportId)).toEqual(['r-2025', 'r-2026']);
  });

  it('unions two monitors’ reports, each opening under the monitor that reads it', () => {
    const entry = judgeMonitorEntry({
      paths: [path({ monitor: 'a', reports: ['r-1'] }), path({ monitor: 'b', reports: ['r-2'] })],
      now: NOW,
    });
    expect(entry).toMatchObject({ kind: 'entered', reportScope: ['r-1', 'r-2'] });
    expect(entry.kind === 'entered' && entry.openings.map((opening) => opening.monitorOrganizationId)).toEqual(['a', 'b']);
  });

  it('refuses an enterable relationship whose requests name no report (AC-3)', () => {
    expect(judgeMonitorEntry({ paths: [path({ reports: [] })], now: NOW })).toEqual({
      kind: 'refused',
      standing: 'no_report_named',
      clientName: 'Brutăria Lina',
    });
  });

  it('refuses an officer outside their assignment, though the relationship admits the monitor (AC-5)', () => {
    expect(judgeMonitorEntry({ paths: [path({ inAssignment: false })], now: NOW })).toMatchObject({
      kind: 'refused',
      standing: 'outside_assignment',
    });
  });

  it('names the assignment before the missing report, being the person’s own to act on', () => {
    expect(judgeMonitorEntry({ paths: [path({ inAssignment: false, reports: [] })], now: NOW })).toMatchObject({
      standing: 'outside_assignment',
    });
  });

  it.each(['pending', 'declined', 'revoked', 'expired', 'ended'] as const)(
    'refuses a %s relationship with that standing (AC-3)',
    (state) => {
      expect(judgeMonitorEntry({ paths: [path({ state })], now: NOW })).toMatchObject({ kind: 'refused', standing: state });
    },
  );

  it('refuses an active relationship past its last day in Chișinău as expired, before the night records it', () => {
    // 2026-12-07's last day ended at the start of the 8th in Chișinău (UTC+2), before 10:00 UTC.
    expect(judgeMonitorEntry({ paths: [path({ expiresOn: '2026-12-07' })], now: NOW })).toMatchObject({
      standing: 'expired',
    });
    expect(judgeMonitorEntry({ paths: [path({ expiresOn: '2026-12-08' })], now: NOW })).toMatchObject({
      kind: 'entered',
    });
  });

  it('names the latest relationship’s state and client where none admits', () => {
    const entry = judgeMonitorEntry({
      paths: [
        path({ monitor: 'a', state: 'declined', changed: '2026-10-01T00:00:00Z', clientName: 'Vechi' }),
        path({ monitor: 'b', state: 'revoked', changed: '2026-12-01T00:00:00Z', clientName: 'Brutăria Lina' }),
      ],
      now: NOW,
    });
    expect(entry).toEqual({ kind: 'refused', standing: 'revoked', clientName: 'Brutăria Lina' });
  });

  it('throws when asked about no path at all — the caller had no business asking', () => {
    expect(() => judgeMonitorEntry({ paths: [], now: NOW })).toThrow();
  });
});

describe('isReadablePath', () => {
  it('reads a path the judge would enter, and none it would refuse', () => {
    expect(isReadablePath({ path: path({}), now: NOW })).toBe(true);
    expect(isReadablePath({ path: path({ reports: [] }), now: NOW })).toBe(false);
    expect(isReadablePath({ path: path({ inAssignment: false }), now: NOW })).toBe(false);
    expect(isReadablePath({ path: path({ state: 'pending' }), now: NOW })).toBe(false);
  });
});
