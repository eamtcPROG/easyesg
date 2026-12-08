import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import { FakeAdvisorClientDirectory } from '@api/modules/core/advisor/testing/advisor.fakes';
import { FakeOrganizationStore, anOrganization } from '@api/modules/core/organization/testing/organization.fakes';
import { InsufficientRoleError } from '@api/modules/identity/membership/errors/membership.errors';
import {
  MonitorInvitationCapError,
  MonitorRelationshipOpenError,
  MonitorRequestThrottledError,
  MonitorRequestsUnavailableError,
} from '../errors/monitor.errors';
import {
  CLIENT_ID,
  FakeMonitorInvitations,
  FakeMonitoringAnnouncements,
  FakeMonitorRequestLimits,
  FakeMonitorRequestStore,
  MONITOR_ID,
  type ExistingRequest,
} from '../testing/monitor.fakes';
import { RequestMonitorAccess } from './request-monitor-access.use-case';

/** UC-218 (FR-215; §12.5.6's task-245 row (1) … (5)). No database, no container. */
describe('RequestMonitorAccess (UC-218)', () => {
  const now = new Date('2026-12-07T09:00:00.000Z');
  const EMAIL = 'ana@cascaval.md';
  const command = { name: 'Fabrica de Cașcaval', email: EMAIL, locale: 'ro' as const };
  const cascaval = { organizationId: CLIENT_ID, name: 'FABRICA  de cascaval', type: 'direct_sme' };

  const build = (
    options: {
      readonly candidates?: readonly { organizationId: string; name: string; type: string }[];
      readonly existing?: ExistingRequest[];
      readonly sentToday?: number;
      readonly limits?: FakeMonitorRequestLimits;
      readonly monitorType?: string;
    } = {},
  ) => {
    const store = new FakeMonitorRequestStore(options.existing ?? [], options.sentToday ?? 0);
    const invitations = new FakeMonitorInvitations();
    const announcements = new FakeMonitoringAnnouncements();
    const useCase = new RequestMonitorAccess(
      new FakeOrganizationStore(anOrganization({ id: MONITOR_ID, name: 'Banca Verde', type: options.monitorType ?? 'monitor' })),
      new FakeAdvisorClientDirectory({ [EMAIL]: options.candidates ?? [cascaval] }),
      store,
      options.limits ?? new FakeMonitorRequestLimits(),
      invitations,
      () => now,
      announcements,
    );
    return { store, invitations, announcements, useCase };
  };

  it('creates a pending relationship where the name and the address both match, and says it reached a client', async () => {
    const { store, invitations, useCase } = build();

    await expect(useCase.execute(command)).resolves.toBe('requested');

    expect(store.locked).toBe(true);
    // The organization's own name is the one copied, not the typed one: the folding only judges the match.
    expect(store.pending).toEqual([{ clientOrganizationId: CLIENT_ID, clientName: 'FABRICA  de cascaval' }]);
    expect(store.waiting).toEqual([]);
    expect(invitations.sent).toEqual([]);
  });

  it('tells the client’s Administrators of each request created, and of a waiting one nothing (task 251.1; FR-228 AC-2)', async () => {
    const matched = build();
    await matched.useCase.execute(command);
    expect(matched.announcements.changes).toEqual([
      {
        notice: MONITORING_NOTICE.ACCESS_REQUESTED,
        relationshipId: `relationship-${CLIENT_ID}`,
        monitorOrganizationId: MONITOR_ID,
        clientOrganizationId: CLIENT_ID,
        request: null,
        actorAccountId: null,
        note: null,
        daysRemaining: null,
      },
    ]);

    const waiting = build({ candidates: [] });
    await waiting.useCase.execute(command);
    expect(waiting.announcements.changes).toEqual([]);
  });

  it('waits and invites the address where the address administers an organization of another name', async () => {
    const { store, invitations, useCase } = build({
      candidates: [{ organizationId: CLIENT_ID, name: 'Lactate Ștefănești', type: 'direct_sme' }],
    });

    await expect(useCase.execute(command)).resolves.toBe('invited');

    expect(store.pending).toEqual([]);
    expect(store.waiting).toEqual([{ email: EMAIL, clientName: 'Fabrica de Cașcaval', nameKey: 'fabrica de cascaval' }]);
    expect(invitations.sent).toEqual([
      {
        relationshipId: 'waiting-1',
        monitorName: 'Banca Verde',
        clientName: 'Fabrica de Cașcaval',
        email: EMAIL,
        locale: 'ro',
      },
    ]);
  });

  it('waits where the matching organization holds no reports — a firm or a monitor is nobody’s client', async () => {
    const { store, useCase } = build({ candidates: [{ ...cascaval, type: 'advisor' }] });

    await expect(useCase.execute(command)).resolves.toBe('invited');
    expect(store.pending).toEqual([]);
  });

  it('waits where the address names nothing at all', async () => {
    const { store, useCase } = build({ candidates: [] });

    await expect(useCase.execute(command)).resolves.toBe('invited');
    expect(store.waiting).toHaveLength(1);
  });

  it('refuses a client the monitor already has an open relationship with (409), creating nothing', async () => {
    const { store, useCase } = build({
      existing: [{ clientOrganizationId: CLIENT_ID, email: null, createdAt: new Date('2026-11-01'), open: true }],
    });

    await expect(useCase.execute(command)).rejects.toBeInstanceOf(MonitorRelationshipOpenError);
    expect(store.pending).toEqual([]);
  });

  it('refuses the same client within the window since the last request, whatever became of it (429)', async () => {
    const { useCase } = build({
      existing: [{ clientOrganizationId: CLIENT_ID, email: null, createdAt: new Date('2026-12-07T00:00:00Z'), open: false }],
    });

    await expect(useCase.execute(command)).rejects.toBeInstanceOf(MonitorRequestThrottledError);
  });

  it('asks again once the window has passed', async () => {
    const { store, useCase } = build({
      existing: [{ clientOrganizationId: CLIENT_ID, email: null, createdAt: new Date('2026-12-06T08:59:59Z'), open: false }],
    });

    await expect(useCase.execute(command)).resolves.toBe('requested');
    expect(store.pending).toHaveLength(1);
  });

  it('refuses a second waiting request to one address, in any case (409)', async () => {
    const { invitations, useCase } = build({
      candidates: [],
      existing: [{ clientOrganizationId: null, email: 'ANA@cascaval.md', createdAt: new Date('2026-11-01'), open: true }],
    });

    await expect(useCase.execute(command)).rejects.toBeInstanceOf(MonitorRelationshipOpenError);
    expect(invitations.sent).toEqual([]);
  });

  it('throttles the address while the request waits, keyed by the address (429)', async () => {
    const { useCase } = build({
      candidates: [],
      existing: [{ clientOrganizationId: null, email: EMAIL, createdAt: new Date('2026-12-07T08:00:00Z'), open: false }],
    });

    await expect(useCase.execute(command)).rejects.toBeInstanceOf(MonitorRequestThrottledError);
  });

  it('refuses an invitation past the day’s cap (429), creating nothing and mailing nobody', async () => {
    const { store, invitations, useCase } = build({ candidates: [], sentToday: 20 });

    await expect(useCase.execute(command)).rejects.toBeInstanceOf(MonitorInvitationCapError);
    expect(store.waiting).toEqual([]);
    expect(invitations.sent).toEqual([]);
  });

  it('does not count a matched request against the invitation cap', async () => {
    const { useCase } = build({ sentToday: 20 });

    await expect(useCase.execute(command)).resolves.toBe('requested');
  });

  it.each([
    ['the throttle', new FakeMonitorRequestLimits(null, 20)],
    ['the cap', new FakeMonitorRequestLimits(3_600_000, null)],
  ])('fails closed where %s cannot be read', async (_, limits) => {
    const { store, useCase } = build({ limits });

    await expect(useCase.execute(command)).rejects.toBeInstanceOf(MonitorRequestsUnavailableError);
    expect(store.locked).toBe(false);
  });

  it('refuses an organization that is not a monitor (403)', async () => {
    const { useCase } = build({ monitorType: 'advisor' });

    await expect(useCase.execute(command)).rejects.toBeInstanceOf(InsufficientRoleError);
  });

  it('never names the monitor as its own client', async () => {
    const { store, useCase } = build({ candidates: [{ ...cascaval, organizationId: MONITOR_ID, type: 'direct_sme' }] });

    await expect(useCase.execute(command)).resolves.toBe('invited');
    expect(store.pending).toEqual([]);
  });
});
