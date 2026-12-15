import { FakeOrganizationStore, anOrganization } from '@api/modules/core/organization/testing/organization.fakes';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import {
  FakeMonitorRelationshipStore,
  FakeOfficerLimitStore,
  MONITOR_ID,
  aMonitorRelationship,
} from '../testing/monitor.fakes';
import { ReadMonitorRoster } from './read-monitor-roster.use-case';

/** UC-219 (FR-216; FR-214 behaviour 3). */
describe('ReadMonitorRoster (UC-219)', () => {
  const OFFICER = 'officer-1';
  const rows = [
    aMonitorRelationship({ id: 'a', clientOrganizationId: 'client-a' }),
    aMonitorRelationship({ id: 'waiting', clientOrganizationId: null, invitedEmail: 'ana@cascaval.md' }),
    aMonitorRelationship({ id: 'b', clientOrganizationId: 'client-b' }),
  ];
  const build = (limits = new Map<string, readonly string[]>()) =>
    new ReadMonitorRoster(
      new FakeOrganizationStore(anOrganization({ id: MONITOR_ID, type: 'monitor' })),
      new FakeMonitorRelationshipStore(rows),
      new FakeOfficerLimitStore({}, limits),
    );

  it('answers the Administrator the whole roster, whatever any limit says', async () => {
    const roster = await build(new Map([[OFFICER, []]])).execute({
      accountId: OFFICER,
      role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
    });

    expect(roster.map((entry) => entry.id)).toEqual(['a', 'waiting', 'b']);
  });

  it('answers an officer with no limit every client', async () => {
    const roster = await build().execute({ accountId: OFFICER, role: MEMBERSHIP_ROLE.VIEWER });

    expect(roster.map((entry) => entry.id)).toEqual(['a', 'waiting', 'b']);
  });

  it('answers a limited officer their assigned clients alone', async () => {
    const roster = await build(new Map([[OFFICER, ['client-b']]])).execute({
      accountId: OFFICER,
      role: MEMBERSHIP_ROLE.EDITOR,
    });

    expect(roster.map((entry) => entry.id)).toEqual(['b']);
  });
});
