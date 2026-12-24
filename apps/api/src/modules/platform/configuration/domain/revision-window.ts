import { RulesWindowInvalidError, RulesWindowUndatedError } from '../errors/rules-console.errors';
import { isDatedFamily, type RuleFamily, type RuleWindow } from '../models/rules-console.model';

/**
 * Refuses a window its family cannot have (task 295; FR-71, FR-72, FR-73) — a day on either side of a threshold or a
 * validation rule set, which apply with no end, or an end that is not after its start. Asked at a save as well as a
 * publication: a draft may be incomplete, and a window that could never be published is not incomplete.
 */
export function refuseImpossibleWindow(input: RuleWindow & { readonly family: RuleFamily }): void {
  const { validFrom, validTo } = input;
  if (!isDatedFamily(input.family) && (validFrom !== null || validTo !== null)) throw new RulesWindowUndatedError();
  if (validFrom !== null && validTo !== null && validTo <= validFrom) throw new RulesWindowInvalidError();
}
