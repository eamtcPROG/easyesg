import { RELATIONSHIP_STATE } from '@api/modules/core/advisor/models/advisor-relationship.model';
import { FakeOrganizationStore, anOrganization } from '@api/modules/core/organization/testing/organization.fakes';
import { MemberNotFoundError } from '@api/modules/identity/membership/errors/membership.errors';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { OfficerLimitInvalidError, OfficerLimitOnAdministratorError } from '../errors/monitor.errors';
import {
  FakeMonitorRelationshipStore,
  FakeOfficerLimitStore,
  MONITOR_ID,
  aMonitorRelationship,
} from '../testing/monitor.fakes';
import { SetOfficerLimit } from './set-officer-limit.use-case';

/** UC-217 step 2 (FR-214 behaviour 2, 5; §12.5.6's task-245 row (8)). */
describe('SetOfficerLimit (UC-217)', () => {
  const OFFICER = 'officer-1';
  const ADMIN = 'admin-1';
  const build = () => {
    const limits = new FakeOfficerLimitStore({ [OFFICER]: MEMBERSHIP_ROLE.VIEWER, [ADMIN]: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR });
    const relationships = new FakeMonitorRelationshipStore([
      aMonitorRelationship({ id: 'a', clientOrganizationId: 'client-a', state: RELATIONSHIP_STATE.ACTIVE }),
      aMonitorRelationship({ id: 'b', clientOrganizationId: 'client-b', state: RELATIONSHIP_STATE.PENDING }),
      aMonitorRelationship({ id: 'c', clientOrganizationId: 'client-c', state: RELATIONSHIP_STATE.ENDED }),
      aMonitorRelationship({ id: 'w', clientOrganizationId: null, invitedEmail: 'x@y.md' }),
    ]);
    const useCase = new SetOfficerLimit(
      new FakeOrganizationStore(anOrganization({ id: MONITOR_ID, type: 'monitor' })),
      limits,
      relationships,
    );
    return { limits, useCase };
  };

  it('limits an officer to open clients, de-duplicated', async () => {
    const { limits, useCase } = build();

    await expect(
      useCase.execute({ accountId: OFFICER, clientOrganizationIds: ['client-a', 'client-b', 'client-a'] }),
    ).resolves.toEqual(['client-a', 'client-b']);
    expect(limits.limits.get(OFFICER)).toEqual(['client-a', 'client-b']);
  });

  it('stores an empty limit as none, which is not the absence of a limit', async () => {
    const { limits, useCase } = build();

    await useCase.execute({ accountId: OFFICER, clientOrganizationIds: [] });

    expect(limits.limits.get(OFFICER)).toEqual([]);
  });

  it('lifts the limit with null, so the officer follows every client again', async () => {
    const { limits, useCase } = build();
    limits.limits.set(OFFICER, ['client-a']);

    await expect(useCase.execute({ accountId: OFFICER, clientOrganizationIds: null })).resolves.toBeNull();
    expect(limits.limits.has(OFFICER)).toBe(false);
  });

  it('refuses a client whose relationship has closed (400), saving nothing', async () => {
    const { limits, useCase } = build();

    await expect(useCase.execute({ accountId: OFFICER, clientOrganizationIds: ['client-c'] })).rejects.toBeInstanceOf(
      OfficerLimitInvalidError,
    );
    expect(limits.limits.has(OFFICER)).toBe(false);
  });

  it('refuses a limit on the Administrator, whom no assignment binds (409)', async () => {
    const { useCase } = build();

    await expect(useCase.execute({ accountId: ADMIN, clientOrganizationIds: [] })).rejects.toBeInstanceOf(
      OfficerLimitOnAdministratorError,
    );
  });

  it('answers 404 for an account that is no member of the monitor', async () => {
    const { useCase } = build();

    await expect(useCase.execute({ accountId: 'stranger', clientOrganizationIds: null })).rejects.toBeInstanceOf(
      MemberNotFoundError,
    );
  });
});
