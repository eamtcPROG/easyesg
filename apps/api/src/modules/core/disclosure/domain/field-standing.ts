import { isAnswered } from '@easyesg/validation';
import type { TaxonomyElement } from '@api/contracts/taxonomy-registry.port';
import { scopeAsks, type ReportScope } from '../models/report.model';
import type { DisclosureField } from '../models/wizard-step.model';

/**
 * Where a field stands in one report (task 235; `architecture.md` §12.5.6's task-235 row (4)) — the step that presents
 * it, the row S-07 draws first for it, and whether the reporter has answered it. S-33's *Apply this to your report*
 * opens the first of an article's fields still unanswered, and otherwise the first.
 */
export interface FieldStanding {
  readonly elementKey: string;
  /** The module whose step presents it. */
  readonly module: string;
  /** The first row the step draws for it — its address, with the element (FR-42). */
  readonly dimensionKey: string;
  readonly ordinal: number;
  /** Whether any of its rows on that step holds an answer — the module progress's rule (task 91.2). */
  readonly answered: boolean;
}

/**
 * The step a report presents an element on: the first of its modules the pinned version carries and the report's scope
 * asks, or `null` where none does. **The element's own list, in its order** (task 36.4): the eight figures B3 and C3
 * share open on B3, which every report asks.
 */
export const presentingModule = (input: {
  readonly element: Pick<TaxonomyElement, 'modules'>;
  readonly scope: ReportScope;
  /** `RegisteredTaxonomy.modules` — what the pinned version carries. */
  readonly carried: readonly string[];
}): string | null =>
  input.element.modules.find((module) => input.carried.includes(module) && scopeAsks({ scope: input.scope, module })) ??
  null;

/** What the standing reads of a field the step draws — its address, whether it applies and is asked here, and its answer. */
export type StandingRow = Pick<
  DisclosureField,
  | 'elementKey'
  | 'dimensionKey'
  | 'ordinal'
  | 'applicable'
  | 'answeredIn'
  | 'state'
  | 'valueNumeric'
  | 'valueText'
  | 'valueBoolean'
  | 'valueDate'
>;

/**
 * The element's standing on the step that presents it, or `null` where the step draws none of its rows — FR-28 ruled it
 * out, or the step shows it only as another module's answer (`answeredIn`, task 79.3), which is not where it is answered.
 */
export function fieldStanding(input: {
  readonly elementKey: string;
  readonly module: string;
  readonly fields: readonly StandingRow[];
}): FieldStanding | null {
  const rows = input.fields.filter(
    (field) => field.elementKey === input.elementKey && field.applicable && field.answeredIn === null,
  );
  const first = rows[0];
  if (first === undefined) return null;
  return {
    elementKey: input.elementKey,
    module: input.module,
    dimensionKey: first.dimensionKey,
    ordinal: first.ordinal,
    answered: rows.some((row) => isAnswered(row)),
  };
}
