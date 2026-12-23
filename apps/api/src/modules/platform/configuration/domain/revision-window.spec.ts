import { RulesWindowInvalidError, RulesWindowUndatedError } from '../errors/rules-console.errors';
import { RULE_FAMILY } from '../models/rules-console.model';
import { refuseImpossibleWindow } from './revision-window';

/** The windows a family can have (task 295; FR-71 … FR-73). */
describe('refuseImpossibleWindow', () => {
  const window = (validFrom: string | null, validTo: string | null) => ({ validFrom, validTo });

  it('lets a factor set open or close on either side', () => {
    for (const each of [window(null, null), window('2027-01-01', null), window(null, '2027-01-01'), window('2027-01-01', '2028-01-01')]) {
      expect(() => refuseImpossibleWindow({ family: RULE_FAMILY.FACTOR_SET, ...each })).not.toThrow();
    }
  });

  it.each([
    ['ends before it starts', '2027-01-01', '2026-12-31'],
    // The end is exclusive, so the day it starts leaves no day at all.
    ['ends the day it starts', '2027-01-01', '2027-01-01'],
  ])('refuses one that %s', (_, from, to) => {
    expect(() => refuseImpossibleWindow({ family: RULE_FAMILY.FACTOR_SET, ...window(from, to) })).toThrow(RulesWindowInvalidError);
  });

  it.each([RULE_FAMILY.APPLICABILITY, RULE_FAMILY.VALIDATION_RULES])('refuses any date on %s, which applies with no end', (family) => {
    expect(() => refuseImpossibleWindow({ family, ...window(null, null) })).not.toThrow();
    expect(() => refuseImpossibleWindow({ family, ...window('2027-01-01', null) })).toThrow(RulesWindowUndatedError);
    expect(() => refuseImpossibleWindow({ family, ...window(null, '2027-01-01') })).toThrow(RulesWindowUndatedError);
  });
});
