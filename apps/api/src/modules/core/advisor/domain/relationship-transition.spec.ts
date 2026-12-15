import { RELATIONSHIP_TRANSITIONS, actRefusal, sideOf } from './relationship-transition';

describe('the relationship’s transitions (182/140)', () => {
  it('gives the client the grant, the change, the decline and the revocation, the firm the ending, the system the expiry', () => {
    expect(RELATIONSHIP_TRANSITIONS).toEqual({
      grant: { side: 'client', from: ['pending'], to: 'active' },
      change: { side: 'client', from: ['active'], to: 'active' },
      decline: { side: 'client', from: ['pending'], to: 'declined' },
      revoke: { side: 'client', from: ['active'], to: 'revoked' },
      end: { side: 'firm', from: ['pending', 'active'], to: 'ended' },
      expire: { side: 'system', from: ['active'], to: 'expired' },
    });
  });

  it('reads the bound organization’s side from the row', () => {
    const relationship = { firmOrganizationId: 'firm', clientOrganizationId: 'client' };
    expect(sideOf({ relationship, organizationId: 'firm' })).toBe('firm');
    expect(sideOf({ relationship, organizationId: 'client' })).toBe('client');
    expect(sideOf({ relationship, organizationId: 'stranger' })).toBeNull();
  });

  it('refuses the wrong side before the state, and the state before nothing', () => {
    const pending = { firmOrganizationId: 'firm', clientOrganizationId: 'client', state: 'pending' as const };
    expect(actRefusal({ relationship: pending, act: 'grant', organizationId: 'firm' })).toBe('wrong_side');
    expect(actRefusal({ relationship: pending, act: 'grant', organizationId: 'client' })).toBeNull();
    expect(actRefusal({ relationship: pending, act: 'revoke', organizationId: 'client' })).toBe('state');
    expect(actRefusal({ relationship: pending, act: 'change', organizationId: 'client' })).toBe('state');
    expect(
      actRefusal({ relationship: { ...pending, state: 'active' }, act: 'change', organizationId: 'firm' }),
    ).toBe('wrong_side');
    expect(
      actRefusal({ relationship: { ...pending, state: 'active' }, act: 'change', organizationId: 'client' }),
    ).toBeNull();
    expect(actRefusal({ relationship: pending, act: 'end', organizationId: 'firm' })).toBeNull();
    expect(actRefusal({ relationship: pending, act: 'end', organizationId: 'client' })).toBe('wrong_side');
    expect(
      actRefusal({ relationship: { ...pending, state: 'declined' }, act: 'end', organizationId: 'firm' }),
    ).toBe('state');
  });
});
