import {
  MEMBERSHIP_ROLE,
  ORGANIZATION_TYPE,
  RELATIONSHIP_STATE,
  type AccountMembership,
  type MonitorRelationship,
} from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { MONITOR_ENDING, isWaiting, monitorEnding } from './monitor-roster';

/** S-44's own rules (task 245.3): a waiting request, and the Administrator's one act. */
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

describe('monitorEnding (S-44; FR-217)', () => {
  it('lets the Administrator end an active relationship and withdraw a pending request, waiting or not', () => {
    expect(monitorEnding({ entry: entry(), membership: administrator })).toBe(MONITOR_ENDING.END);
    expect(monitorEnding({ entry: entry({ state: RELATIONSHIP_STATE.PENDING }), membership: administrator })).toBe(MONITOR_ENDING.WITHDRAW);
    expect(
      monitorEnding({
        entry: entry({ clientOrganizationId: null, state: RELATIONSHIP_STATE.PENDING }),
        membership: administrator,
      }),
    ).toBe(MONITOR_ENDING.WITHDRAW);
  });

  it('offers an officer nothing, adding and ending being the Administrator’s', () => {
    expect(monitorEnding({ entry: entry(), membership: officer })).toBeNull();
    expect(monitorEnding({ entry: entry({ state: RELATIONSHIP_STATE.PENDING }), membership: officer })).toBeNull();
  });

  it.each([RELATIONSHIP_STATE.REVOKED, RELATIONSHIP_STATE.EXPIRED, RELATIONSHIP_STATE.DECLINED, RELATIONSHIP_STATE.ENDED])(
    'offers nothing on a %s record',
    (state) => {
      expect(monitorEnding({ entry: entry({ state }), membership: administrator })).toBeNull();
    },
  );
});
