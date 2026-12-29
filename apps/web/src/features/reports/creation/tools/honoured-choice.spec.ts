import { describe, expect, it } from 'vitest';
import { honouredChoice } from './honoured-choice';
import { YEAR_STANDING, type OfferedYear } from './offered-years';

const ALFA = { id: 'e1', name: 'Alfa SRL', missing: [] };
const BETA = { id: 'e2', name: 'Beta SRL', missing: [] };
const YEARS: Readonly<Record<string, readonly OfferedYear[]>> = {
  e1: [
    { year: 2026, standing: YEAR_STANDING.TO_OPEN },
    { year: 2025, standing: YEAR_STANDING.REPORTED },
    { year: 2024, standing: YEAR_STANDING.LOCKED },
  ],
  e2: [{ year: 2025, standing: YEAR_STANDING.OPEN }],
  none: [{ year: 2026, standing: YEAR_STANDING.TO_OPEN }],
};
const yearsOf = (entityId: string | undefined) => YEARS[entityId ?? 'none'];
const honoured = (asked: Parameters<typeof honouredChoice>[0]['asked'], entities = [ALFA, BETA]) =>
  honouredChoice({ asked, entities, yearsOf });

describe('honouredChoice', () => {
  it('keeps a company it offers and a year that company can take', () => {
    expect(honoured({ entityId: 'e1', year: 2026 })).toEqual({ entityId: 'e1', year: 2026 });
    expect(honoured({ entityId: 'e2', year: 2025 })).toEqual({ entityId: 'e2', year: 2025 });
  });

  it.each([2025, 2024, 1999])('drops %i, for which that company can start no report', (year) => {
    expect(honoured({ entityId: 'e1', year })).toEqual({ entityId: 'e1', year: undefined });
  });

  it('chooses the only company there is, and keeps the year beside it', () => {
    expect(honoured({}, [ALFA])).toEqual({ entityId: 'e1', year: undefined });
    expect(honoured({ year: 2026 }, [ALFA])).toEqual({ entityId: 'e1', year: 2026 });
  });

  it('reads a company it does not offer as no choice, its year included', () => {
    expect(honoured({ entityId: 'gone', year: 2026 })).toEqual({ entityId: undefined, year: undefined });
    // The one company left is chosen, but the year was asked for another.
    expect(honoured({ entityId: 'gone', year: 2026 }, [ALFA])).toEqual({ entityId: 'e1', year: undefined });
  });

  it('keeps a year chosen before the company', () => {
    expect(honoured({ year: 2026 })).toEqual({ entityId: undefined, year: 2026 });
  });

  it('chooses nothing where there is no company', () => {
    expect(honoured({}, [])).toEqual({ entityId: undefined, year: undefined });
  });
});
