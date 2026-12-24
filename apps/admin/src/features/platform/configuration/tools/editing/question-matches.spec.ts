import type { RuleQuestion } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { QUESTIONS_OFFERED, questionMatches } from './question-matches';

const question = (key: string, name: string, module = 'B1'): RuleQuestion => ({
  key,
  name,
  module,
  kind: null,
  rows: false,
  choices: null,
  breakdown: null,
  bySection: false,
});
const QUESTIONS = [
  question('method', 'Metoda de numărare a angajaților'),
  question('count', 'Numărul de angajați'),
  question('energy', 'Energia consumată', 'B3'),
];
const keys = (typed: string, without?: readonly string[]) =>
  questionMatches({ questions: QUESTIONS, typed, without }).map((each) => each.key);

describe('the questions a picker offers', () => {
  it('are found by a word of the name, the ones that begin with it first', () => {
    expect(keys('numar')).toEqual(['count', 'method']);
    expect(keys('')).toEqual(['method', 'count', 'energy']);
    expect(keys('xyz')).toEqual([]);
  });

  it('are found by a module’s code, and leave out what is chosen already', () => {
    expect(keys('b3')).toEqual(['energy']);
    expect(keys('numar', ['count'])).toEqual(['method']);
  });

  it('are no more than a list holds', () => {
    const many = Array.from({ length: QUESTIONS_OFFERED + 5 }, (_, index) => question(`${index}`, `Întrebarea ${index}`));
    expect(questionMatches({ questions: many, typed: 'intrebarea' })).toHaveLength(QUESTIONS_OFFERED);
  });
});
