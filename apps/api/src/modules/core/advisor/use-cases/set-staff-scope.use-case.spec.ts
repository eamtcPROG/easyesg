import { FakeOrganizationStore, anOrganization } from '@api/modules/core/organization/testing/organization.fakes';
import { InsufficientRoleError, MemberNotFoundError } from '@api/modules/identity/membership/errors/membership.errors';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import { StaffScopeInvalidError, StaffScopeOnAdministratorError } from '../errors/advisor.errors';
import { RELATIONSHIP_STATE } from '../models/advisor-relationship.model';
import {
  CLIENT_ID,
  FIRM_ID,
  FakeAdvisorRelationshipStore,
  FakeAdvisorStaffScopeStore,
  aRelationship,
} from '../testing/advisor.fakes';
import { ListStaffScopes } from './list-staff-scopes.use-case';
import { ReadStaffScope } from './read-staff-scope.use-case';
import { SetStaffScope } from './set-staff-scope.use-case';

const STAFF = '00000000-0000-0000-0000-0000000000d1';
const ADMINISTRATOR = '00000000-0000-0000-0000-0000000000d2';
const CLOSED_CLIENT = '00000000-0000-0000-0000-00000000c009';

const build = (firmType = 'advisor') => {
  const organizations = new FakeOrganizationStore(anOrganization({ id: FIRM_ID, type: firmType }));
  const scopes = new FakeAdvisorStaffScopeStore({
    [STAFF]: MEMBERSHIP_ROLE.EDITOR,
    [ADMINISTRATOR]: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
  });
  const relationships = new FakeAdvisorRelationshipStore([
    aRelationship(),
    aRelationship({
      id: '00000000-0000-0000-0000-0000000000e9',
      clientOrganizationId: CLOSED_CLIENT,
      state: RELATIONSHIP_STATE.DECLINED,
    }),
  ]);
  return {
    scopes,
    read: new ReadStaffScope(organizations, scopes),
    list: new ListStaffScopes(organizations, scopes),
    set: new SetStaffScope(organizations, scopes, relationships),
  };
};

describe('a staff member’s client scope (task 116.6)', () => {
  it('names no client until it is set', async () => {
    await expect(build().read.execute({ accountId: STAFF })).resolves.toEqual([]);
  });

  it('sets a pending client, and is read back as set', async () => {
    const { set, read } = build();
    await expect(set.execute({ accountId: STAFF, clientOrganizationIds: [CLIENT_ID, CLIENT_ID] })).resolves.toEqual([
      CLIENT_ID,
    ]);
    await expect(read.execute({ accountId: STAFF })).resolves.toEqual([CLIENT_ID]);
  });

  it('refuses a client with no open relationship, and keeps the scope it had', async () => {
    const { set, scopes } = build();
    scopes.scopes[STAFF] = [CLIENT_ID];
    await expect(set.execute({ accountId: STAFF, clientOrganizationIds: [CLOSED_CLIENT] })).rejects.toBeInstanceOf(
      StaffScopeInvalidError,
    );
    expect(scopes.scopes[STAFF]).toEqual([CLIENT_ID]);
  });

  it('refuses a scope on the administrator, whom none binds', async () => {
    await expect(build().set.execute({ accountId: ADMINISTRATOR, clientOrganizationIds: [] })).rejects.toBeInstanceOf(
      StaffScopeOnAdministratorError,
    );
  });

  it('lists every scope that names a client in one read, and none for a member whose scope is empty', async () => {
    const { set, list } = build();
    await expect(list.execute()).resolves.toEqual([]);
    await set.execute({ accountId: STAFF, clientOrganizationIds: [CLIENT_ID] });
    await expect(list.execute()).resolves.toEqual([{ accountId: STAFF, clientOrganizationIds: [CLIENT_ID] }]);
    await set.execute({ accountId: STAFF, clientOrganizationIds: [] });
    await expect(list.execute()).resolves.toEqual([]);
    await expect(build('direct_sme').list.execute()).rejects.toBeInstanceOf(InsufficientRoleError);
  });

  it('refuses an account that is no member, and a firm that is not an advisor', async () => {
    await expect(
      build().set.execute({ accountId: '00000000-0000-0000-0000-0000000000d9', clientOrganizationIds: [] }),
    ).rejects.toBeInstanceOf(MemberNotFoundError);
    await expect(build('direct_sme').read.execute({ accountId: STAFF })).rejects.toBeInstanceOf(InsufficientRoleError);
  });
});
