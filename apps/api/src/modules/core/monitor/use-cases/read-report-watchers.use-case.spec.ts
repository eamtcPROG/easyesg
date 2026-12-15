import { RELATIONSHIP_STATE } from '@api/modules/core/advisor/models/advisor-relationship.model';
import { REPORT_SCOPE } from '@api/modules/core/disclosure/models/report.model';
import { CLIENT_ID, FakeClientReportRequestStore, FakeMonitorWorld, MONITOR_ID, aReportRequest } from '../testing/monitor.fakes';
import { ReadReportWatchers } from './read-report-watchers.use-case';

const NOW = new Date('2026-12-07T10:00:00.000Z');
const SECOND = '00000000-0000-0000-0000-0000000000b2';
const THIRD = '00000000-0000-0000-0000-0000000000b3';
const named = { reportId: 'report-2026', scope: REPORT_SCOPE.BASIC, namedAt: NOW };
const side = (monitorName: string) => ({ monitorName, requester: null, openers: [] });

describe('ReadReportWatchers (FR-222 behaviour 5; AC-3)', () => {
  it('names each monitor whose open request names the report, under access active today, A to Z', async () => {
    const store = new FakeClientReportRequestStore([
      aReportRequest({ id: 'one', named }),
      aReportRequest({ id: 'two', named, monitorOrganizationId: SECOND, fiscalYear: 2026 }),
      aReportRequest({ id: 'same-monitor', named }),
      aReportRequest({
        id: 'lapsed',
        named,
        monitorOrganizationId: THIRD,
        relationship: { state: RELATIONSHIP_STATE.ACTIVE, expiresOn: { date: '2026-12-06', timezone: 'Europe/Chisinau' } },
      }),
      aReportRequest({ id: 'other-report', monitorOrganizationId: THIRD, named: { ...named, reportId: 'other' } }),
    ]);
    const world = new FakeMonitorWorld({ [MONITOR_ID]: side('Banca Verde'), [SECOND]: side('Agro Credit'), [THIRD]: side('Ieșit') });
    const names = await new ReadReportWatchers(store, world.work, world.reads, () => NOW).execute({
      reportId: 'report-2026',
      organizationId: CLIENT_ID,
    });
    expect(names).toEqual(['Agro Credit', 'Banca Verde']);
    expect(world.entered).toEqual([MONITOR_ID, SECOND]);
  });

  it('names nobody for a report no open request names', async () => {
    const world = new FakeMonitorWorld();
    const names = await new ReadReportWatchers(new FakeClientReportRequestStore(), world.work, world.reads, () => NOW).execute({
      reportId: 'report-2026',
      organizationId: CLIENT_ID,
    });
    expect(names).toEqual([]);
    expect(world.entered).toEqual([]);
  });
});
