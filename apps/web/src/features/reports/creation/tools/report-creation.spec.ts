import { describe, expect, it } from 'vitest';
import { ENTITY_STATUS, type ReportingEntity } from '@easyesg/contracts';
import { creationAddress, creationChoice, creationEntities } from './report-creation';

describe('creationChoice', () => {
  it('reads both choices from the address', () => {
    expect(creationChoice({ entity: 'e1', period: 'p1' })).toEqual({ entityId: 'e1', periodId: 'p1' });
  });

  it('answers undefined for a choice not yet made', () => {
    expect(creationChoice({})).toEqual({ entityId: undefined, periodId: undefined });
  });

  it('takes the first value of a repeated key', () => {
    expect(creationChoice({ entity: ['e1', 'e2'] })).toEqual({ entityId: 'e1', periodId: undefined });
  });
});

describe('creationAddress', () => {
  it('writes what `creationChoice` reads, and the bare address for no choice', () => {
    expect(creationAddress({ entityId: 'e1', periodId: 'p1' })).toBe('/reports/new?entity=e1&period=p1');
    expect(creationAddress({ entityId: 'e1' })).toBe('/reports/new?entity=e1');
    expect(creationAddress({})).toBe('/reports/new');
  });
});

/** FR-20 and §12.5.6's task-187 row: the entities S-39 offers, and the address's choice as the screen honours it. */
describe('creationEntities', () => {
  const anEntity = (over: Partial<ReportingEntity>): ReportingEntity =>
    ({ id: 'e1', name: 'Alfa SRL', status: ENTITY_STATUS.ACTIVE, ...over }) as ReportingEntity;
  const ENTITIES = [
    anEntity({ id: 'e2', name: 'Gama SA' }),
    anEntity({ id: 'e3', name: 'Beta SRL', status: ENTITY_STATUS.ARCHIVED }),
    anEntity({ id: 'e1', name: 'Alfa SRL' }),
  ];

  // In the api's order, which `GET /entities` collates by name (OQ-61): the fixture is not in name order, so a re-sort
  // here — a second collation, the runtime's — turns this red.
  it('offers the active entities only, in the order the api gives them', () => {
    expect(creationEntities({ entities: ENTITIES }).entities).toEqual([
      { id: 'e2', name: 'Gama SA' },
      { id: 'e1', name: 'Alfa SRL' },
    ]);
  });

  it('keeps a choice it offers, and reads an archived or unknown entity as no choice made', () => {
    expect(creationEntities({ entities: ENTITIES, entityId: 'e2' }).entityId).toBe('e2');
    expect(creationEntities({ entities: ENTITIES, entityId: 'e3' }).entityId).toBeUndefined();
    expect(creationEntities({ entities: ENTITIES, entityId: 'nobody' }).entityId).toBeUndefined();
    expect(creationEntities({ entities: ENTITIES }).entityId).toBeUndefined();
  });
});
