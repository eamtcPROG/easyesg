import { FakeReportingEntityStore, anEntity } from '@api/modules/core/entity/testing/entity.fakes';
import { RELATIONSHIP_STATE } from '../models/advisor-relationship.model';
import type { FirmSide } from '../models/client-access.model';
import { CLIENT_ID, FIRM_ID, FakeAdvisorRelationshipStore, FakeFirmWorld, aRelationship } from '../testing/advisor.fakes';
import { ListClientAccess } from './list-client-access.use-case';

const NOW = new Date('2026-12-03T10:00:00.000Z');
const CHISINAU = 'Europe/Chisinau';
const SECOND_FIRM = '00000000-0000-0000-0000-00000000f002';
const THIRD_FIRM = '00000000-0000-0000-0000-00000000f003';
const ENTITY_ID = anEntity().id;
const ASKER = '00000000-0000-0000-0000-0000000000b1';

const side = (firmName: string): FirmSide => ({
  firmName,
  requester: { displayName: 'Ion Rusu', email: 'ion@firma.md' },
  enterers: [{ displayName: 'Ana Ciobanu', email: 'ana@firma.md' }],
});

const at = (iso: string) => new Date(iso);

const build = (rows: Parameters<typeof aRelationship>[0][]) => {
  const world = new FakeFirmWorld({
    [FIRM_ID]: side('Contabil Plus'),
    [SECOND_FIRM]: side('Audit Nord'),
    [THIRD_FIRM]: side('Eco Consult'),
  });
  const useCase = new ListClientAccess(
    new FakeAdvisorRelationshipStore(rows.map((row) => aRelationship(row))),
    new FakeReportingEntityStore([anEntity()]),
    world.work,
    world.reads,
    () => NOW,
  );
  return { useCase, world };
};

describe('ListClientAccess (task 119.2)', () => {
  it('lists waiting requests, then granted access, then declined ones — newest first within each', async () => {
    const { useCase } = build([
      { id: 'a1', firmOrganizationId: FIRM_ID, state: RELATIONSHIP_STATE.ACTIVE, requestedAt: at('2026-11-01T00:00:00Z') },
      { id: 'd1', firmOrganizationId: SECOND_FIRM, state: RELATIONSHIP_STATE.DECLINED, requestedAt: at('2026-12-02T00:00:00Z') },
      { id: 'p1', firmOrganizationId: THIRD_FIRM, state: RELATIONSHIP_STATE.PENDING, requestedAt: at('2026-11-20T00:00:00Z') },
      { id: 'p2', firmOrganizationId: SECOND_FIRM, state: RELATIONSHIP_STATE.PENDING, requestedAt: at('2026-12-01T00:00:00Z') },
    ]);
    expect((await useCase.execute({ organizationId: CLIENT_ID })).map((entry) => entry.relationship.id)).toEqual([
      'p2',
      'p1',
      'a1',
      'd1',
    ]);
  });

  it('leaves out a grant past its last day, and revoked, expired and ended relationships', async () => {
    const { useCase, world } = build([
      {
        id: 'lapsed',
        state: RELATIONSHIP_STATE.ACTIVE,
        expiresOn: { date: '2026-12-02', timezone: CHISINAU },
      },
      { id: 'revoked', state: RELATIONSHIP_STATE.REVOKED },
      { id: 'ended', state: RELATIONSHIP_STATE.ENDED },
      { id: 'expired', state: RELATIONSHIP_STATE.EXPIRED },
    ]);
    await expect(useCase.execute({ organizationId: CLIENT_ID })).resolves.toEqual([]);
    expect(world.entered).toEqual([]);
  });

  it('reads each firm inside its own query, asking for the people able to enter only of a granted one', async () => {
    const { useCase, world } = build([
      { id: 'p1', firmOrganizationId: SECOND_FIRM, state: RELATIONSHIP_STATE.PENDING, requestedBy: ASKER },
      { id: 'a1', firmOrganizationId: FIRM_ID, state: RELATIONSHIP_STATE.ACTIVE, entityScope: [ENTITY_ID] },
    ]);
    const entries = await useCase.execute({ organizationId: CLIENT_ID });
    expect(world.asked).toEqual([
      { firm: SECOND_FIRM, clientOrganizationId: CLIENT_ID, requestedBy: ASKER, withEnterers: false },
      { firm: FIRM_ID, clientOrganizationId: CLIENT_ID, requestedBy: null, withEnterers: true },
    ]);
    expect(entries[0].firm).toEqual({ ...side('Audit Nord'), enterers: [] });
    expect(entries[1].firm.firmName).toBe('Contabil Plus');
    expect(entries[1].entities).toEqual([{ id: ENTITY_ID, name: anEntity().name }]);
  });

  it('names no entity the organization no longer holds', async () => {
    const { useCase } = build([
      { state: RELATIONSHIP_STATE.ACTIVE, entityScope: [ENTITY_ID, '00000000-0000-0000-0000-0000000000ff'] },
    ]);
    const [entry] = await useCase.execute({ organizationId: CLIENT_ID });
    expect(entry.entities.map((entity) => entity.id)).toEqual([ENTITY_ID]);
  });
});
