import { FakeOrganizationStore, anOrganization } from '@api/modules/core/organization/testing/organization.fakes';
import { InsufficientRoleError } from '@api/modules/identity/membership/errors/membership.errors';
import { RELATIONSHIP_STATE } from '../models/advisor-relationship.model';
import type { ClientPeriod } from '../models/board.model';
import { FIRM_ID, FakeAdvisorRelationshipStore, FakeClientWorld, aRelationship } from '../testing/advisor.fakes';
import { ReadBoard } from './read-board.use-case';

const NOW = new Date('2026-12-03T10:00:00.000Z');
const ZONE = 'Europe/Chisinau';
const ONE = '00000000-0000-0000-0000-00000000c001';
const TWO = '00000000-0000-0000-0000-00000000c002';
const EMPTY = '00000000-0000-0000-0000-00000000c003';
const RUN_OUT = '00000000-0000-0000-0000-00000000c004';
const ENDED = '00000000-0000-0000-0000-00000000c005';

const period = (entityId: string, overrides: Partial<ClientPeriod> = {}): ClientPeriod => ({
  entityId,
  entityName: `Entity ${entityId}`,
  periodId: `p-${entityId}`,
  fiscalYear: 2026,
  periodStart: { date: '2026-01-01', timezone: ZONE },
  periodEnd: { date: '2026-12-31', timezone: ZONE },
  dueDate: { date: '2026-12-10', timezone: ZONE },
  counts: { resolved: 1, reasoned: 0, outstanding: 1 },
  ...overrides,
});

const active = (input: { id: string; client: string; entityScope: string[] }, extra = {}) =>
  aRelationship({
    id: input.id,
    clientOrganizationId: input.client,
    state: RELATIONSHIP_STATE.ACTIVE,
    entityScope: input.entityScope,
    ...extra,
  });

const relationships = () =>
  new FakeAdvisorRelationshipStore([
    active({ id: 'r1', client: ONE, entityScope: ['e1'] }),
    active({ id: 'r2', client: TWO, entityScope: ['e3'] }),
    active({ id: 'r3', client: EMPTY, entityScope: [] }),
    active({ id: 'r4', client: RUN_OUT, entityScope: ['e7'] }, { expiresOn: { date: '2026-12-01', timezone: ZONE } }),
    aRelationship({ id: 'r5', clientOrganizationId: ENDED, state: RELATIONSHIP_STATE.ENDED, entityScope: ['e8'] }),
    aRelationship({ id: 'r6', clientOrganizationId: '00000000-0000-0000-0000-00000000c006' }),
  ]);

const world = (failing: string[] = []) =>
  new FakeClientWorld(
    {},
    {
      [ONE]: [period('e1'), period('e2')],
      [TWO]: [period('e3', { counts: null, dueDate: null })],
      [RUN_OUT]: [period('e7')],
      [ENDED]: [period('e8')],
    },
    new Set(failing),
  );

const build = (input: { readonly firmType?: string; readonly world?: FakeClientWorld } = {}) => {
  const clientWorld = input.world ?? world();
  const useCase = new ReadBoard(
    new FakeOrganizationStore(anOrganization({ id: FIRM_ID, type: input.firmType ?? 'advisor' })),
    relationships(),
    clientWorld.work,
    clientWorld.reads,
    () => NOW,
  );
  return { useCase, world: clientWorld };
};

describe('ReadBoard (task 118.3)', () => {
  it('refuses an organization that is not an advisor firm', async () => {
    await expect(build({ firmType: 'direct_sme' }).useCase.execute()).rejects.toBeInstanceOf(InsufficientRoleError);
  });

  it('enters each client the firm may enter today, once, bound to its grant — and no other', async () => {
    const { useCase, world: entered } = build();
    await useCase.execute();
    expect(entered.entered).toEqual([
      { organizationId: ONE, entityScope: ['e1'] },
      { organizationId: TWO, entityScope: ['e3'] },
    ]);
  });

  it('lays out a row per open period of a granted entity only', async () => {
    const board = await build().useCase.execute();
    expect(board.map((client) => [client.clientOrganizationId, client.rows.map((row) => row.entityId)])).toEqual([
      [ONE, ['e1']],
      [TWO, ['e3']],
      [EMPTY, []],
    ]);
    expect(board[0].rows[0]).toMatchObject({ daysRemaining: 7, completionPercent: 50, validation: 'in_progress' });
    expect(board[1].rows[0]).toMatchObject({ daysRemaining: null, completionPercent: null, validation: 'not_started' });
  });

  it('lists an active client whose grant covers nothing with no rows, read', async () => {
    const board = await build().useCase.execute();
    expect(board[2]).toMatchObject({ relationshipId: 'r3', outcome: 'read', rows: [] });
  });

  it('reports a client whose read fails as unavailable and reads the rest', async () => {
    const board = await build({ world: world([ONE]) }).useCase.execute();
    expect(board[0]).toMatchObject({ clientOrganizationId: ONE, outcome: 'unavailable', rows: [] });
    expect(board[1]).toMatchObject({ clientOrganizationId: TWO, outcome: 'read' });
  });

  it('fails whole on a failed client where the caller asks so', async () => {
    await expect(build({ world: world([TWO]) }).useCase.execute({ whole: true })).rejects.toThrow(TWO);
  });

  it('reads one client alone for a retry', async () => {
    const { useCase, world: entered } = build();
    const board = await useCase.execute({ clientOrganizationId: TWO });
    expect(board.map((client) => client.clientOrganizationId)).toEqual([TWO]);
    expect(entered.entered).toEqual([{ organizationId: TWO, entityScope: ['e3'] }]);
  });

  it('reads nothing for a client the firm may not enter, even when asked by name', async () => {
    const { useCase, world: entered } = build();
    await expect(useCase.execute({ clientOrganizationId: ENDED })).resolves.toEqual([]);
    expect(entered.entered).toEqual([]);
  });
});
