import {
  MEMBERSHIP_ROLE,
  ORGANIZATION_TYPE,
  RELATIONSHIP_STATE,
  type AccountMembership,
  type MonitorRelationship,
} from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { MONITOR_ROW_ACT, isWaiting, monitorRosterRows } from './monitor-roster';

/** S-44's own rules (task 245.3): a waiting request, and the act each row offers the Administrator. */
const entry = (over: Partial<MonitorRelationship> = {}): MonitorRelationship => ({
  id: 'rel-1',
  clientOrganizationId: 'client-1',
  clientName: 'Brutăria Lina SRL',
  invitedEmail: null,
  state: RELATIONSHIP_STATE.ACTIVE,
  expiresOn: null,
  requestedAt: 1,
  stateChangedAt: 2,
  ...over,
});

const administrator: AccountMembership = {
  id: 'membership-1',
  organizationId: 'monitor-1',
  organizationName: 'Banca de Dezvoltare',
  organizationType: ORGANIZATION_TYPE.MONITOR,
  role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
  joinedAt: 1,
  active: true,
  firms: [],
};
const officer: AccountMembership = { ...administrator, role: MEMBERSHIP_ROLE.EDITOR };

describe('isWaiting (S-44; FR-216 AC-4)', () => {
  it('reads a request that names no organization as waiting, and one that names it as not', () => {
    expect(isWaiting(entry({ clientOrganizationId: null, invitedEmail: 'ana@lina.md', state: RELATIONSHIP_STATE.PENDING }))).toBe(true);
    expect(isWaiting(entry({ state: RELATIONSHIP_STATE.PENDING }))).toBe(false);
  });
});

describe('monitorRosterRows (S-44; FR-215, FR-217)', () => {
  const acts = (entries: readonly MonitorRelationship[], membership: AccountMembership | null = administrator) =>
    monitorRosterRows({ entries, membership }).map((row) => row.act);

  it('lets the Administrator end an active relationship and withdraw a pending request, waiting or not', () => {
    expect(
      acts([
        entry(),
        entry({ id: 'rel-2', clientOrganizationId: 'client-2', state: RELATIONSHIP_STATE.PENDING }),
        entry({ id: 'rel-3', clientOrganizationId: null, clientName: 'Moara SRL', state: RELATIONSHIP_STATE.PENDING }),
      ]),
    ).toEqual([MONITOR_ROW_ACT.END, MONITOR_ROW_ACT.WITHDRAW, MONITOR_ROW_ACT.WITHDRAW]);
  });

  it.each([RELATIONSHIP_STATE.REVOKED, RELATIONSHIP_STATE.EXPIRED, RELATIONSHIP_STATE.DECLINED, RELATIONSHIP_STATE.ENDED])(
    'offers to ask again on a %s record, and nothing where that company has a live one',
    (state) => {
      const closed = entry({ id: 'closed', state });
      expect(acts([closed])).toEqual([MONITOR_ROW_ACT.ASK_AGAIN]);
      expect(acts([entry(), closed])).toEqual([MONITOR_ROW_ACT.END, null]);
    },
  );

  it('offers an officer nothing, adding and ending being the Administrator’s', () => {
    const roster = [
      entry(),
      entry({ id: 'rel-2', clientOrganizationId: 'client-2', state: RELATIONSHIP_STATE.PENDING }),
      entry({ id: 'rel-3', clientOrganizationId: 'client-3', state: RELATIONSHIP_STATE.ENDED }),
    ];
    expect(acts(roster, officer)).toEqual([null, null, null]);
    expect(acts(roster, null)).toEqual([null, null, null]);
  });
});
