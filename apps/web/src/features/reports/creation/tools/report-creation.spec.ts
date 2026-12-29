import { ENTITY_STATUS, type ReportingEntity } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { COMPANY_DETAIL } from './company-details';
import { creationChoice, creationQuery, offeredEntities } from './report-creation';

/** An address as Next hands it over: a repeated key is a list. */
const at = (query: string) => {
  const params = new URLSearchParams(query);
  return creationChoice(
    Object.fromEntries(
      [...new Set(params.keys())].map((key) => {
        const values = params.getAll(key);
        return [key, values.length > 1 ? values : values[0]];
      }),
    ),
  );
};

describe('creationChoice', () => {
  it('reads the company and the year from the address', () => {
    expect(at('entity=e1&year=2026')).toEqual({ entityId: 'e1', year: 2026 });
  });

  it('answers undefined for a choice not made', () => {
    expect(at('')).toEqual({ entityId: undefined, year: undefined });
  });

  it('takes the first value of a repeated key', () => {
    expect(at('entity=e1&entity=e2&year=2026&year=2025')).toEqual({ entityId: 'e1', year: 2026 });
  });

  it.each(['26', '2026.5', '20266', 'next', '', '-2026'])('reads a year of %j as none chosen', (year) => {
    expect(at(`year=${year}`).year).toBeUndefined();
  });

  // §12.5.6's task-312 row (6): an address kept from before names a period, and opens with no year chosen.
  it('reads nothing from an address that names a period', () => {
    expect(at('entity=e1&period=p1')).toEqual({ entityId: 'e1', year: undefined });
  });
});

describe('creationQuery', () => {
  it.each([{ entityId: 'e1', year: 2026 }, { entityId: 'e1' }, { year: 2026 }, {}])(
    'writes what `creationChoice` reads: %j',
    (choice) => {
      expect(at(creationQuery(choice))).toEqual({ entityId: undefined, year: undefined, ...choice });
    },
  );

  it('writes nothing for no choice', () => {
    expect(creationQuery({})).toBe('');
  });
});

/** FR-20 and §12.5.6's task-187 row: the companies S-39 offers. */
describe('offeredEntities', () => {
  const anEntity = (over: Partial<ReportingEntity>): ReportingEntity =>
    ({
      id: 'e1',
      name: 'Alfa SRL',
      status: ENTITY_STATUS.ACTIVE,
      idno: '1003600158022',
      legalForm: 'srl',
      naceCodes: ['2:10.71'],
      ...over,
    }) as ReportingEntity;

  // In the api's order, which `GET /entities` collates by name (OQ-61): the fixture is not in name order, so a re-sort
  // here — a second collation, the runtime's — turns this red.
  it('offers the active ones only, in the order the api gives them', () => {
    expect(
      offeredEntities([
        anEntity({ id: 'e2', name: 'Gama SA', legalForm: null }),
        anEntity({ id: 'e3', name: 'Beta SRL', status: ENTITY_STATUS.ARCHIVED }),
        anEntity({ id: 'e1', name: 'Alfa SRL' }),
      ]),
    ).toEqual([
      { id: 'e2', name: 'Gama SA', missing: [COMPANY_DETAIL.LEGAL_FORM] },
      { id: 'e1', name: 'Alfa SRL', missing: [] },
    ]);
  });
});
