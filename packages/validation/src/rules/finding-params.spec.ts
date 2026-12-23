import { describe, expect, it } from 'vitest';
import exclusive from '../../corpus/exclusive.json';
import range from '../../corpus/range.json';
import requiredAny from '../../corpus/required-any.json';
import required from '../../corpus/required.json';
import rowComplete from '../../corpus/row-complete.json';
import sum from '../../corpus/sum.json';
import url from '../../corpus/url.json';
import yearOverYear from '../../corpus/year-over-year.json';
import { evaluateRules } from './evaluate-rules.js';
import type { FieldValue } from './field-value.js';
import { FINDING_PARAMS, fillsMessage } from './finding-params.js';
import { RULE_SET_READ, readRuleSet } from './read-rule-set.js';
import { RULE_KIND, type RuleKind } from './rule-definition.js';

interface Case {
  readonly rules: unknown;
  readonly scope: readonly string[];
  readonly values: readonly FieldValue[];
  readonly prior?: readonly FieldValue[];
}

/** Every finding the shared corpus makes the interpreter raise, as the kind of its rule and the values it quotes. */
const raised = [exclusive, range, requiredAny, required, rowComplete, sum, url, yearOverYear]
  .flatMap((file) => (file as { cases: unknown }).cases as Case[])
  .flatMap((given) => {
    const reading = readRuleSet(given.rules);
    if (reading.outcome !== RULE_SET_READ.READ) throw new Error(`rules refused: ${JSON.stringify(reading.problems)}`);
    const kindOf = new Map(reading.ruleSet.rules.map((rule) => [rule.id, rule.kind]));
    return evaluateRules({
      ruleSet: reading.ruleSet,
      scope: new Set(given.scope),
      values: given.values,
      prior: given.prior,
    }).map((finding) => ({ kind: kindOf.get(finding.rule) as RuleKind, quoted: Object.keys(finding.params) }));
  });

/** What a message may count on (task 295) — held to what the interpreter fills, not to a second reading of it. */
describe('what a finding quotes', () => {
  it.each(Object.values(RULE_KIND))('%s fills exactly the values it says it does, in every finding', (kind) => {
    const findings = raised.filter((finding) => finding.kind === kind);
    expect(findings.length).toBeGreaterThan(0);
    for (const { quoted } of findings) {
      expect(quoted).toEqual(expect.arrayContaining([...FINDING_PARAMS[kind]]));
      // A bound the rule states is quoted beside the value and counted on by nothing.
      expect(quoted.filter((name) => !['min', 'max'].includes(name)).sort()).toEqual([...FINDING_PARAMS[kind]].sort());
    }
  });

  it('offers a message only where the rule fills each value it quotes', () => {
    expect(fillsMessage({ kind: RULE_KIND.SUM, quotes: ['parts', 'total'] })).toBe(true);
    expect(fillsMessage({ kind: RULE_KIND.REQUIRED, quotes: ['parts'] })).toBe(false);
    expect(fillsMessage({ kind: RULE_KIND.REQUIRED, quotes: [] })).toBe(true);
    // A range may state one bound alone, so a message quoting the other would leave it blank.
    expect(fillsMessage({ kind: RULE_KIND.RANGE, quotes: ['value', 'min'] })).toBe(false);
  });
});
