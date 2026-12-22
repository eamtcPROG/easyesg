import { GHG_SCOPE, type CalcFactorSource } from '@easyesg/contracts';

/** What a source is to look at — what its card's icon draws (task 291; `S-09-calculator`). */
export const SOURCE_KIND = {
  ELECTRICITY: 'electricity',
  VEHICLE: 'vehicle',
  FUEL: 'fuel',
} as const;

export type SourceKind = (typeof SOURCE_KIND)[keyof typeof SOURCE_KIND];

/** The fuels burned in vehicles, by the factor set's keys — the ones this release words as vehicle fuel. */
const VEHICLE_SOURCES: ReadonlySet<string> = new Set(['diesel_road', 'petrol_road', 'lpg_road']);

/**
 * Which of the three a line's source is. **The scope says electricity**, so a source an operator publishes tomorrow
 * takes the right mark for its half of B3 with no release (AD-4); the vehicle fuels are named here because the set marks
 * them no other way, and one this file does not name is drawn as a fuel, which it is.
 */
export function sourceKind(input: {
  readonly sourceKey: string;
  /** The factor set's source, or `undefined` where the set no longer carries it. */
  readonly source: Pick<CalcFactorSource, 'ghgScope'> | undefined;
}): SourceKind {
  if (input.source?.ghgScope === GHG_SCOPE.SCOPE_2_LOCATION_BASED) return SOURCE_KIND.ELECTRICITY;
  return VEHICLE_SOURCES.has(input.sourceKey) ? SOURCE_KIND.VEHICLE : SOURCE_KIND.FUEL;
}
