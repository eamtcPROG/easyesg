import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import { RELATIONSHIP_STATE } from '@api/modules/core/advisor/models/advisor-relationship.model';
import { REPORT_SCOPE } from '@api/modules/core/disclosure/models/report.model';
import { FakeOrganizationStore, anOrganization } from '@api/modules/core/organization/testing/organization.fakes';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { ReportRequestNotFoundError } from '../errors/monitor.errors';
import {
  FakeMonitoringAnnouncements,
  FakeOfficerLimitStore,
  FakeReportRequestStore,
  MONITOR_ID,
  aReportRequest,
} from '../testing/monitor.fakes';
import { ChangeReportRequest } from './change-report-request.use-case';
import { WithdrawReportRequest } from './withdraw-report-request.use-case';

const NOW = new Date('2026-12-07T10:00:00.000Z');
const due = { date: '2027-04-30', timezone: 'Europe/Chisinau' };
const named = { reportId: 'report-2026', scope: REPORT_SCOPE.BASIC, namedAt: NOW };
const administrator = { accountId: 'admin', role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR };

const build = (rows = [aReportRequest({ named })], limits = new Map<string, readonly string[]>()) => {
  const store = new FakeReportRequestStore(rows);
  const organizations = new FakeOrganizationStore(anOrganization({ id: MONITOR_ID, type: 'monitor' }));
  const officers = new FakeOfficerLimitStore({}, limits);
  const announcements = new FakeMonitoringAnnouncements();
  return {
    store,
    announcements,
    change: new ChangeReportRequest(organizations, officers, store, () => NOW, announcements),
    withdraw: new WithdrawReportRequest(organizations, officers, store, () => NOW, announcements),
  };
};

describe('what the client is told of a change and a withdrawal (task 251.1; FR-228 AC-2)', () => {
  it('announces the terms the change left, then the withdrawal', async () => {
    const { change, withdraw, announcements } = build();
    await change.execute({
      ...administrator,
      requestId: 'request-1',
      terms: { fiscalYear: 2026, scope: REPORT_SCOPE.BASIC_AND_COMPREHENSIVE, dueDate: due },
    });
    await withdraw.execute({ ...administrator, requestId: 'request-1' });
    expect(announcements.changes.map((told) => [told.notice, told.request?.scope, told.request?.namedReportId])).toEqual([
      [MONITORING_NOTICE.REPORT_CHANGED, REPORT_SCOPE.BASIC_AND_COMPREHENSIVE, null],
      [MONITORING_NOTICE.REPORT_WITHDRAWN, REPORT_SCOPE.BASIC_AND_COMPREHENSIVE, null],
    ]);
  });
});

describe('ChangeReportRequest (UC-226; FR-221 behaviour 4, 6)', () => {
  it('keeps the named report through a change of the due date alone', async () => {
    const { change } = build();
    const changed = await change.execute({
      ...administrator,
      requestId: 'request-1',
      terms: { fiscalYear: 2026, scope: REPORT_SCOPE.BASIC, dueDate: { ...due, date: '2027-05-31' } },
    });
    expect(changed.named).toEqual(named);
    expect(changed.dueDate.date).toBe('2027-05-31');
  });

  it('un-names a Basic report when the request widens to Comprehensive (AC-5)', async () => {
    const { change } = build();
    const changed = await change.execute({
      ...administrator,
      requestId: 'request-1',
      terms: { fiscalYear: 2026, scope: REPORT_SCOPE.BASIC_AND_COMPREHENSIVE, dueDate: due },
    });
    expect(changed.named).toBeNull();
  });

  it('un-names when the year moves', async () => {
    const { change } = build();
    const changed = await change.execute({
      ...administrator,
      requestId: 'request-1',
      terms: { fiscalYear: 2027, scope: REPORT_SCOPE.BASIC, dueDate: due },
    });
    expect(changed.named).toBeNull();
  });

  it('answers a withdrawn request, or one whose access ended, as not found (row (c))', async () => {
    const { change } = build([
      aReportRequest({ id: 'withdrawn', withdrawnAt: NOW }),
      aReportRequest({ id: 'revoked', relationship: { state: RELATIONSHIP_STATE.REVOKED, expiresOn: null } }),
    ]);
    for (const requestId of ['withdrawn', 'revoked', 'missing']) {
      await expect(
        change.execute({ ...administrator, requestId, terms: { fiscalYear: 2026, scope: REPORT_SCOPE.BASIC, dueDate: due } }),
      ).rejects.toBeInstanceOf(ReportRequestNotFoundError);
    }
  });

  it('answers an officer acting outside their assignment as not found (row (d))', async () => {
    const { change } = build([aReportRequest()], new Map([['officer', ['another-client']]]));
    await expect(
      change.execute({
        accountId: 'officer',
        role: MEMBERSHIP_ROLE.VIEWER,
        requestId: 'request-1',
        terms: { fiscalYear: 2026, scope: REPORT_SCOPE.BASIC, dueDate: due },
      }),
    ).rejects.toBeInstanceOf(ReportRequestNotFoundError);
  });
});

describe('WithdrawReportRequest (UC-226; FR-221 behaviour 5)', () => {
  it('withdraws and clears the naming, and refuses a second withdrawal', async () => {
    const { withdraw } = build();
    const withdrawn = await withdraw.execute({ ...administrator, requestId: 'request-1' });
    expect(withdrawn.withdrawnAt).not.toBeNull();
    expect(withdrawn.named).toBeNull();
    await expect(withdraw.execute({ ...administrator, requestId: 'request-1' })).rejects.toBeInstanceOf(
      ReportRequestNotFoundError,
    );
  });
});
