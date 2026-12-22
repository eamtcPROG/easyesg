import { DISCLOSURE_ORIGIN, isCalculatorFigure, type DisclosureField } from '@easyesg/contracts';
import { WORKED_OUT, workedOutAs } from './worked-out';

/**
 * What a question's answer is drawn as on S-07 (task 290) — a control, or one of the ways of showing an answer nobody
 * gives here. One place decides it, because three things of the card turn on the same answer: what stands in the slot,
 * where last year's figure goes, and whether a finding is drawn beneath the figure or under the control.
 */
export const DRAWN_AS = {
  /** Typed or chosen here. */
  CONTROL: 'control',
  /** An address looked for as it is typed (task 292) — a subsidiary's, whose one field holds the whole of it. */
  ADDRESS: 'address',
  /** An answer this reader may not change, or that is given somewhere else. */
  GIVEN: 'given',
  /** One of the two emissions a calculator run wrote (task 39.3; UC-34, UX-43): replaced with a reason, never typed over. */
  CALCULATOR_FIGURE: 'calculator_figure',
  /** Scope 1 and Scope 2 together. */
  EMISSIONS_TOTAL: 'emissions_total',
  /** Added up from the answers beside it. */
  SUM: 'sum',
  /** Worked out from other answers in any other way — a rate, a share, B9's and C8's. */
  RATIO: 'ratio',
} as const;

export type DrawnAs = (typeof DRAWN_AS)[keyof typeof DRAWN_AS];

export function drawnAs(input: {
  readonly field: Pick<DisclosureField, 'elementKey' | 'origin' | 'derived' | 'summed' | 'unitCodes'>;
  /** The reader may not write the answer: the report is closed to them, or this row is given on another module. */
  readonly readOnly: boolean;
}): DrawnAs {
  const { field, readOnly } = input;
  // **A figure a calculator run wrote is not typed over**: the ordinary write refuses it (§12.5.6's task-38.4 row (4)).
  if (isCalculatorFigure(field.elementKey) && field.origin !== DISCLOSURE_ORIGIN.REPORTED && !field.derived) {
    return DRAWN_AS.CALCULATOR_FIGURE;
  }
  switch (workedOutAs(field)) {
    case WORKED_OUT.EMISSION:
      return DRAWN_AS.EMISSIONS_TOTAL;
    case WORKED_OUT.SUM:
      return DRAWN_AS.SUM;
    case WORKED_OUT.RATIO:
      return DRAWN_AS.RATIO;
    default:
      if (readOnly) return DRAWN_AS.GIVEN;
      return field.elementKey === REGISTERED_ADDRESS ? DRAWN_AS.ADDRESS : DRAWN_AS.CONTROL;
  }
}

/** The one address the standard asks for whole (B1's subsidiaries); a site's is five fields and a card of its own. */
const REGISTERED_ADDRESS = 'RegisteredAddressOfTheSubsidiary';

/** Is it drawn as an emission's figure, which holds last year's and a check's sentence itself? */
export const isEmissionTile = (as: DrawnAs): boolean =>
  as === DRAWN_AS.CALCULATOR_FIGURE || as === DRAWN_AS.EMISSIONS_TOTAL;
