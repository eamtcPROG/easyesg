import { OPERAND_SOURCE, type Derivation } from '../models/derivation.model';
import { NO_DIMENSION } from '../models/disclosure-value.model';
import { targetMembers, type TargetAxis } from '../models/target-axis';

/**
 * **The rows a derivation is worked out at**, as the dimensions they are held under (tasks 36.10, 79.3, 290) — which is
 * the one thing that differs between the figures EFRAG computes, their arithmetic aside:
 *
 * - **one member**, where the derivation names it: B3's total of an energy group, whose parts are its element's others;
 * - **each kind that moved**, along a classification: B7's total for a kind of waste. Only a kind one of the parts is
 *   held at, since a volume answered for it is no reason to write a mass total that holds nothing;
 * - **the reporting year, and a target axis' two years** along one: B3's Scope 1 and 2 total, which C3 asks again;
 * - **the undimensioned row** otherwise — every rate, a whole-report figure.
 *
 * An axis the derivation names and the shape artefact does not register holds nothing to work out along, and the
 * reporting year is still derived, as it was before the axis was registered.
 *
 * Pure, and out of the calculator because it is the rule and the calculator is the reading and the writing round it.
 */
export function rowsWorkedOut(input: {
  readonly derivation: Derivation;
  readonly targets: ReadonlyMap<string, TargetAxis>;
  readonly classifications: ReadonlySet<string>;
  /** The members the rows that moved were held at. */
  readonly moved: ReadonlySet<string>;
  /** Whether the report holds a row of this element at this member, answered or cleared. */
  readonly holds: (row: { readonly elementKey: string; readonly dimensionKey: string }) => boolean;
}): readonly string[] {
  const { derivation } = input;
  if (derivation.member !== null) return [derivation.member];
  if (derivation.along === null) return [NO_DIMENSION];
  if (input.classifications.has(derivation.along)) {
    const parts = Object.values(derivation.operands).filter((operand) => operand.from === OPERAND_SOURCE.DISCLOSURE);
    return [...input.moved].filter(
      (dimensionKey) =>
        dimensionKey !== NO_DIMENSION && parts.some((part) => input.holds({ elementKey: part.key, dimensionKey })),
    );
  }
  const target = input.targets.get(derivation.along);
  return [NO_DIMENSION, ...(target === undefined ? [] : targetMembers(target))];
}
