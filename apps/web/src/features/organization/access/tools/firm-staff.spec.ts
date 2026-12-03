import { describe, expect, it } from 'vitest';
import type { AdvisorRelationship } from '@easyesg/contracts';
import { FIRM_ARM, clientsOf, firmRegion, mayChooseClients } from './firm-staff';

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
    expect(region).toEqual({ arm: FIRM_ARM.UNREADABLE });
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
  });

  it('offers the control for a member and never for an administrator, whom no scope binds', () => {
    const region = firmRegion({ firm: true, staff: { clients: [], scopes: [] } });
    expect(mayChooseClients({ region, administrator: false })).toBe(true);
    expect(mayChooseClients({ region, administrator: true })).toBe(false);
  });
});
