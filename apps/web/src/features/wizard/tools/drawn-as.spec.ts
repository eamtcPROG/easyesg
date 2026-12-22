import type { DisclosureField } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { DRAWN_AS, drawnAs, isEmissionTile } from './drawn-as';

const field = (over: Partial<DisclosureField> = {}) =>
  ({ elementKey: 'NumberOfEmployees', origin: 'reported', derived: false, summed: false, unitCodes: [], ...over }) as DisclosureField;
const as = (over: Partial<DisclosureField>, readOnly = false) => drawnAs({ field: field(over), readOnly });
const SCOPE_1 = 'GrossScope1GreenhouseGasEmissions';

/** What stands where a question's answer goes (task 290). */
describe('drawnAs', () => {
  it('asks a question the reader may answer, and shows one they may not', () => {
    expect(as({})).toBe(DRAWN_AS.CONTROL);
    expect(as({}, true)).toBe(DRAWN_AS.GIVEN);
  });

  it('asks for a subsidiary’s registered address with a search, and shows it as any answer where it may not be changed', () => {
    const elementKey = 'RegisteredAddressOfTheSubsidiary';
    expect(as({ elementKey })).toBe(DRAWN_AS.ADDRESS);
    expect(as({ elementKey }, true)).toBe(DRAWN_AS.GIVEN);
  });

  it('shows an emission the calculator wrote, or the reporter put in its place, as a figure', () => {
    expect(as({ elementKey: SCOPE_1, origin: 'calculated' })).toBe(DRAWN_AS.CALCULATOR_FIGURE);
    expect(as({ elementKey: SCOPE_1, origin: 'overridden' }, true)).toBe(DRAWN_AS.CALCULATOR_FIGURE);
  });

  it('asks for the same emission while it is the reporter’s to type', () => {
    expect(as({ elementKey: SCOPE_1 })).toBe(DRAWN_AS.CONTROL);
  });

  it('never asks for a figure worked out from others, whoever reads it', () => {
    expect(as({ derived: true, summed: true })).toBe(DRAWN_AS.SUM);
    expect(as({ derived: true })).toBe(DRAWN_AS.RATIO);
    expect(as({ derived: true, summed: true, unitCodes: ['tCO2e'] }, true)).toBe(DRAWN_AS.EMISSIONS_TOTAL);
  });

  it('knows the two that hold last year’s figure and a check’s sentence themselves', () => {
    expect(Object.values(DRAWN_AS).filter(isEmissionTile)).toEqual([DRAWN_AS.CALCULATOR_FIGURE, DRAWN_AS.EMISSIONS_TOTAL]);
  });
});
