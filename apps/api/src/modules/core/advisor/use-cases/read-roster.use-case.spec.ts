import { FakeOrganizationStore, anOrganization } from '@api/modules/core/organization/testing/organization.fakes';
import { InsufficientRoleError } from '@api/modules/identity/membership/errors/membership.errors';
import { FakeEntitlement } from '@api/testing/fake-entitlement';
import { RELATIONSHIP_STATE } from '../models/advisor-relationship.model';
import {
  FIRM_ID,
  FakeAdvisorRelationshipStore,
  FakeAdvisorRequestStore,
  FakeClientWorld,
  aRelationship,
} from '../testing/advisor.fakes';
import { ReadRoster } from './read-roster.use-case';

const NOW = new Date('2026-12-03T10:00:00.000Z');
const ZONE = 'Europe/Chisinau';
const ACTIVE_CLIENT = '00000000-0000-0000-0000-00000000c001';
const RUN_OUT_CLIENT = '00000000-0000-0000-0000-00000000c002';
const PENDING_CLIENT = '00000000-0000-0000-0000-00000000c003';
const REVOKED_CLIENT = '00000000-0000-0000-0000-00000000c004';

const rows = () => [
  aRelationship({
    id: 'r-active',
    clientOrganizationId: ACTIVE_CLIENT,
    state: RELATIONSHIP_STATE.ACTIVE,
    entityScope: ['e1'],
  }),
  aRelationship({
    id: 'r-run-out',
    clientOrganizationId: RUN_OUT_CLIENT,
    state: RELATIONSHIP_STATE.ACTIVE,
    entityScope: ['e9'],
    expiresOn: { date: '2026-12-01', timezone: ZONE },
  }),
  aRelationship({ id: 'r-pending', clientOrganizationId: PENDING_CLIENT }),
  aRelationship({
    id: 'r-revoked',
    clientOrganizationId: REVOKED_CLIENT,
    state: RELATIONSHIP_STATE.REVOKED,
    entityScope: ['e5', 'e6'],
  }),
];

const build = (input: {
  readonly firmType?: string;
  readonly world?: FakeClientWorld;
  readonly relationships?: FakeAdvisorRelationshipStore;
  readonly ceiling?: number | null;
}) => {
  const world =
    input.world ??
    new FakeClientWorld({
      [ACTIVE_CLIENT]: [
        { id: 'e1', name: 'Brutăria' },
        { id: 'e2', name: 'Not granted' },
      ],
      [RUN_OUT_CLIENT]: [{ id: 'e9', name: 'Ran out' }],
    });
  const entitlement = new FakeEntitlement(input.ceiling ?? null);
  const askedPlans: string[][] = [];
  const useCase = new ReadRoster(
    new FakeOrganizationStore(anOrganization({ id: FIRM_ID, type: input.firmType ?? 'advisor' })),
    input.relationships ?? new FakeAdvisorRelationshipStore(rows()),
    new FakeAdvisorRequestStore([
      { clientOrganizationId: ACTIVE_CLIENT, createdAt: NOW, open: true },
      { clientOrganizationId: PENDING_CLIENT, createdAt: NOW, open: true },
    ]),
    entitlement,
    {
      planOf: ({ organizationIds }) => {
        askedPlans.push([...organizationIds]);
        return Promise.resolve(new Map(organizationIds.map((id) => [id, 'plan.professional'])));
      },
    },
    world.work,
    world.reads,
    () => NOW,
  );
  return { useCase, world, entitlement, askedPlans };
};

describe('ReadRoster (task 118.1)', () => {
  it('refuses an organization that is not an advisor firm', async () => {
    await expect(build({ firmType: 'direct_sme' }).useCase.execute()).rejects.toBeInstanceOf(InsufficientRoleError);
  });

  it('lists every relationship, each state as read today', async () => {
    const { entries } = await build({}).useCase.execute();
    expect(entries.map((entry) => [entry.relationship.id, entry.state])).toEqual([
      ['r-active', 'active'],
      ['r-run-out', 'expired'],
      ['r-pending', 'pending'],
      ['r-revoked', 'revoked'],
    ]);
  });

  it('enters only the active clients, each bound to its own grant', async () => {
    const { useCase, world } = build({});
    await useCase.execute();
    expect(world.entered).toEqual([{ organizationId: ACTIVE_CLIENT, entityScope: ['e1'] }]);
  });

  it('names the granted entities and the plan for an active entry alone', async () => {
    const { useCase, askedPlans } = build({});
    const { entries } = await useCase.execute();
    const [active, runOut, pending, revoked] = entries;
    expect(active).toMatchObject({ entities: [{ id: 'e1', name: 'Brutăria' }], entityCount: 1, plan: 'plan.professional' });
    for (const closed of [runOut, pending, revoked]) expect(closed).toMatchObject({ entities: null, plan: null });
    expect(revoked.entityCount).toBe(2);
    expect(askedPlans).toEqual([[ACTIVE_CLIENT]]);
  });

  it('names no entity for an active grant of nothing, and enters no client for it', async () => {
    const relationships = new FakeAdvisorRelationshipStore([
      aRelationship({ id: 'r-empty', clientOrganizationId: ACTIVE_CLIENT, state: RELATIONSHIP_STATE.ACTIVE }),
    ]);
    const { useCase, world } = build({ relationships });
    const { entries } = await useCase.execute();
    expect(entries[0]).toMatchObject({ state: 'active', entities: [], entityCount: 0 });
    expect(world.entered).toEqual([]);
  });

  it('keeps a client whose read fails on the roster, with no entities named', async () => {
    const world = new FakeClientWorld({}, {}, new Set([ACTIVE_CLIENT]));
    const { entries } = await build({ world }).useCase.execute();
    expect(entries[0]).toMatchObject({ state: 'active', entities: null, entityCount: 1 });
  });

  it('counts the quota over the open relationships, with the ceiling where the plan sets one', async () => {
    const { useCase, entitlement } = build({ ceiling: 5 });
    await expect(useCase.execute()).resolves.toMatchObject({ quota: { allowance: 5, used: 2 } });
    expect(entitlement.asked).toEqual([{ organizationId: FIRM_ID, key: 'org.clients.max', held: 2 }]);
    await expect(build({}).useCase.execute()).resolves.toMatchObject({ quota: { used: 2 } });
  });
});
