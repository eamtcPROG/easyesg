import { REPORT_SCOPE } from '@api/modules/core/disclosure/models/report.model';
import { NamedReportNotAnsweringError, NamedReportNotFoundError, ReportRequestNotFoundError } from '../errors/monitor.errors';
import { FakeClientReportRequestStore, aClientReport, aReportRequest } from '../testing/monitor.fakes';
import { NameReport } from './name-report.use-case';
import { UnnameReport } from './unname-report.use-case';

const NOW = new Date('2026-12-07T10:00:00.000Z');
const reports = [
  aClientReport(),
  aClientReport({ reportId: 'report-2025', fiscalYear: 2025, scope: REPORT_SCOPE.BASIC_AND_COMPREHENSIVE }),
  aClientReport({ reportId: 'report-2026-full', scope: REPORT_SCOPE.BASIC_AND_COMPREHENSIVE }),
];
const build = (rows = [aReportRequest()]) => {
  const store = new FakeClientReportRequestStore(rows, reports);
  return { store, name: new NameReport(store, () => NOW), unname: new UnnameReport(store, () => NOW) };
};

describe('NameReport (UC-227; FR-222)', () => {
  it('names a report of the year and scope asked (AC-1)', async () => {
    const { name } = build();
    const named = await name.execute({ requestId: 'request-1', reportId: 'report-2026' });
    expect(named.named?.reportId).toBe('report-2026');
  });

  it('refuses a report of another year (AC-5; D-17)', async () => {
    const { name } = build();
    await expect(name.execute({ requestId: 'request-1', reportId: 'report-2025' })).rejects.toBeInstanceOf(
      NamedReportNotAnsweringError,
    );
  });

  it('refuses a Basic report for a Comprehensive request, and admits the Comprehensive one', async () => {
    const { name } = build([aReportRequest({ scope: REPORT_SCOPE.BASIC_AND_COMPREHENSIVE })]);
    await expect(name.execute({ requestId: 'request-1', reportId: 'report-2026' })).rejects.toBeInstanceOf(
      NamedReportNotAnsweringError,
    );
    const named = await name.execute({ requestId: 'request-1', reportId: 'report-2026-full' });
    expect(named.named?.scope).toBe(REPORT_SCOPE.BASIC_AND_COMPREHENSIVE);
  });

  it('refuses a report that is none of the client’s', async () => {
    const { name } = build();
    await expect(name.execute({ requestId: 'request-1', reportId: 'elsewhere' })).rejects.toBeInstanceOf(NamedReportNotFoundError);
  });

  it('refuses a withdrawn request', async () => {
    const { name } = build([aReportRequest({ withdrawnAt: NOW })]);
    await expect(name.execute({ requestId: 'request-1', reportId: 'report-2026' })).rejects.toBeInstanceOf(
      ReportRequestNotFoundError,
    );
  });
});

describe('UnnameReport (FR-222 behaviour 4)', () => {
  it('clears the naming, and leaves a request naming none as it is', async () => {
    const { name, unname } = build();
    await name.execute({ requestId: 'request-1', reportId: 'report-2026' });
    await expect(unname.execute({ requestId: 'request-1' })).resolves.toMatchObject({ named: null });
    await expect(unname.execute({ requestId: 'request-1' })).resolves.toMatchObject({ named: null });
  });
});
