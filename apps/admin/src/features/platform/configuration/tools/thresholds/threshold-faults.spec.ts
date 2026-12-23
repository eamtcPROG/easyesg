import { APPLICABILITY_CONDITION } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { ROMANIAN } from '~/test/romanian-format';
import { NUMBER_FAULT } from '../editing/typed-decimal';
import { THRESHOLD_FIELD, thresholdFaults, thresholdFaultsInDraft, thresholdFieldId } from './threshold-faults';
import { NEW_THRESHOLD, type ThresholdRule } from './threshold-rules';

const faults = (rule: Partial<ThresholdRule>) =>
  thresholdFaults({ rules: [{ id: 'r', value: { ...NEW_THRESHOLD, elements: ['A'], question: 'Q', ...rule } }], format: ROMANIAN });
const fields = (rule: Partial<ThresholdRule>) => faults(rule).map((fault) => fault.field);

describe('what a threshold still lacks', () => {
  it('is what its kind needs and does not have', () => {
    expect(fields({})).toEqual([]);
    expect(fields(NEW_THRESHOLD)).toEqual([THRESHOLD_FIELD.ELEMENTS, THRESHOLD_FIELD.QUESTION]);
    expect(fields({ kind: APPLICABILITY_CONDITION.MEMBER_WITHIN })).toEqual([THRESHOLD_FIELD.MEMBERS]);
    expect(fields({ kind: APPLICABILITY_CONDITION.ANY_ROW_ANSWERED, question: '' })).toEqual([THRESHOLD_FIELD.ANY_OF]);
    expect(fields({ kind: APPLICABILITY_CONDITION.NUMERIC_AT_LEAST })).toEqual([THRESHOLD_FIELD.THRESHOLD]);
    expect(fields({ kind: APPLICABILITY_CONDITION.NUMERIC_AT_LEAST, threshold: '0' })).toEqual([]);
  });

  it('keeps a draft from being saved only with a number nobody can read back', () => {
    const number = (threshold: string) => faults({ kind: APPLICABILITY_CONDITION.NUMERIC_AT_LEAST, threshold });
    expect(thresholdFaultsInDraft(number(''))).toEqual([]);
    expect(thresholdFaultsInDraft(number('5o'))).toEqual([
      { rule: 'r', field: THRESHOLD_FIELD.THRESHOLD, fault: NUMBER_FAULT.UNREAD, text: '5o' },
    ]);
  });

  it('gives every field an address of its own', () => {
    expect(thresholdFieldId({ rule: 'in-force-0', field: THRESHOLD_FIELD.THRESHOLD })).toBe('threshold-in-force-0-threshold');
  });
});
