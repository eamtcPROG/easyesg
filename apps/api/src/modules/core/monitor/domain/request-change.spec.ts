import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import { REPORT_SCOPE } from '@api/modules/core/disclosure/models/report.model';
import { CLIENT_ID, MONITOR_ID, aReportRequest } from '../testing/monitor.fakes';
import { changeOfRequest } from './request-change';

describe('changeOfRequest (task 251.1)', () => {
  it('states the request as the act left it, its parties its own', () => {
    expect(
      changeOfRequest({
        notice: MONITORING_NOTICE.REPORT_NAMED,
        request: aReportRequest({ named: { reportId: 'report-9', scope: REPORT_SCOPE.BASIC, namedAt: new Date(0) } }),
      }),
    ).toEqual({
      notice: MONITORING_NOTICE.REPORT_NAMED,
      relationshipId: 'relationship-1',
      monitorOrganizationId: MONITOR_ID,
      clientOrganizationId: CLIENT_ID,
      request: {
        requestId: 'request-1',
        fiscalYear: 2026,
        scope: 'basic',
        dueDate: { date: '2027-04-30', timezone: 'Europe/Chisinau' },
        namedReportId: 'report-9',
      },
      actorAccountId: null,
      note: null,
      daysRemaining: null,
    });
  });

  it('names no report while none is named, and carries a reminder’s note', () => {
    const change = changeOfRequest({ notice: MONITORING_NOTICE.REMINDER, request: aReportRequest(), note: 'Vă rugăm.' });
    expect(change.request?.namedReportId).toBeNull();
    expect(change.note).toBe('Vă rugăm.');
  });
});
