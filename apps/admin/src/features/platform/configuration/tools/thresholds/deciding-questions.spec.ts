import { APPLICABILITY_CONDITION, type RuleQuestion } from '@easyesg/contracts';
import { expect, it } from 'vitest';
import { decidesBy } from './deciding-questions';

const question = (key: string, answered: Partial<RuleQuestion>): RuleQuestion => ({
  key,
  name: key,
  module: 'B1',
  kind: null,
  rows: false,
  choices: null,
  breakdown: null,
  bySection: false,
  ...answered,
});
const QUESTIONS = [
  question('headcount', { kind: 'numeric' }),
  question('policy', { kind: 'boolean' }),
  question('form', { kind: 'enumeration', choices: 'forms' }),
  question('sector', { kind: 'enumeration_set', bySection: true }),
  question('city', { kind: 'text', rows: true }),
  question('area', { kind: 'numeric', rows: true }),
];

it.each([
  [APPLICABILITY_CONDITION.NUMERIC_AT_LEAST, ['headcount']],
  [APPLICABILITY_CONDITION.IS_TRUE, ['policy']],
  [APPLICABILITY_CONDITION.MEMBER_WITHIN, ['form', 'sector']],
  [APPLICABILITY_CONDITION.ANY_ROW_ANSWERED, ['city', 'area']],
])('%s turns on the questions answered that way', (kind, keys) => {
  expect(QUESTIONS.filter(decidesBy(kind)).map((each) => each.key)).toEqual(keys);
});
