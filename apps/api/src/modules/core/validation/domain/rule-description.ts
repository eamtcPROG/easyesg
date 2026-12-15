import { RULE_KIND, elementsOf, type Rule } from '@easyesg/validation';
import type { RuleDescription } from '@api/contracts/rule-descriptions.port';

/**
 * What a rule checks, for naming it beside its count (task 69.4; §12.5.6's task-69 row (4)): its kind, and the field it
 * sits on — **a sum's total**, which is what a reader thinks of as wrong when its parts disagree, and any other rule's
 * first field. The year-over-year rule names no field, reading every figure.
 */
export function describeRule(rule: Rule): RuleDescription {
  const elementKey = rule.kind === RULE_KIND.SUM ? rule.total.element : (elementsOf(rule)[0] ?? null);
  return { kind: rule.kind, elementKey };
}
