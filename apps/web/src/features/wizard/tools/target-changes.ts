import type { DisclosureTarget } from '@easyesg/contracts';
import type { FieldValue } from '@easyesg/validation';
import { relativeChange } from './relative-change';

/**
 * **What a target seeks, and how far the undertaking has come**, for one of C3's emissions (task 79.3; UC-185 step 3;
 * `architecture.md` §12.5.6's task-79.3 row (2)) — worked out and shown, never stored or exported.
 *
 * Both are a change from the base year, `later ÷ base − 1`, which is the template's own *Percentage reduction from base
 * year*, `−(1 − target ÷ base)`: signed, so a cut reads negative and a rise positive. **No change where the base is zero
 * or either figure is missing** — a change from nothing has no size, and EFRAG's cell prints *-* (UC-185 3a).
 *
 * **Floats, rounded once where they are shown** — the api's own ratios are computed so (`relative_gap`,
 * `share_of_headcount`) and only their display rounds, and nothing here is filed. The answer is decimal text, the shape
 * `formatShare` reads.
 */
export interface TargetChanges {
  /** The target year's figure against the base year's — EFRAG's column. */
  readonly sought: string | null;
  /** The reporting year's figure against the base year's — frame 26's progress so far. */
  readonly sinceBase: string | null;
}

/** One emission's three figures as the wizard holds them now — `null` for one nobody has stated. */
export interface TargetFigures {
  readonly base: string | null;
  readonly target: string | null;
  /** The reporting year's — B3's undimensioned row, shown on C3 as B3 holds it. */
  readonly current: string | null;
}

export function targetChanges(figures: TargetFigures): TargetChanges {
  return {
    sought: relativeChange({ base: figures.base, later: figures.target }),
    sinceBase: relativeChange({ base: figures.base, later: figures.current }),
  };
}

/** The emission's three figures, out of the step's held answers, by the members the step names base and target. */
export function targetFigures(input: {
  readonly elementKey: string;
  readonly target: DisclosureTarget;
  readonly held: readonly FieldValue[];
}): TargetFigures {
  const at = (dimensionKey: string): string | null =>
    input.held.find(
      (answer) =>
        answer.elementKey === input.elementKey &&
        (answer.dimensionKey ?? '') === dimensionKey &&
        (answer.ordinal ?? 0) === 0,
    )?.valueNumeric ?? null;
  return { base: at(input.target.base), target: at(input.target.target), current: at('') };
}
