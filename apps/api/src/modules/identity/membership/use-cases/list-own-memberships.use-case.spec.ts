import type { AdvisorEntryPaths } from '@api/modules/core/advisor/interfaces/advisor-entry-paths.interface';
import type { AdvisorClientPath } from '@api/modules/core/advisor/models/advisor-entry.model';
import type { MonitorEntryPaths } from '@api/modules/core/monitor/interfaces/monitor-entry-paths.interface';
import type { MonitorClientPath } from '@api/modules/core/monitor/models/monitor-entry.model';
import { ACTING_ROLE, MEMBERSHIP_ROLE, type AccountMembership } from '../models/membership.model';
import type { AccountMembershipStore } from '../interfaces/account-membership-store.interface';
import { ListOwnMemberships as ListOwnMembershipsUseCase } from './list-own-memberships.use-case';

/**
 * The `active` marker's three states (task 30.1), as a unit spec rather than as a browser journey.
 *
 * Two of the three are only reachable over HTTP by contriving a session — an account with several
 * memberships and no stated preference, and one whose preference names an organization it has been
 * removed from — which is exactly why `selectActiveMembership` was extracted as a pure function in
 * task 25.3 and why the projection over it belongs here.
 */
const membership = (organizationId: string, organizationName: string): AccountMembership => ({
  membershipId: `membership-${organizationId}`,
  organizationId,
  organizationName,
  organizationType: 'direct_sme',
  role: MEMBERSHIP_ROLE.EDITOR,
  joinedAt: new Date('2026-08-01T00:00:00.000Z'),
});

const ALPHA = membership('org-a', 'Alpha SRL');
const BETA = membership('org-b', 'Beta SRL');

const storeReturning = (memberships: AccountMembership[]): AccountMembershipStore => ({
  listForAccount: () => Promise.resolve(memberships),
});

const NOW = new Date('2026-12-03T10:00:00.000Z');

/** The paths a person's firms reach, recording whether they were asked for at all. */
class FakePaths implements AdvisorEntryPaths {
  asked = 0;
  constructor(private readonly paths: readonly AdvisorClientPath[] = []) {}
  pathsInto(): Promise<never[]> {
    return Promise.resolve([]);
  }
  clientPaths(): Promise<readonly AdvisorClientPath[]> {
    this.asked += 1;
    return Promise.resolve(this.paths);
  }
}

/** The paths a person's monitors reach, recording whether they were asked for at all. */
class FakeMonitorPaths implements MonitorEntryPaths {
  asked = 0;
  constructor(private readonly paths: readonly MonitorClientPath[] = []) {}
  pathsInto(): Promise<never[]> {
    return Promise.resolve([]);
  }
  clientPaths(): Promise<readonly MonitorClientPath[]> {
    this.asked += 1;
    return Promise.resolve(this.paths);
  }
}

/** The use case over a store and, where given, the paths through a firm. */
class ListOwnMemberships extends ListOwnMembershipsUseCase {
  constructor(
    store: AccountMembershipStore,
    paths: AdvisorEntryPaths = new FakePaths(),
    monitorPaths: MonitorEntryPaths = new FakeMonitorPaths(),
  ) {
    super(store, paths, monitorPaths, () => NOW);
  }
}

const FIRM: AccountMembership = { ...membership('firm-1', 'Contabil Plus'), organizationType: 'advisor', role: MEMBERSHIP_ROLE.VIEWER };
const clientPath = (overrides: Partial<AdvisorClientPath> = {}): AdvisorClientPath => ({
  relationshipId: 'relationship-1',
  clientOrganizationId: 'client-1',
  clientName: 'Brutăria Lina',
  firmOrganizationId: 'firm-1',
  firmName: 'Contabil Plus',
  firmRole: MEMBERSHIP_ROLE.VIEWER,
  inStaffScope: true,
  relationship: { state: 'active', entityScope: ['e1'], expiresOn: null, stateChangedAt: new Date('2026-11-01T09:00:00.000Z'), clientName: 'Brutăria Lina' },
  ...overrides,
});

describe('ListOwnMemberships (FR-12, UC-16 view half)', () => {
  it('marks the organization the request resolved to, and only that one', async () => {
    const result = await new ListOwnMemberships(storeReturning([ALPHA, BETA])).execute({
      accountId: 'account-1',
      activeOrganizationId: 'org-b',
    });

    expect(result.map((entry) => [entry.organizationId, entry.active])).toEqual([
      ['org-a', false],
      ['org-b', true],
    ]);
  });

  // The state the switcher exists to resolve: UX-2 makes the choice deliberate, so
  // `selectActiveMembership` answers null and the honest projection marks nothing.
  it('marks nothing when several memberships are held and none is active', async () => {
    const result = await new ListOwnMemberships(storeReturning([ALPHA, BETA])).execute({
      accountId: 'account-1',
      activeOrganizationId: null,
    });

    expect(result.every((entry) => !entry.active)).toBe(true);
  });

  // Reachable through FR-59: the session still names an organization the account was removed from.
  // The guard degrades that to "no preference" rather than to the first membership, so no row here
  // may be promoted either — landing someone in a DIFFERENT tenant is the failure being avoided.
  it('marks nothing when the resolved organization is not among the memberships', async () => {
    const result = await new ListOwnMemberships(storeReturning([ALPHA, BETA])).execute({
      accountId: 'account-1',
      activeOrganizationId: 'org-gone',
    });

    expect(result.every((entry) => !entry.active)).toBe(true);
  });

  it('carries the store’s order and every field through untouched', async () => {
    const [entry] = await new ListOwnMemberships(storeReturning([ALPHA])).execute({
      accountId: 'account-1',
      activeOrganizationId: 'org-a',
    });

    expect(entry).toEqual({ ...ALPHA, active: true, firms: [] });
  });

  it('answers an empty list for an account belonging to nothing', async () => {
    await expect(
      new ListOwnMemberships(storeReturning([])).execute({
        accountId: 'account-1',
        activeOrganizationId: null,
      }),
    ).resolves.toEqual([]);
  });

  describe('the clients entered through a firm (task 118.2)', () => {
    it('lists a client the person may enter after the memberships, through its firm, with the carried role', async () => {
      const result = await new ListOwnMemberships(storeReturning([FIRM]), new FakePaths([clientPath()])).execute({
        accountId: 'account-1',
        activeOrganizationId: 'client-1',
      });

      expect(result).toEqual([
        { ...FIRM, active: false, firms: [] },
        {
          membershipId: 'relationship-1',
          organizationId: 'client-1',
          organizationName: 'Brutăria Lina',
          organizationType: null,
          role: MEMBERSHIP_ROLE.VIEWER,
          joinedAt: new Date('2026-11-01T09:00:00.000Z'),
          active: true,
          firms: [{ organizationId: 'firm-1', organizationName: 'Contabil Plus' }],
        },
      ]);
    });

    it('leaves out a client the entry refuses', async () => {
      const paths = new FakePaths([clientPath({ inStaffScope: false })]);
      const result = await new ListOwnMemberships(storeReturning([FIRM]), paths).execute({
        accountId: 'account-1',
        activeOrganizationId: null,
      });
      expect(result.map((entry) => entry.organizationId)).toEqual(['firm-1']);
    });

    it('lists a client the person is also a member of once, as the membership', async () => {
      const client = { ...membership('client-1', 'Brutăria Lina'), role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR };
      const result = await new ListOwnMemberships(storeReturning([client, FIRM]), new FakePaths([clientPath()])).execute({
        accountId: 'account-1',
        activeOrganizationId: null,
      });
      expect(result.map((entry) => [entry.organizationId, entry.role])).toEqual([
        ['client-1', MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR],
        ['firm-1', MEMBERSHIP_ROLE.VIEWER],
      ]);
    });

    it('asks for no path where no membership is a firm’s', async () => {
      const paths = new FakePaths([clientPath()]);
      await new ListOwnMemberships(storeReturning([ALPHA]), paths).execute({ accountId: 'account-1', activeOrganizationId: null });
      expect(paths.asked).toBe(0);
    });
  });

  describe('the clients read through a monitor (task 248.1)', () => {
    const BANK: AccountMembership = { ...membership('bank-1', 'Banca Verde'), organizationType: 'monitor', role: MEMBERSHIP_ROLE.VIEWER };
    const monitorPath = (overrides: Partial<MonitorClientPath> = {}): MonitorClientPath => ({
      relationshipId: 'relationship-9',
      clientOrganizationId: 'client-1',
      monitorOrganizationId: 'bank-1',
      monitorName: 'Banca Verde',
      monitorRole: MEMBERSHIP_ROLE.VIEWER,
      inAssignment: true,
      relationship: { state: 'active', expiresOn: null, stateChangedAt: new Date('2026-11-02T09:00:00.000Z'), clientName: 'Brutăria Lina' },
      namedReportIds: ['report-2026'],
      ...overrides,
    });

    it('lists a client the person may read in the monitor role, naming the monitor', async () => {
      const result = await new ListOwnMemberships(storeReturning([BANK]), new FakePaths(), new FakeMonitorPaths([monitorPath()])).execute({
        accountId: 'account-1',
        activeOrganizationId: 'client-1',
      });

      expect(result[1]).toEqual({
        membershipId: 'relationship-9',
        organizationId: 'client-1',
        organizationName: 'Brutăria Lina',
        organizationType: null,
        role: ACTING_ROLE.MONITOR,
        joinedAt: new Date('2026-11-02T09:00:00.000Z'),
        active: true,
        firms: [{ organizationId: 'bank-1', organizationName: 'Banca Verde' }],
      });
    });

    it('leaves out a client that names no report, or lies outside the officer’s assignment', async () => {
      const paths = new FakeMonitorPaths([
        monitorPath({ namedReportIds: [] }),
        monitorPath({ clientOrganizationId: 'client-2', inAssignment: false }),
      ]);
      const result = await new ListOwnMemberships(storeReturning([BANK]), new FakePaths(), paths).execute({
        accountId: 'account-1',
        activeOrganizationId: null,
      });
      expect(result.map((entry) => entry.organizationId)).toEqual(['bank-1']);
    });

    it('lists a client the person is also a member of once, as the membership', async () => {
      const client = membership('client-1', 'Brutăria Lina');
      const result = await new ListOwnMemberships(storeReturning([client, BANK]), new FakePaths(), new FakeMonitorPaths([monitorPath()])).execute({
        accountId: 'account-1',
        activeOrganizationId: null,
      });
      expect(result.map((entry) => [entry.organizationId, entry.role])).toEqual([
        ['client-1', MEMBERSHIP_ROLE.EDITOR],
        ['bank-1', MEMBERSHIP_ROLE.VIEWER],
      ]);
    });

    it('asks for no monitor path where no membership is a monitor’s', async () => {
      const paths = new FakeMonitorPaths([monitorPath()]);
      await new ListOwnMemberships(storeReturning([ALPHA]), new FakePaths(), paths).execute({ accountId: 'account-1', activeOrganizationId: null });
      expect(paths.asked).toBe(0);
    });
  });
});
