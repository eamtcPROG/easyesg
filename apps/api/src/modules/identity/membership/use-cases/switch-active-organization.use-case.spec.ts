import type { AdvisorEntryPaths } from '@api/modules/core/advisor/interfaces/advisor-entry-paths.interface';
import type { AdvisorEntryPath } from '@api/modules/core/advisor/models/advisor-entry.model';
import { MembershipNotHeldError } from '../errors/membership.errors';
import type { SessionOrganizationStore } from '../interfaces/session-organization-store.interface';
import { SwitchActiveOrganization } from './switch-active-organization.use-case';

/**
 * The use case's outcomes and what it hands the store. Whether a membership is held is the store's one statement, and
 * which paths a person has into a client is the shared read — both driven against the database by
 * `test/memberships.e2e-spec.ts` and `test/advisor-entry.e2e-spec.ts`; this spec holds what the use case adds to them.
 */
const NOW = new Date('2026-12-03T10:00:00Z');

const pathInto = (state: AdvisorEntryPath['relationship']['state'], inStaffScope = true): AdvisorEntryPath => ({
  firmOrganizationId: 'firm',
  firmRole: 'editor',
  inStaffScope,
  relationship: { state, entityScope: ['e-1'], expiresOn: null, stateChangedAt: NOW, clientName: 'Brutăria Lina' },
});

const arrange = (input: { readonly member: boolean; readonly paths?: readonly AdvisorEntryPath[] }) => {
  const asked: { readonly through: string; readonly input: unknown }[] = [];
  const store: SessionOrganizationStore = {
    pointSessionAt: (request) => {
      asked.push({ through: 'membership', input: request });
      return Promise.resolve(input.member);
    },
    pointSessionAtClient: (request) => {
      asked.push({ through: 'relationship', input: request });
      return Promise.resolve(true);
    },
  };
  const paths: AdvisorEntryPaths = {
    pathsInto: () => Promise.resolve(input.paths ?? []),
    clientPaths: () => Promise.resolve([]),
  };
  return { useCase: new SwitchActiveOrganization(store, paths, () => NOW), asked };
};

const COMMAND = {
  accountId: 'account-1',
  sessionId: 'session-1',
  organizationId: 'org-b',
} as const;

describe('SwitchActiveOrganization (FR-12, UC-16 switch half; FR-199)', () => {
  // Three adjacent strings: the swap this asserts against compiles, so only the values can show it.
  it('asks the store to point this session of this account at the organization chosen', async () => {
    const { useCase, asked } = arrange({ member: true });

    await useCase.execute(COMMAND);

    expect(asked).toEqual([
      { through: 'membership', input: { sessionId: 'session-1', accountId: 'account-1', organizationId: 'org-b' } },
    ]);
  });

  it('refuses when there is neither a membership nor a path, as a not-found', async () => {
    const { useCase } = arrange({ member: false });

    const refusal = useCase.execute(COMMAND);

    await expect(refusal).rejects.toBeInstanceOf(MembershipNotHeldError);
    await expect(refusal).rejects.toMatchObject({ status: 404, problemType: 'not-found' });
  });

  it('points the session at a client the person may enter through a firm', async () => {
    const { useCase, asked } = arrange({ member: false, paths: [pathInto('active')] });

    await useCase.execute(COMMAND);

    expect(asked.map((entry) => entry.through)).toEqual(['membership', 'relationship']);
    expect(asked[1].input).toEqual({ sessionId: 'session-1', accountId: 'account-1', organizationId: 'org-b' });
  });

  it.each([
    ['a revoked relationship', pathInto('revoked'), 'revoked'],
    ['a staff member the scope does not name', pathInto('active', false), 'outside_staff_scope'],
  ])('refuses %s with its standing and moves nothing', async (_label, path, standing) => {
    const { useCase, asked } = arrange({ member: false, paths: [path] });

    await expect(useCase.execute(COMMAND)).rejects.toMatchObject({
      status: 403,
      problemType: 'advisor-access-refused',
      extensions: { standing, organizationName: 'Brutăria Lina' },
    });
    expect(asked.map((entry) => entry.through)).toEqual(['membership']);
  });

  it('sends no name where no relationship copies one, rather than an empty one (task 267)', async () => {
    const { useCase } = arrange({
      member: false,
      paths: [{ ...pathInto('revoked'), relationship: { ...pathInto('revoked').relationship, clientName: null } }],
    });

    const refusal = await useCase.execute(COMMAND).catch((error: unknown) => error);
    expect(refusal).toMatchObject({ problemType: 'advisor-access-refused' });
    expect((refusal as { extensions: unknown }).extensions).toEqual({ standing: 'revoked' });
  });
});
