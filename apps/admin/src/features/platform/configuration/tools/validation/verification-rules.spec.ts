import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RuleMessage } from '@easyesg/contracts';
import { CONDITION_KIND, RELATION, RULE_KIND, VERDICT, readRuleSet } from '@easyesg/validation';
import { describe, expect, it } from 'vitest';
import { ROMANIAN } from '~/test/romanian-format';
import {
  NEW_VERIFICATION_RULE,
  mayCarry,
  questionField,
  readVerificationRules,
  sameVerificationRule,
  verificationPayload,
  verdictsOf,
  withKind,
  type VerificationRule,
} from './verification-rules';

/** The rules the platform ships — all sixty, so what is proven is the set in force and not an example of it. */
const SEED = JSON.parse(
  readFileSync(join(import.meta.dirname, '../../../../../../../../config/seed/validation-rule-set.vsme.json'), 'utf8'),
) as { readonly rules: readonly Record<string, unknown>[] };
const read = (rules: readonly unknown[]) => readVerificationRules({ payload: { rules }, format: ROMANIAN });
const write = (rules: ReturnType<typeof read>) => verificationPayload({ rules, format: ROMANIAN });

describe('the verification rules in the table', () => {
  it('go back out as the store holds them, each under its own identifier', () => {
    const { rules } = SEED;
    const items = read(rules);
    expect(items.map((item) => item.id)).toEqual(rules.map((rule) => rule.id));
    // The reader's verdict on both, not a comparison of spellings: `"A"` and `{ "element": "A" }` are one field to it.
    expect(readRuleSet(write(items))).toEqual(readRuleSet(SEED));
  });

  it('carry the fields of the kinds no shipped rule has', () => {
    const rules = [
      {
        id: 'range',
        kind: 'range',
        verdict: verdictsOf(RULE_KIND.RANGE)[0],
        message: 'm',
        fields: [{ element: 'A', member: 'b' }],
        min: '0.5',
      },
      {
        id: 'sum',
        kind: 'sum',
        verdict: verdictsOf(RULE_KIND.SUM)[0],
        message: 'm',
        parts: [{ element: 'A', weight: '2' }, { element: 'B' }],
        total: { element: 'T' },
        relation: RELATION.EQUAL,
      },
    ];
    expect(write(read(rules))).toEqual({ rules });
    expect(read(rules)[0].value).toMatchObject({ min: '0,5', max: '' });
    expect(read(rules)[1].value.questions.map((part) => part.weight)).toEqual(['2', '1']);
  });

  it('show a year-on-year limit as a percentage and store it as a proportion', () => {
    const [rule] = read([{ id: 'y', kind: 'year_over_year', verdict: VERDICT.VALUE_INCONSISTENCY, message: 'm', proportion: '0.5' }]);
    expect(rule.value.percent).toBe('50');
    expect(write([{ id: 'y', value: { ...rule.value, percent: '12,5' } }]).rules).toEqual([
      expect.objectContaining({ proportion: '0.125' }),
    ]);
  });

  it('read a draft saved half written', () => {
    expect(read([{ id: 'x' }])).toEqual([{ id: 'x', value: NEW_VERIFICATION_RULE }]);
    expect(readVerificationRules({ payload: {}, format: ROMANIAN })).toEqual([]);
  });
});

describe('a rule changed', () => {
  const rule: VerificationRule = {
    ...NEW_VERIFICATION_RULE,
    message: 'plain',
    questions: [questionField('A')],
    when: { kind: CONDITION_KIND.IS_TRUE, element: 'Q', member: '' },
  };
  const message = (key: string, quotes: readonly string[]): readonly [string, RuleMessage] => [
    key,
    { key, happened: '', consequence: '', action: '', quotes: [...quotes], locales: ['ro', 'en', 'ru'] },
  ];
  const messages = new Map([message('plain', []), message('sums', ['total'])]);

  it('is the same while what it goes out as is', () => {
    const same = (other: Partial<VerificationRule>) =>
      sameVerificationRule({ a: rule, b: { ...rule, ...other }, format: ROMANIAN });
    expect(same({ percent: '50', min: '1' })).toBe(true);
    expect(same({ when: null })).toBe(false);
    expect(same({ message: 'other' })).toBe(false);
  });

  it('asked for another check keeps its questions, and drops what the new one cannot give', () => {
    const url = withKind({ rule, kind: RULE_KIND.URL, messages });
    expect(url.questions).toEqual(rule.questions);
    expect(url.verdict).toBe(VERDICT.INVALID_URL);
    expect(url.message).toBe('plain');
    expect(withKind({ rule: { ...rule, message: 'gone' }, kind: RULE_KIND.URL, messages }).message).toBe('');
  });

  it('may carry only a message written in every language', () => {
    const [, whole] = message('plain', []);
    expect(mayCarry({ kind: RULE_KIND.REQUIRED, message: whole })).toBe(true);
    expect(mayCarry({ kind: RULE_KIND.REQUIRED, message: { ...whole, locales: ['ro', 'en'] } })).toBe(false);
    expect(mayCarry({ kind: RULE_KIND.REQUIRED, message: { ...whole, quotes: ['nothing-gives-this'] } })).toBe(false);
  });
});
