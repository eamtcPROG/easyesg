import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import { RELATIONSHIP_STATE } from '@api/modules/core/advisor/models/advisor-relationship.model';
import { REPORT_SCOPE } from '@api/modules/core/disclosure/models/report.model';
import { FakeOrganizationStore, anOrganization } from '@api/modules/core/organization/testing/organization.fakes';
import { InsufficientRoleError } from '@api/modules/identity/membership/errors/membership.errors';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import {
  MonitorRelationshipNotFoundError,
  MonitorStateConflictError,
  ReportRequestDueBeforeTodayError,
  ReportRequestOpenError,
} from '../errors/monitor.errors';
import {
  FakeMonitorRelationshipStore,
  FakeMonitoringAnnouncements,
  FakeOfficerLimitStore,
  FakeReportRequestStore,
  MONITOR_ID,
  aMonitorRelationship,
  aReportRequest,
} from '../testing/monitor.fakes';
import { AskForReport } from './ask-for-report.use-case';

const NOW = new Date('2026-12-07T10:00:00.000Z');
const OFFICER = 'officer-1';
const terms = { fiscalYear: 2026, scope: REPORT_SCOPE.BASIC, dueDate: { date: '2027-04-30', timezone: 'Europe/Chisinau' } };
const active = (id: string, clientOrganizationId: string) =>
  aMonitorRelationship({ id, clientOrganizationId, state: RELATIONSHIP_STATE.ACTIVE });

const build = (input: { store?: FakeReportRequestStore; limits?: Map<string, readonly string[]>; monitor?: boolean } = {}) => {
  const store = input.store ?? new FakeReportRequestStore();
  const announcements = new FakeMonitoringAnnouncements();
  const ask = new AskForReport(
    new FakeOrganizationStore(anOrganization({ id: MONITOR_ID, type: input.monitor === false ? 'direct_sme' : 'monitor' })),
    new FakeOfficerLimitStore({}, input.limits ?? new Map<string, readonly string[]>()),
    new FakeMonitorRelationshipStore([
      active('a', 'client-a'),
      active('b', 'client-b'),
      aMonitorRelationship({ id: 'pending', clientOrganizationId: 'client-p' }),
      aMonitorRelationship({
        id: 'lapsed',
        clientOrganizationId: 'client-l',
        state: RELATIONSHIP_STATE.ACTIVE,
        expiresOn: { date: '2026-12-06', timezone: 'Europe/Chisinau' },
      }),
    ]),
    store,
    () => NOW,
    announcements,
  );
  return { ask, store, announcements };
};

const administrator = { accountId: 'admin', role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR };

describe('AskForReport (UC-225; FR-221)', () => {
  it('records one request per client asked (AC-1)', async () => {
    const { ask, store } = build();
    const created = await ask.execute({ ...administrator, relationshipIds: ['a', 'b', 'a'], terms });
    expect(created.map((request) => request.clientOrganizationId)).toEqual(['client-a', 'client-b']);
    expect(store.rows).toHaveLength(2);
  });

  it('tells each client asked, once per request, and nobody of a refused ask (task 251.1; FR-228 AC-2)', async () => {
    const { ask, announcements } = build();
    await ask.execute({ ...administrator, relationshipIds: ['a', 'b'], terms });
    expect(announcements.changes.map((change) => [change.notice, change.clientOrganizationId])).toEqual([
      [MONITORING_NOTICE.REPORT_REQUESTED, 'client-a'],
      [MONITORING_NOTICE.REPORT_REQUESTED, 'client-b'],
    ]);

    const refused = build({ store: new FakeReportRequestStore([aReportRequest({ relationshipId: 'b' })]) });
    await expect(refused.ask.execute({ ...administrator, relationshipIds: ['a', 'b'], terms })).rejects.toBeInstanceOf(
      ReportRequestOpenError,
    );
    expect(refused.announcements.changes).toEqual([]);
  });

  it('refuses the whole ask where one client already has that year open (row (b))', async () => {
    const { ask, store } = build({ store: new FakeReportRequestStore([aReportRequest({ relationshipId: 'b' })]) });
    await expect(ask.execute({ ...administrator, relationshipIds: ['a', 'b'], terms })).rejects.toBeInstanceOf(ReportRequestOpenError);
    expect(store.rows).toHaveLength(1);
  });

  it('refuses a due date before today in Chișinău (OQ-12; AC-6), and admits today', async () => {
    const { ask } = build();
    const yesterday = { ...terms, dueDate: { date: '2026-12-06', timezone: 'Europe/Chisinau' } };
    await expect(ask.execute({ ...administrator, relationshipIds: ['a'], terms: yesterday })).rejects.toBeInstanceOf(
      ReportRequestDueBeforeTodayError,
    );
    const today = { ...terms, dueDate: { date: '2026-12-07', timezone: 'Europe/Chisinau' } };
    await expect(ask.execute({ ...administrator, relationshipIds: ['a'], terms: today })).resolves.toHaveLength(1);
  });

  it('asks only under access that is active today (row (c))', async () => {
    const { ask } = build();
    await expect(ask.execute({ ...administrator, relationshipIds: ['pending'], terms })).rejects.toBeInstanceOf(
      MonitorStateConflictError,
    );
    await expect(ask.execute({ ...administrator, relationshipIds: ['lapsed'], terms })).rejects.toBeInstanceOf(
      MonitorStateConflictError,
    );
  });

  it('answers an officer asking outside their assignment as it answers an unknown relationship (row (d))', async () => {
    const { ask } = build({ limits: new Map([[OFFICER, ['client-a']]]) });
    const officer = { accountId: OFFICER, role: MEMBERSHIP_ROLE.EDITOR };
    await expect(ask.execute({ ...officer, relationshipIds: ['b'], terms })).rejects.toBeInstanceOf(MonitorRelationshipNotFoundError);
    await expect(ask.execute({ ...officer, relationshipIds: ['a'], terms })).resolves.toHaveLength(1);
    await expect(ask.execute({ ...officer, relationshipIds: ['missing'], terms })).rejects.toBeInstanceOf(
      MonitorRelationshipNotFoundError,
    );
  });

  it('refuses an organization that is no monitor', async () => {
    const { ask } = build({ monitor: false });
    await expect(ask.execute({ ...administrator, relationshipIds: ['a'], terms })).rejects.toBeInstanceOf(InsufficientRoleError);
  });
});
