import type { RuleQuestion } from '@easyesg/contracts';
import { CONDITION_KIND, RULE_KIND } from '@easyesg/validation';
import { describe, expect, it } from 'vitest';
import { conditionKindsOf, mayBeAbout, whenOn } from './rule-questions';

const question = (answered: Partial<RuleQuestion>): RuleQuestion => ({
  key: 'asked',
  name: 'Întrebare',
  module: 'B1',
  kind: 'text',
  rows: false,
  choices: null,
  breakdown: null,
  bySection: false,
  ...answered,
});
const FORM = question({ key: 'form', kind: 'enumeration', choices: 'forms' });

describe('the questions a check may be about', () => {
  it('are numbers for a sum and texts for an address, and any for an answer required', () => {
    expect(mayBeAbout(RULE_KIND.SUM)(question({ kind: 'monetary' }))).toBe(true);
    expect(mayBeAbout(RULE_KIND.SUM)(question({}))).toBe(false);
    expect(mayBeAbout(RULE_KIND.URL)(question({}))).toBe(true);
    expect(mayBeAbout(RULE_KIND.URL)(FORM)).toBe(false);
    expect(mayBeAbout(RULE_KIND.REQUIRED)(question({ kind: null }))).toBe(true);
  });
});

describe('a condition', () => {
  it('asks a yes of a yes or no, a choice of a list, and an answer of any', () => {
    expect(conditionKindsOf(question({ kind: 'boolean' }))).toEqual([CONDITION_KIND.IS_TRUE, CONDITION_KIND.ANSWERED]);
    expect(conditionKindsOf(FORM)).toEqual([CONDITION_KIND.HAS_MEMBER, CONDITION_KIND.ANSWERED]);
    expect(conditionKindsOf(question({ kind: 'numeric' }))).toEqual([CONDITION_KIND.ANSWERED]);
  });

  it('moved to another question keeps its kind where that question answers it, and never its choice', () => {
    const before = { kind: CONDITION_KIND.ANSWERED, element: 'old', member: 'A' };
    expect(whenOn({ question: FORM, before })).toEqual({ kind: CONDITION_KIND.ANSWERED, element: 'form', member: '' });
    expect(whenOn({ question: FORM, before: { ...before, kind: CONDITION_KIND.IS_TRUE } }).kind).toBe(CONDITION_KIND.HAS_MEMBER);
    expect(whenOn({ question: FORM, before: null }).kind).toBe(CONDITION_KIND.HAS_MEMBER);
  });
});
