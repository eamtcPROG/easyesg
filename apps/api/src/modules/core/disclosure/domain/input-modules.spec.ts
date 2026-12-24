import { DERIVATION_FORMULA, OPERAND_SOURCE, type Derivation } from '../models/derivation.model';
import { REPORT_SCOPE } from '../models/report.model';
import { inputModules } from './input-modules';

const derivation = (element: string, inputKey: string): Derivation => ({
  element,
  formula: Object.values(DERIVATION_FORMULA)[0],
  operands: {
    a: { from: OPERAND_SOURCE.INPUT, key: inputKey, fallback: null, member: null },
    b: { from: OPERAND_SOURCE.DISCLOSURE, key: 'Other', fallback: null, member: null },
  },
  along: null,
  member: null,
});

const derivations = new Map<string, Derivation>([
  ['Turnover', derivation('Turnover', 'Departures')],
  ['Coverage', derivation('Coverage', 'Covered')],
  ['Threshold', derivation('Threshold', 'Covered')],
]);
const MODULES: Record<string, readonly string[]> = { Turnover: ['B8'], Coverage: ['B10'], Threshold: ['C8'] };
const modulesOf = (element: string) => MODULES[element] ?? [];

describe('inputModules (task 62.5)', () => {
  it('answers the modules of every figure computed from the input, once each', () => {
    expect(inputModules({ inputKey: 'Departures', derivations, modulesOf, scope: REPORT_SCOPE.BASIC })).toEqual(['B8']);
    expect(
      inputModules({ inputKey: 'Covered', derivations, modulesOf, scope: REPORT_SCOPE.BASIC_AND_COMPREHENSIVE }),
    ).toEqual(['B10', 'C8']);
  });

  it('leaves out a module the report’s scope does not ask, and answers nothing for an input no formula reads', () => {
    expect(inputModules({ inputKey: 'Covered', derivations, modulesOf, scope: REPORT_SCOPE.BASIC })).toEqual(['B10']);
    expect(inputModules({ inputKey: 'Unread', derivations, modulesOf, scope: REPORT_SCOPE.BASIC })).toEqual([]);
  });
});
