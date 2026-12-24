import { RULE_KIND, type RuleKind } from './rule-definition.js';

/**
 * **What a finding of each kind can quote** (task 295) — the names of the values the interpreter hands its message, so a
 * message is offered only to a rule that fills every place it leaves. *These figures come to … against a total of …*
 * under a required answer would reach a reader with its two figures blank, and nothing downstream could see it: the
 * catalogue is right, the rule is right, and the pair is wrong.
 *
 * Beside the kinds because the interpreter is what fills them; the spec evaluates one finding of each kind and holds
 * this to what came out.
 */
export const FINDING_PARAMS: Readonly<Record<RuleKind, readonly string[]>> = {
  [RULE_KIND.REQUIRED]: [],
  [RULE_KIND.REQUIRED_ANY]: [],
  [RULE_KIND.ROW_COMPLETE]: [],
  [RULE_KIND.SUM]: ['parts', 'total'],
  // Its two bounds are quoted only where the rule states them, so no message may count on either.
  [RULE_KIND.RANGE]: ['value'],
  [RULE_KIND.URL]: ['value'],
  [RULE_KIND.EXCLUSIVE]: [],
  [RULE_KIND.YEAR_OVER_YEAR]: ['current', 'prior', 'change'],
};

/** Whether a rule of this kind fills every value the message quotes. */
export const fillsMessage = (input: { readonly kind: RuleKind; readonly quotes: readonly string[] }): boolean =>
  input.quotes.every((name) => FINDING_PARAMS[input.kind].includes(name));
