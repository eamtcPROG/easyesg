import {
  ACTING_ROLE,
  MEMBERSHIP_ROLE,
  ORGANIZATION_TYPE,
  type AccountMembership,
} from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import {
  administersMonitor,
  isFirm,
  isMonitor,
  mayAdminister,
  mayReadReportRecord,
  mayWrite,
  organizationTypeOf,
  readsThroughMonitor,
} from './membership';

/** What the membership a request acts through lets the app draw — the api refuses what it must whatever these answer. */
const membership = (over: Partial<AccountMembership> = {}): AccountMembership => ({
  id: 'membership-1',
  organizationId: 'organization-1',
  organizationName: 'Moara Nouă',
  organizationType: ORGANIZATION_TYPE.DIRECT_SME,
  role: MEMBERSHIP_ROLE.EDITOR,
  joinedAt: 1,
  active: true,
  firms: [],
  ...over,
});

describe('what each role may do', () => {
  it.each([
    { role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR, write: true, administer: true, record: true, through: false },
    { role: MEMBERSHIP_ROLE.EDITOR, write: true, administer: false, record: true, through: false },
    { role: MEMBERSHIP_ROLE.VIEWER, write: false, administer: false, record: false, through: false },
    // A monitor's officer inside a client: reads the named report's record, and writes nothing.
    { role: ACTING_ROLE.MONITOR, write: false, administer: false, record: true, through: true },
  ])('$role', ({ role, write, administer, record, through }) => {
    const held = membership({ role });
    expect(mayWrite(held)).toBe(write);
    expect(mayAdminister(held)).toBe(administer);
    expect(mayReadReportRecord(held)).toBe(record);
    expect(readsThroughMonitor(held)).toBe(through);
  });
});

describe('what the organization is', () => {
  it('tells a firm and a monitor from an organization that reports for itself', () => {
    expect([isFirm, isMonitor].map((is) => is(membership()))).toEqual([false, false]);
    const firm = membership({ organizationType: ORGANIZATION_TYPE.ADVISOR });
    expect([isFirm, isMonitor].map((is) => is(firm))).toEqual([true, false]);
    const monitor = membership({ organizationType: ORGANIZATION_TYPE.MONITOR });
    expect([isFirm, isMonitor].map((is) => is(monitor))).toEqual([false, true]);
  });

  it('names the type the vocabulary knows, and none for one it does not', () => {
    expect(organizationTypeOf(membership())).toBe(ORGANIZATION_TYPE.DIRECT_SME);
    expect(organizationTypeOf(membership({ organizationType: 'registered-after-this-bundle' }))).toBeNull();
  });
});

describe('administersMonitor', () => {
  const administrator = { role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR };

  it('is a monitor’s Administrator’s, never its officer’s nor another organization’s administrator’s', () => {
    expect(administersMonitor(membership({ ...administrator, organizationType: ORGANIZATION_TYPE.MONITOR }))).toBe(true);
    expect(administersMonitor(membership({ organizationType: ORGANIZATION_TYPE.MONITOR }))).toBe(false);
    expect(administersMonitor(membership(administrator))).toBe(false);
    expect(administersMonitor(membership({ ...administrator, organizationType: ORGANIZATION_TYPE.ADVISOR }))).toBe(false);
  });
});

it('reads no membership as none of them, the safe direction', () => {
  for (const asked of [
    mayWrite,
    mayAdminister,
    mayReadReportRecord,
    readsThroughMonitor,
    isFirm,
    isMonitor,
    administersMonitor,
  ]) {
    expect(asked(null)).toBe(false);
  }
  expect(organizationTypeOf(null)).toBeNull();
});
