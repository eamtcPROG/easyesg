import type { Derivations } from '../interfaces/derivation.interface';
import { DERIVATION_FORMULA, OPERAND_SOURCE, type Derivation } from '../models/derivation.model';
import { DerivationInputOwnersService } from './derivation-input-owners.service';

/** Where each value a figure is worked out from is asked (task 295). */
describe('DerivationInputOwnersService', () => {
  const operand = (from: Derivation['operands'][string]['from'], key: string) => ({ from, key, fallback: null, member: null });
  const derivation = (element: string, operands: Derivation['operands']): [string, Derivation] => [
    element,
    { element, formula: DERIVATION_FORMULA.SUM, operands, along: null, member: null },
  ];

  it('names the first figure that asks for each input, and nothing for a disclosure', () => {
    const all = new Map([
      derivation('AccidentRate', {
        accidents: operand(OPERAND_SOURCE.DISCLOSURE, 'Accidents'),
        hours: operand(OPERAND_SOURCE.INPUT, 'HoursWorked'),
      }),
      derivation('AnotherRate', { hours: operand(OPERAND_SOURCE.INPUT, 'HoursWorked') }),
    ]);
    const derivations: Derivations = { all: () => all, forElement: () => null };

    expect([...new DerivationInputOwnersService(derivations).owners({ standard: 'vsme' })]).toEqual([['HoursWorked', 'AccidentRate']]);
  });
});
