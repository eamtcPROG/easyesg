import { EntitlementQuotaExceededError } from '@api/app/filters/entitlement.errors';
import { FakeOrganizationStore, anOrganization } from '@api/modules/core/organization/testing/organization.fakes';
import { InsufficientRoleError } from '@api/modules/identity/membership/errors/membership.errors';
import { FakeEntitlement } from '@api/testing/fake-entitlement';
import {
  AdvisorRequestThrottledError,
  AdvisorRequestsUnavailableError,
  RelationshipAlreadyOpenError,
} from '../errors/advisor.errors';
import {
  CLIENT_ID,
  FIRM_ID,
  FakeAdvisorClientDirectory,
  FakeAdvisorRequestStore,
} from '../testing/advisor.fakes';
import { RequestAdvisorAccess } from './request-advisor-access.use-case';

const EMAIL = 'ana@brutaria.md';
const SECOND_CLIENT = '00000000-0000-0000-0000-00000000c002';
const NOW = new Date('2026-12-03T10:00:00.000Z');
const DAY_MS = 86_400_000;

const client = (organizationId = CLIENT_ID, type = 'direct_sme', name = 'Brutăria Lina') => ({ organizationId, name, type });

const build = (input: {
  readonly directory?: FakeAdvisorClientDirectory;
  readonly store?: FakeAdvisorRequestStore;
  readonly firmType?: string;
  readonly windowMs?: number | null;
  readonly ceiling?: number | null;
}) => {
  const store = input.store ?? new FakeAdvisorRequestStore();
  const useCase = new RequestAdvisorAccess(
    new FakeOrganizationStore(anOrganization({ id: FIRM_ID, type: input.firmType ?? 'advisor' })),
    input.directory ?? new FakeAdvisorClientDirectory({ [EMAIL]: [client()] }),
    store,
    { windowMs: () => (input.windowMs === undefined ? DAY_MS : input.windowMs) },
    new FakeEntitlement(input.ceiling ?? null),
    () => NOW,
  );
  return { useCase, store };
};

describe('RequestAdvisorAccess (task 116.7)', () => {
  it('creates a pending relationship to the organization the address administers, with its name', async () => {
    const { useCase, store } = build({});
    await expect(useCase.execute({ email: EMAIL })).resolves.toBeUndefined();
    expect(store.created).toEqual([{ clientOrganizationId: CLIENT_ID, clientName: 'Brutăria Lina' }]);
    expect(store.locked).toBe(true);
  });

  it('answers a request that names nothing exactly as one that matched, and creates nothing', async () => {
    const { useCase, store } = build({});
    await expect(useCase.execute({ email: 'nobody@example.md' })).resolves.toBeUndefined();
    expect(store.created).toEqual([]);
  });

  it('counts an advisor firm, and the firm itself, as no match', async () => {
    const directory = new FakeAdvisorClientDirectory({
      [EMAIL]: [client(SECOND_CLIENT, 'advisor'), client(FIRM_ID)],
    });
    const { useCase, store } = build({ directory });
    await expect(useCase.execute({ email: EMAIL })).resolves.toBeUndefined();
    expect(store.created).toEqual([]);
  });

  it('asks every organization the account administers, each judged on its own', async () => {
    const directory = new FakeAdvisorClientDirectory({ [EMAIL]: [client(), client(SECOND_CLIENT)] });
    const store = new FakeAdvisorRequestStore([{ clientOrganizationId: CLIENT_ID, createdAt: NOW, open: true }]);
    const { useCase } = build({ directory, store });
    await expect(useCase.execute({ email: EMAIL })).resolves.toBeUndefined();
    expect(store.created.map((row) => row.clientOrganizationId)).toEqual([SECOND_CLIENT]);
  });

  it('refuses a request while one is open with that client', async () => {
    const store = new FakeAdvisorRequestStore([
      { clientOrganizationId: CLIENT_ID, createdAt: new Date(NOW.getTime() - 30 * DAY_MS), open: true },
    ]);
    await expect(build({ store }).useCase.execute({ email: EMAIL })).rejects.toBeInstanceOf(RelationshipAlreadyOpenError);
  });

  it('answers the racing loser of the open-relationship key as an open relationship', async () => {
    const store = new FakeAdvisorRequestStore([], new Set([CLIENT_ID]));
    await expect(build({ store }).useCase.execute({ email: EMAIL })).rejects.toBeInstanceOf(RelationshipAlreadyOpenError);
  });

  it('throttles a request inside the window since the last, whatever became of it, and admits one at its end', async () => {
    const inside = new FakeAdvisorRequestStore([
      { clientOrganizationId: CLIENT_ID, createdAt: new Date(NOW.getTime() - DAY_MS + 1), open: false },
    ]);
    await expect(build({ store: inside }).useCase.execute({ email: EMAIL })).rejects.toBeInstanceOf(
      AdvisorRequestThrottledError,
    );

    const atEnd = new FakeAdvisorRequestStore([
      { clientOrganizationId: CLIENT_ID, createdAt: new Date(NOW.getTime() - DAY_MS), open: false },
    ]);
    await build({ store: atEnd }).useCase.execute({ email: EMAIL });
    expect(atEnd.created).toHaveLength(1);
  });

  it('refuses past the client quota with its limit and what is held, counting the request itself', async () => {
    const store = new FakeAdvisorRequestStore([
      { clientOrganizationId: SECOND_CLIENT, createdAt: new Date(NOW.getTime() - 30 * DAY_MS), open: true },
    ]);
    const refusal = build({ store, ceiling: 1 }).useCase.execute({ email: EMAIL });
    await expect(refusal).rejects.toBeInstanceOf(EntitlementQuotaExceededError);
    await expect(refusal).rejects.toMatchObject({ extensions: { limit: 1, used: 2 } });
    expect(store.created).toEqual([]);
  });

  it('admits the request that takes the last place', async () => {
    const { useCase, store } = build({ ceiling: 1 });
    await useCase.execute({ email: EMAIL });
    expect(store.created).toHaveLength(1);
  });

  it('refuses a firm that is not an advisor, as the wrong actor', async () => {
    await expect(build({ firmType: 'direct_sme' }).useCase.execute({ email: EMAIL })).rejects.toBeInstanceOf(
      InsufficientRoleError,
    );
  });

  it('fails closed where the throttle cannot be read', async () => {
    await expect(build({ windowMs: null }).useCase.execute({ email: EMAIL })).rejects.toBeInstanceOf(
      AdvisorRequestsUnavailableError,
    );
  });
});
