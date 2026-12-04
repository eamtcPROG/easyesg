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
  FakeAccessCodeStore,
  FakeAdvisorClientDirectory,
  FakeAdvisorRequestStore,
  FakeRelationshipAnnouncements,
} from '../testing/advisor.fakes';
import { accessCodeHash } from '../domain/access-code';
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
  readonly codes?: FakeAccessCodeStore;
}) => {
  const store = input.store ?? new FakeAdvisorRequestStore();
  const codes = input.codes ?? new FakeAccessCodeStore(CLIENT_ID, () => NOW);
  const announcements = new FakeRelationshipAnnouncements();
  const useCase = new RequestAdvisorAccess(
    new FakeOrganizationStore(anOrganization({ id: FIRM_ID, type: input.firmType ?? 'advisor' })),
    input.directory ?? new FakeAdvisorClientDirectory({ [EMAIL]: [client()] }),
    store,
    { windowMs: () => (input.windowMs === undefined ? DAY_MS : input.windowMs) },
    new FakeEntitlement(input.ceiling ?? null),
    codes,
    announcements,
    () => NOW,
  );
  return { useCase, store, codes, announcements };
};

describe('RequestAdvisorAccess (task 116.7)', () => {
  it('creates a pending relationship to the organization the address administers, with its name', async () => {
    const { useCase, store, announcements } = build({});
    await expect(useCase.execute({ email: EMAIL })).resolves.toBeUndefined();
    expect(store.created).toEqual([{ clientOrganizationId: CLIENT_ID, clientName: 'Brutăria Lina' }]);
    expect(store.locked).toBe(true);
    // FR-203: the client is told, on the request's own transaction, of the relationship the request created.
    expect(announcements.announced).toEqual([
      {
        relationshipId: `relationship-${CLIENT_ID}`,
        firmOrganizationId: FIRM_ID,
        clientOrganizationId: CLIENT_ID,
        notice: 'requested',
        expiresOn: null,
        daysRemaining: 0,
      },
    ]);
  });

  it('answers a request that names nothing exactly as one that matched, and creates nothing', async () => {
    const { useCase, store, announcements } = build({});
    await expect(useCase.execute({ email: 'nobody@example.md' })).resolves.toBeUndefined();
    expect(store.created).toEqual([]);
    expect(announcements.announced).toEqual([]);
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

  describe('by an access code (task 119.5)', () => {
    const CODE = 'K7MD2QXP9F3A';
    const withCode = (expiresAt = new Date(NOW.getTime() + DAY_MS)) => {
      const codes = new FakeAccessCodeStore(CLIENT_ID, () => NOW);
      codes.codes.set(accessCodeHash(CODE), { organizationId: CLIENT_ID, organizationName: 'Brutăria Lina', expiresAt });
      return codes;
    };

    it('creates a pending relationship to the organization the code names, with the name it copied, and spends it', async () => {
      const codes = withCode();
      const { useCase, store } = build({ codes });
      await expect(useCase.execute({ code: 'k7md-2qxp-9f3a' })).resolves.toBeUndefined();
      expect(store.created).toEqual([{ clientOrganizationId: CLIENT_ID, clientName: 'Brutăria Lina' }]);
      expect(codes.codes.size).toBe(0);
    });

    it('answers a code spent, ended or naming nothing exactly as one that matched, and creates nothing', async () => {
      const codes = withCode();
      const first = build({ codes });
      await first.useCase.execute({ code: CODE });
      const again = build({ codes });
      await expect(again.useCase.execute({ code: CODE })).resolves.toBeUndefined();
      expect(again.store.created).toEqual([]);

      const ended = build({ codes: withCode(NOW) });
      await expect(ended.useCase.execute({ code: CODE })).resolves.toBeUndefined();
      expect(ended.store.created).toEqual([]);

      const unknown = build({});
      await expect(unknown.useCase.execute({ code: 'ZZZZ-ZZZZ-ZZZZ' })).resolves.toBeUndefined();
      expect(unknown.store.created).toEqual([]);
    });

    it('judges the organization a code names as an address’s, refusing where one is open', async () => {
      const store = new FakeAdvisorRequestStore([{ clientOrganizationId: CLIENT_ID, createdAt: NOW, open: true }]);
      await expect(build({ store, codes: withCode() }).useCase.execute({ code: CODE })).rejects.toBeInstanceOf(
        RelationshipAlreadyOpenError,
      );
    });
  });
});
