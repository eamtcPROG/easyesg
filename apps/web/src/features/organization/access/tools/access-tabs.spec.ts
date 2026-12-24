import { MEMBERSHIP_ROLE, ORGANIZATION_TYPE, type AccountMembership } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { ACCESS_TAB, ACCESS_TAB_HREF, accessTabOf, accessTabsFor } from './access-tabs';

const membership = (organizationType: string): AccountMembership => ({
  id: 'm-1',
  organizationId: 'o-1',
  organizationName: 'Brutăria Lina',
  organizationType,
  role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
  joinedAt: 0,
  active: true,
  firms: [],
});

describe('S-16’s views (task 289)', () => {
  it('gives a company all four, in the row’s order', () => {
    expect(accessTabsFor(membership(ORGANIZATION_TYPE.DIRECT_SME))).toEqual(['people', 'advisors', 'monitoring', 'support']);
  });

  it('gives a firm and a monitoring organization, nobody’s clients, the two that are theirs', () => {
    for (const type of [ORGANIZATION_TYPE.ADVISOR, ORGANIZATION_TYPE.MONITOR]) {
      expect(accessTabsFor(membership(type))).toEqual(['people', 'support']);
    }
  });

  it('reads the view from its own address, and none from a page beneath one', () => {
    for (const tab of Object.values(ACCESS_TAB)) expect(accessTabOf(ACCESS_TAB_HREF[tab])).toBe(tab);
    expect(accessTabOf('/organization/users/advisors/r-1')).toBeNull();
    expect(accessTabOf('/organization')).toBeNull();
  });
});
