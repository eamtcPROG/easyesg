import { describe, expect, it } from 'vitest';
import {
  CONDITION_KIND,
  RELATION,
  RULE_KIND,
  isConditionKind,
  isRelation,
  isRuleKind,
  selectsMembers,
  takesCondition,
} from './rule-definition.js';

/** The narrowings a rule set read from the store needs, beside the vocabularies they narrow to. */
describe('isRuleKind', () => {
  it('admits every kind the vocabulary declares', () => {
    for (const kind of Object.values(RULE_KIND)) expect(isRuleKind(kind)).toBe(true);
  });

  it('refuses anything else, a kind in the wrong case included', () => {
    for (const value of ['regex', 'REQUIRED', '', undefined, 1]) expect(isRuleKind(value)).toBe(false);
  });
});

describe('isRelation', () => {
  it('admits every relation the vocabulary declares', () => {
    for (const relation of Object.values(RELATION)) expect(isRelation(relation)).toBe(true);
  });

  it('refuses anything else', () => {
    for (const value of ['greater_than', 'EQUAL', '', null, true]) expect(isRelation(value)).toBe(false);
  });
});

describe('isConditionKind', () => {
  it('admits every condition the vocabulary declares, and nothing else', () => {
    for (const kind of Object.values(CONDITION_KIND)) expect(isConditionKind(kind)).toBe(true);
    for (const value of ['greater_than', 'ANSWERED', '', null, 1]) expect(isConditionKind(value)).toBe(false);
  });
});

/** What an editor asks of a kind before it draws a field — read off the definitions, so a kind given one is drawn it. */
describe('what a kind’s rules carry', () => {
  const kinds = (test: (kind: (typeof RULE_KIND)[keyof typeof RULE_KIND]) => boolean) => Object.values(RULE_KIND).filter(test);

  it('waits for another answer in three kinds', () => {
    expect(kinds(takesCondition)).toEqual(['required', 'required_any', 'exclusive']);
  });

  it('may be about one member wherever its fields are selectors', () => {
    expect(kinds(selectsMembers)).toEqual(['required', 'required_any', 'sum', 'range', 'url']);
  });
});
