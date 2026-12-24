import { DERIVATION_FORMULA, OPERAND_SOURCE, type Derivation } from '../models/derivation.model';
import type { TargetAxis } from '../models/target-axis';
import { rowsWorkedOut } from './derivation-rows';

/** Which rows a derivation is worked out at (task 290) — the one thing that differs between them beside their formula. */
describe('rowsWorkedOut', () => {
  const SCOPES: TargetAxis = { key: 'ScopesAxis', module: 'C3', base: 'BaselineYearMember', target: 'TargetYearMember' };
  const derivation = (over: Partial<Derivation>): Derivation => ({
    element: 'Total',
    formula: DERIVATION_FORMULA.SUM_OF_ENTERED,
    operands: { part: { from: OPERAND_SOURCE.DISCLOSURE, key: 'Part', fallback: null, member: null } },
    along: null,
    member: null,
    ...over,
  });
  const rows = (over: Partial<Derivation>, moved: readonly string[] = [], held: readonly string[] = []) =>
    rowsWorkedOut({
      derivation: derivation(over),
      targets: new Map([[SCOPES.key, SCOPES]]),
      classifications: new Set(['WasteAxis']),
      moved: new Set(moved),
      holds: ({ elementKey, dimensionKey }) => elementKey === 'Part' && held.includes(dimensionKey),
    });

  it('is the undimensioned row where the derivation names neither a member nor an axis', () => {
    expect(rows({}, ['Paper'], ['Paper'])).toEqual(['']);
  });

  it('is the member the derivation names, whatever moved', () => {
    expect(rows({ member: 'TotalMember' }, ['RenewableMember'])).toEqual(['TotalMember']);
  });

  it('is the reporting year and both years along a target axis', () => {
    expect(rows({ along: 'ScopesAxis' })).toEqual(['', 'BaselineYearMember', 'TargetYearMember']);
  });

  it('is each kind that moved along a classification, where a part is held at it — never the undimensioned row', () => {
    expect(rows({ along: 'WasteAxis' }, ['', 'Paper', 'Glass'], ['', 'Paper', 'Metal'])).toEqual(['Paper']);
    expect(rows({ along: 'WasteAxis' }, [], ['Paper'])).toEqual([]);
  });

  it('is the undimensioned row along an axis nothing registers', () => {
    expect(rows({ along: 'RenamedAxis' }, ['Paper'], ['Paper'])).toEqual(['']);
  });
});
