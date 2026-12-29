import type { FieldValue } from '@easyesg/validation';
import type { ListRows } from '@api/modules/core/disclosure/domain/list-rows';

/**
 * What a report's validation evaluates over (task 41.2): its stored answers, and the elements in its scope with the
 * modules each counts in — applicability (FR-28), omissions whole and by section (FR-31, task-41 row (4)) and the
 * report's own scope (FR-177) all applied. **`core/disclosure` computes it**, since every one of those is that module's
 * (`WizardService.evaluationScope`), so a run and the wizard cannot read a report's shape two ways.
 */
export interface EvaluationScope {
  readonly values: readonly FieldValue[];
  readonly scope: ReadonlyMap<string, readonly string[]>;
  /** The modules its roll-up lists, in the standard's order — waiting ones included (FR-41 item 2). */
  readonly modules: readonly string[];
  /**
   * The derivation inputs feeding a figure in scope (task 254): each input's key, the modules of the figure it feeds,
   * and what the reporter stored — read into the run as fields by `withDerivationInputs`.
   */
  readonly inputs: readonly { readonly key: string; readonly modules: readonly string[]; readonly value: string | null }[];
  /** The rows the report's lists hold (task 313), which place a finding on one and drop it once the row is removed. */
  readonly rows: ListRows;
}

export interface EvaluationScopes {
  evaluationScope(query: { readonly reportId: string }): Promise<EvaluationScope>;
}

export const EVALUATION_SCOPES = Symbol('EVALUATION_SCOPES');
