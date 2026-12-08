import { FakeOrganizationStore, anOrganization } from '@api/modules/core/organization/testing/organization.fakes';
import { RELATIONSHIP_STATE } from '@api/modules/core/advisor/models/advisor-relationship.model';
import { InsufficientRoleError } from '@api/modules/identity/membership/errors/membership.errors';
import {
  MonitorExpiryBeforeTodayError,
  MonitorGrantInvalidError,
  MonitorRelationshipNotFoundError,
  MonitorStateConflictError,
} from '../errors/monitor.errors';
import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import {
  CLIENT_ID,
  FakeMonitoringAccessStore,
  FakeMonitoringAnnouncements,
  MONITOR_ID,
  aMonitoringAccess,
} from '../testing/monitor.fakes';
import { DeclineMonitoringRequest } from './decline-monitoring-request.use-case';
import { GrantMonitoringAccess } from './grant-monitoring-access.use-case';
import { RevokeMonitoringAccess } from './revoke-monitoring-access.use-case';

const ID = aMonitoringAccess().id;
// 12:00 in Chișinău on 3 December.
const NOW = new Date('2026-12-03T10:00:00.000Z');
const CHISINAU = 'Europe/Chisinau';

const grantWith = (
  store: FakeMonitoringAccessStore,
  announcements = new FakeMonitoringAnnouncements(),
  clientName = 'Brutăria Lina SRL',
) =>
  new GrantMonitoringAccess(
    store,
    new FakeOrganizationStore(anOrganization({ id: CLIENT_ID, name: clientName })),
    () => NOW,
    announcements,
  );

/** The change an act on the relationship tells the monitor (task 251.1; FR-228 behaviour 2). */
const toldOf = (notice: (typeof MONITORING_NOTICE)[keyof typeof MONITORING_NOTICE]) => ({
  notice,
  relationshipId: ID,
  monitorOrganizationId: MONITOR_ID,
  clientOrganizationId: CLIENT_ID,
  request: null,
  actorAccountId: null,
  note: null,
  daysRemaining: null,
});

describe('the client’s acts on a monitoring relationship (task 246.1; FR-218, FR-219)', () => {
  describe('grant', () => {
    it('activates a pending request read-only, with its last day and the client’s name copied, and no report (AC-1, AC-2)', async () => {
      const store = new FakeMonitoringAccessStore();
      const lastDay = { date: '2026-12-31', timezone: CHISINAU };
      const granted = await grantWith(store).execute({ relationshipId: ID, expiresOn: lastDay, organizationId: CLIENT_ID });
      expect(granted.state).toBe(RELATIONSHIP_STATE.ACTIVE);
      expect(granted.expiresOn).toEqual(lastDay);
      expect(store.grants).toEqual([{ id: ID, expiresOn: lastDay, clientName: 'Brutăria Lina SRL' }]);
    });

    it('grants with no end where no day is given', async () => {
      const store = new FakeMonitoringAccessStore();
      const granted = await grantWith(store).execute({ relationshipId: ID, expiresOn: null, organizationId: CLIENT_ID });
      expect(granted.expiresOn).toBeNull();
    });

    it('admits today as the last day, its zone’s today', async () => {
      const store = new FakeMonitoringAccessStore();
      await expect(
        grantWith(store).execute({ relationshipId: ID, expiresOn: { date: '2026-12-03', timezone: CHISINAU }, organizationId: CLIENT_ID }),
      ).resolves.toMatchObject({ state: RELATIONSHIP_STATE.ACTIVE });
    });

    it('refuses a last day before today and grants nothing', async () => {
      const store = new FakeMonitoringAccessStore();
      await expect(
        grantWith(store).execute({ relationshipId: ID, expiresOn: { date: '2026-12-02', timezone: CHISINAU }, organizationId: CLIENT_ID }),
      ).rejects.toBeInstanceOf(MonitorExpiryBeforeTodayError);
      expect(store.rows[0].state).toBe(RELATIONSHIP_STATE.PENDING);
    });

    it('refuses a day that is not one', async () => {
      const store = new FakeMonitoringAccessStore();
      await expect(
        grantWith(store).execute({ relationshipId: ID, expiresOn: { date: '2026-02-30', timezone: CHISINAU }, organizationId: CLIENT_ID }),
      ).rejects.toBeInstanceOf(MonitorGrantInvalidError);
    });

    it('refuses the monitor granting its own request as the wrong side (D-17)', async () => {
      const store = new FakeMonitoringAccessStore();
      await expect(
        grantWith(store).execute({ relationshipId: ID, expiresOn: null, organizationId: MONITOR_ID }),
      ).rejects.toBeInstanceOf(InsufficientRoleError);
      expect(store.rows[0].state).toBe(RELATIONSHIP_STATE.PENDING);
    });

    it('refuses a grant of a request no longer pending', async () => {
      const store = new FakeMonitoringAccessStore([aMonitoringAccess({ state: RELATIONSHIP_STATE.DECLINED })]);
      await expect(
        grantWith(store).execute({ relationshipId: ID, expiresOn: null, organizationId: CLIENT_ID }),
      ).rejects.toBeInstanceOf(MonitorStateConflictError);
    });

    it('answers an unknown relationship as not found', async () => {
      const store = new FakeMonitoringAccessStore([]);
      await expect(
        grantWith(store).execute({ relationshipId: ID, expiresOn: null, organizationId: CLIENT_ID }),
      ).rejects.toBeInstanceOf(MonitorRelationshipNotFoundError);
    });

    it('lets each of two monitors’ grants stand on its own (AC-4)', async () => {
      const second = aMonitoringAccess({ id: '00000000-0000-0000-0000-0000000000e2', monitorOrganizationId: '00000000-0000-0000-0000-0000000000b2' });
      const store = new FakeMonitoringAccessStore([aMonitoringAccess(), second]);
      await grantWith(store).execute({ relationshipId: ID, expiresOn: null, organizationId: CLIENT_ID });
      await grantWith(store).execute({ relationshipId: second.id, expiresOn: null, organizationId: CLIENT_ID });
      await new RevokeMonitoringAccess(store, new FakeMonitoringAnnouncements()).execute({ relationshipId: ID, organizationId: CLIENT_ID });
      expect(store.rows.map((row) => row.state)).toEqual([RELATIONSHIP_STATE.REVOKED, RELATIONSHIP_STATE.ACTIVE]);
    });
  });

  describe('what the monitor is told (task 251.1; FR-228 AC-3)', () => {
    it('announces a grant, a decline and a revocation, each once, on the act’s own store', async () => {
      const announcements = new FakeMonitoringAnnouncements();
      const pending = new FakeMonitoringAccessStore();
      await grantWith(pending, announcements).execute({ relationshipId: ID, expiresOn: null, organizationId: CLIENT_ID });
      await new RevokeMonitoringAccess(pending, announcements).execute({ relationshipId: ID, organizationId: CLIENT_ID });
      await new DeclineMonitoringRequest(new FakeMonitoringAccessStore(), announcements).execute({
        relationshipId: ID,
        reason: null,
        organizationId: CLIENT_ID,
      });
      expect(announcements.changes).toEqual([
        toldOf(MONITORING_NOTICE.GRANTED),
        toldOf(MONITORING_NOTICE.REVOKED),
        toldOf(MONITORING_NOTICE.DECLINED),
      ]);
    });

    it('tells nobody of a refused act', async () => {
      const announcements = new FakeMonitoringAnnouncements();
      const store = new FakeMonitoringAccessStore([aMonitoringAccess({ state: RELATIONSHIP_STATE.DECLINED })]);
      await expect(
        grantWith(store, announcements).execute({ relationshipId: ID, expiresOn: null, organizationId: CLIENT_ID }),
      ).rejects.toBeInstanceOf(MonitorStateConflictError);
      await expect(
        new RevokeMonitoringAccess(store, announcements).execute({ relationshipId: ID, organizationId: MONITOR_ID }),
      ).rejects.toBeInstanceOf(InsufficientRoleError);
      expect(announcements.changes).toEqual([]);
    });
  });

  describe('decline', () => {
    it('records the decline with its reason rather than deleting it (AC-3)', async () => {
      const store = new FakeMonitoringAccessStore();
      const declined = await new DeclineMonitoringRequest(store, new FakeMonitoringAnnouncements()).execute({
        relationshipId: ID,
        reason: 'We do not borrow from this bank.',
        organizationId: CLIENT_ID,
      });
      expect(declined).toMatchObject({ state: RELATIONSHIP_STATE.DECLINED, declineReason: 'We do not borrow from this bank.' });
      expect(store.rows).toHaveLength(1);
    });

    it('declines with no reason', async () => {
      const store = new FakeMonitoringAccessStore();
      await expect(
        new DeclineMonitoringRequest(store, new FakeMonitoringAnnouncements()).execute({ relationshipId: ID, reason: null, organizationId: CLIENT_ID }),
      ).resolves.toMatchObject({ state: RELATIONSHIP_STATE.DECLINED, declineReason: null });
    });

    it('refuses declining a granted relationship', async () => {
      const store = new FakeMonitoringAccessStore([aMonitoringAccess({ state: RELATIONSHIP_STATE.ACTIVE })]);
      await expect(
        new DeclineMonitoringRequest(store, new FakeMonitoringAnnouncements()).execute({ relationshipId: ID, reason: null, organizationId: CLIENT_ID }),
      ).rejects.toBeInstanceOf(MonitorStateConflictError);
    });
  });

  describe('revoke', () => {
    it('moves active access to revoked (FR-219 AC-1)', async () => {
      const store = new FakeMonitoringAccessStore([aMonitoringAccess({ state: RELATIONSHIP_STATE.ACTIVE })]);
      await expect(
        new RevokeMonitoringAccess(store, new FakeMonitoringAnnouncements()).execute({ relationshipId: ID, organizationId: CLIENT_ID }),
      ).resolves.toMatchObject({ state: RELATIONSHIP_STATE.REVOKED });
    });

    it('refuses revoking a request never granted', async () => {
      const store = new FakeMonitoringAccessStore();
      await expect(
        new RevokeMonitoringAccess(store, new FakeMonitoringAnnouncements()).execute({ relationshipId: ID, organizationId: CLIENT_ID }),
      ).rejects.toBeInstanceOf(MonitorStateConflictError);
    });

    it('refuses the monitor revoking as the client', async () => {
      const store = new FakeMonitoringAccessStore([aMonitoringAccess({ state: RELATIONSHIP_STATE.ACTIVE })]);
      await expect(
        new RevokeMonitoringAccess(store, new FakeMonitoringAnnouncements()).execute({ relationshipId: ID, organizationId: MONITOR_ID }),
      ).rejects.toBeInstanceOf(InsufficientRoleError);
    });
  });
});
