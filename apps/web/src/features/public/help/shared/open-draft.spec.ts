import { REPORT_STATUS, type ListedReport } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { draftHref, openDraftOf } from './open-draft';

const aReport = (over: Partial<ListedReport> = {}, subject: Partial<ListedReport['subject']> = {}): ListedReport => ({
  id: 'report-2026',
  reportingPeriodId: 'period-2026',
  scope: 'basic',
  comprehensiveAddedAt: null,
  status: REPORT_STATUS.OPEN,
  locked: false,
  validation: null,
  filing: null,
  exported: false,
  migrationAwaiting: false,
  files: { count: 0, latestExportId: null },
  supersededBy: null,
  templateVersion: '1.3.0',
  taxonomyVersion: '2026-05-01',
  createdAt: 1_000,
  updatedAt: 1_000,
  lastActivityAt: 1_000,
  resumeModule: 'B2',
  subject: {
    reportingEntityId: 'entity-lina',
    entityName: 'Brutăria Lina',
    entityStatus: 'active',
    fiscalYear: 2026,
    periodStart: { date: '2026-01-01', timezone: 'Europe/Chisinau' },
    periodEnd: { date: '2026-12-31', timezone: 'Europe/Chisinau' },
    dueDate: null,
    ...subject,
  },
  ...over,
});

const older = aReport({ id: 'older', lastActivityAt: 1_000 });
const latest = aReport({ id: 'latest', lastActivityAt: 3_000 });

describe('openDraftOf', () => {
  it('is the report the origin names, with its module, where the reader’s list holds it — whatever it stands at', () => {
    const filed = aReport({ id: 'filed', status: REPORT_STATUS.FILED, lastActivityAt: 9_000 });
    expect(openDraftOf({ reports: [latest, filed], origin: { reportId: 'filed', module: 'B8' } })).toEqual({
      report: filed,
      module: 'B8',
    });
  });

  it('is otherwise the open report changed last, with no module — an origin the list lacks falling back so', () => {
    expect(openDraftOf({ reports: [older, latest], origin: null })).toEqual({ report: latest, module: null });
    expect(openDraftOf({ reports: [older, latest], origin: { reportId: 'elsewhere', module: 'B8' } })).toEqual({
      report: latest,
      module: null,
    });
  });

  it('passes over a filed or locked report, and one whose entity is archived', () => {
    const reports = [
      older,
      aReport({ id: 'filed', status: REPORT_STATUS.FILED, lastActivityAt: 5_000 }),
      aReport({ id: 'locked', status: REPORT_STATUS.LOCKED, locked: true, lastActivityAt: 6_000 }),
      aReport({ id: 'archived', lastActivityAt: 7_000 }, { entityStatus: 'archived' }),
    ];
    expect(openDraftOf({ reports, origin: null })?.report.id).toBe('older');
    // Ready to file is still open: nothing marked it filed and its period is not locked.
    const ready = aReport({ id: 'ready', status: REPORT_STATUS.READY_TO_FILE, lastActivityAt: 8_000 });
    expect(openDraftOf({ reports: [...reports, ready], origin: null })?.report.id).toBe('ready');
  });

  it('is none where nothing is open', () => {
    expect(openDraftOf({ reports: [], origin: null })).toBeNull();
    expect(openDraftOf({ reports: [aReport({ locked: true })], origin: null })).toBeNull();
  });
});

describe('draftHref', () => {
  it('leads to the step the help was opened from, or to the one the report opens at (task 275.4)', () => {
    expect(draftHref({ report: latest, module: 'B8' })).toBe('/reports/latest/B8');
    expect(draftHref({ report: latest, module: null })).toBe('/reports/latest/B2');
  });

  it('leads to the report’s own address where the list names no step', () => {
    expect(draftHref({ report: aReport({ id: 'retired', resumeModule: null }), module: null })).toBe('/reports/retired');
  });
});
