import { describe, expect, it } from 'vitest';
import type { AdvisorRelationship, MonitorRelationship } from '@easyesg/contracts';
import { FIRM_ARM, clientsOf, firmRegion, followsEveryClient, mayChooseClients, monitorRegion } from './firm-staff';

const relationship = (overrides: Partial<AdvisorRelationship>): AdvisorRelationship => ({
  id: 'r1',
  firmOrganizationId: 'firm',
  clientOrganizationId: 'c1',
  clientName: 'Brutăria Lina',
  state: 'active',
  entityScope: [],
  expiresOn: null,
  declineReason: null,
  requestedAt: 0,
  stateChangedAt: 0,
  ...overrides,
});

describe('S-16’s firm half (task 116.6)', () => {
  it('draws nothing for an organization that reports for itself, whatever was read', () => {
    expect(firmRegion({ firm: false, staff: { clients: [], scopes: [] } })).toEqual({ arm: FIRM_ARM.NOT_FIRM });
  });

  it('says a firm whose clients could not be read is unreadable, and offers the control on no row', () => {
    const region = firmRegion({ firm: true, staff: null });
    expect(region).toEqual({ arm: FIRM_ARM.UNREADABLE, follower: 'advisor' });
    expect(mayChooseClients({ region, administrator: false })).toBe(false);
  });

  it('names a member’s open clients in the firm’s order, none by default, and marks one still waiting', () => {
    const region = firmRegion({
      firm: true,
      staff: {
        clients: [
          relationship({ clientOrganizationId: 'c1', clientName: 'Brutăria Lina' }),
          relationship({ clientOrganizationId: 'c2', clientName: 'Vinăria Nord', state: 'pending' }),
        ],
        scopes: [{ accountId: 'ana', clientOrganizationIds: ['c2', 'c1', 'closed'] }],
      },
    });
    expect(clientsOf({ region, accountId: 'ana' })).toEqual([
      { id: 'c1', name: 'Brutăria Lina', waiting: false },
      { id: 'c2', name: 'Vinăria Nord', waiting: true },
    ]);
    expect(clientsOf({ region, accountId: 'ion' })).toEqual([]);
    // A firm's default is none, never every client.
    expect(followsEveryClient({ region, accountId: 'ion' })).toBe(false);
  });

  it('offers the control for a member and never for an administrator, whom no scope binds', () => {
    const region = firmRegion({ firm: true, staff: { clients: [], scopes: [] } });
    expect(mayChooseClients({ region, administrator: false })).toBe(true);
    expect(mayChooseClients({ region, administrator: true })).toBe(false);
  });
});

const followed = (overrides: Partial<MonitorRelationship>): MonitorRelationship => ({
  id: 'm1',
  clientOrganizationId: 'c1',
  clientName: 'Brutăria Lina',
  invitedEmail: null,
  state: 'active',
  expiresOn: null,
  requestedAt: 0,
  stateChangedAt: 0,
  ...overrides,
});

describe('S-16’s officer half (task 245.3; FR-214)', () => {
  const region = monitorRegion({
    staff: {
      clients: [
        followed({ clientOrganizationId: 'c1', clientName: 'Brutăria Lina' }),
        followed({ clientOrganizationId: 'c2', clientName: 'Vinăria Nord', state: 'pending' }),
        // A request still waiting for its company names none, so no officer can be assigned it (row (8)).
        followed({ clientOrganizationId: null, clientName: 'Moara Nouă', state: 'pending', invitedEmail: 'a@moara.md' }),
        followed({ clientOrganizationId: 'c3', clientName: 'Lactate Sud', state: 'ended' }),
      ],
      limits: [
        { accountId: 'ana', clientOrganizationIds: ['c2'] },
        { accountId: 'dan', clientOrganizationIds: [] },
        { accountId: 'eva', clientOrganizationIds: null },
      ],
    },
  });

  it('offers the open clients that name an organization, a pending one marked waiting', () => {
    expect(region.arm === FIRM_ARM.READY && region.clients).toEqual([
      { id: 'c1', name: 'Brutăria Lina', waiting: false },
      { id: 'c2', name: 'Vinăria Nord', waiting: true },
    ]);
  });

  it('lets an officer no limit names follow every client, the opposite of a firm’s default', () => {
    expect(followsEveryClient({ region, accountId: 'ion' })).toBe(true);
    // Listed with no limit is the same as not listed.
    expect(followsEveryClient({ region, accountId: 'eva' })).toBe(true);
  });

  it('names a limited officer’s clients, and none for an empty limit', () => {
    expect(followsEveryClient({ region, accountId: 'ana' })).toBe(false);
    expect(clientsOf({ region, accountId: 'ana' })).toEqual([{ id: 'c2', name: 'Vinăria Nord', waiting: true }]);
    expect(followsEveryClient({ region, accountId: 'dan' })).toBe(false);
    expect(clientsOf({ region, accountId: 'dan' })).toEqual([]);
  });

  it('says a monitor whose clients could not be read is unreadable, and follows no one by default there', () => {
    const unread = monitorRegion({ staff: null });
    expect(unread).toEqual({ arm: FIRM_ARM.UNREADABLE, follower: 'monitor' });
    expect(followsEveryClient({ region: unread, accountId: 'ion' })).toBe(false);
    expect(mayChooseClients({ region: unread, administrator: false })).toBe(false);
  });
});
