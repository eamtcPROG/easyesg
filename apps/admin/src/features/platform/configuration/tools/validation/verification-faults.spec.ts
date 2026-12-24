import type { RuleMessage } from '@easyesg/contracts';
import { CONDITION_KIND, RULE_KIND } from '@easyesg/validation';
import { describe, expect, it } from 'vitest';
import { ROMANIAN } from '~/test/romanian-format';
import {
  VERIFICATION_FAULT,
  VERIFICATION_FIELD,
  verificationFaults,
  verificationFaultsInDraft,
  verificationFieldId,
} from './verification-faults';
import { NEW_VERIFICATION_RULE, questionField, type VerificationRule } from './verification-rules';

const MESSAGE: RuleMessage = { key: 'm', happened: '', consequence: '', action: '', quotes: [], locales: ['ro', 'en', 'ru'] };
const WHOLE: VerificationRule = { ...NEW_VERIFICATION_RULE, message: 'm', questions: [questionField('A')] };
const faults = (rule: Partial<VerificationRule>, message: RuleMessage = MESSAGE) =>
  verificationFaults({
    rules: [{ id: 'r', value: { ...WHOLE, ...rule } }],
    messages: new Map([[message.key, message]]),
    format: ROMANIAN,
  });
const fields = (rule: Partial<VerificationRule>) => faults(rule).map((fault) => fault.field);

describe('what a verification rule still lacks', () => {
  it('is what its check needs and does not have', () => {
    expect(fields({})).toEqual([]);
    expect(fields(NEW_VERIFICATION_RULE)).toEqual([VERIFICATION_FIELD.QUESTIONS, VERIFICATION_FIELD.MESSAGE]);
    expect(fields({ kind: RULE_KIND.SUM })).toEqual([VERIFICATION_FIELD.TOTAL]);
    expect(fields({ kind: RULE_KIND.RANGE })).toEqual([VERIFICATION_FIELD.MIN]);
    expect(fields({ kind: RULE_KIND.RANGE, max: '5' })).toEqual([]);
    expect(fields({ kind: RULE_KIND.YEAR_OVER_YEAR, questions: [], percent: '0' })).toEqual([VERIFICATION_FIELD.PERCENT]);
  });

  it('is the condition of a rule that depends on one', () => {
    expect(fields({ kind: RULE_KIND.EXCLUSIVE })).toEqual([VERIFICATION_FIELD.WHEN]);
    expect(fields({ when: { kind: CONDITION_KIND.HAS_MEMBER, element: '', member: '' } })).toEqual([
      VERIFICATION_FIELD.WHEN,
      VERIFICATION_FIELD.WHEN_MEMBER,
    ]);
    expect(fields({ when: { kind: CONDITION_KIND.ANSWERED, element: 'Q', member: '' } })).toEqual([]);
  });

  it('is a language its message is not written in', () => {
    expect(faults({}, { ...MESSAGE, locales: ['ro', 'en'] })).toEqual([
      { rule: 'r', field: VERIFICATION_FIELD.MESSAGE, fault: VERIFICATION_FAULT.UNFIT },
    ]);
  });

  it('keeps a draft from being saved only with a number nobody can read back', () => {
    expect(verificationFaultsInDraft(faults(NEW_VERIFICATION_RULE))).toEqual([]);
    const parts = [questionField('A'), { ...questionField('B'), weight: 'x' }];
    expect(verificationFaultsInDraft(faults({ kind: RULE_KIND.SUM, questions: parts }))).toEqual([
      { rule: 'r', field: VERIFICATION_FIELD.WEIGHT, index: 1, fault: VERIFICATION_FAULT.UNREAD, text: 'x' },
    ]);
  });

  it('gives every field an address of its own', () => {
    expect(verificationFieldId({ rule: 'r', field: VERIFICATION_FIELD.WEIGHT, index: 1 })).toBe('rule-r-weight-1');
    expect(verificationFieldId({ rule: 'r', field: VERIFICATION_FIELD.MESSAGE })).toBe('rule-r-message');
  });
});
