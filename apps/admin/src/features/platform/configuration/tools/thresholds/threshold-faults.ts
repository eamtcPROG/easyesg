import { APPLICABILITY_CONDITION } from '@easyesg/contracts';
import type { DecimalFormatter } from '@easyesg/i18n';
import type { Item } from '../editing/edited-rows';
import { NUMBER_FAULT, isUnreadNumber, numberFaultIn, type NumberFault } from '../editing/typed-decimal';
import type { ThresholdRule } from './threshold-rules';

/**
 * What a threshold still lacks before the set can be published (task 295.3; UX-111) — questions, a condition's question,
 * its number or its choices. Whether the rule is a sound one is the api's to say, as for the factors.
 */
export const THRESHOLD_FIELD = {
  ELEMENTS: 'elements',
  QUESTION: 'question',
  THRESHOLD: 'threshold',
  ANY_OF: 'anyOf',
  MEMBERS: 'members',
} as const;

export type ThresholdField = (typeof THRESHOLD_FIELD)[keyof typeof THRESHOLD_FIELD];

export interface ThresholdFault {
  readonly rule: string;
  readonly field: ThresholdField;
  readonly fault: NumberFault;
  /** What was typed, where the fault is a number's. */
  readonly text?: string;
}

export const thresholdFieldId = (input: { readonly rule: string; readonly field: ThresholdField }): string =>
  `threshold-${input.rule}-${input.field}`;

const conditionFaults = (rule: ThresholdRule, format: DecimalFormatter): readonly Omit<ThresholdFault, 'rule'>[] => {
  const missing = (field: ThresholdField, held: boolean) => (held ? [] : [{ field, fault: NUMBER_FAULT.MISSING }]);
  const question = missing(THRESHOLD_FIELD.QUESTION, rule.question !== '');
  switch (rule.kind) {
    case APPLICABILITY_CONDITION.NUMERIC_AT_LEAST: {
      const found = numberFaultIn({ text: rule.threshold, format, above: false });
      return [...question, ...(found === null ? [] : [{ field: THRESHOLD_FIELD.THRESHOLD, ...found }])];
    }
    case APPLICABILITY_CONDITION.ANY_ROW_ANSWERED:
      return missing(THRESHOLD_FIELD.ANY_OF, rule.anyOf.length > 0);
    case APPLICABILITY_CONDITION.MEMBER_WITHIN:
      return [...question, ...missing(THRESHOLD_FIELD.MEMBERS, rule.members.length > 0)];
    case APPLICABILITY_CONDITION.IS_TRUE:
      return question;
  }
};

export const thresholdFaults = (input: {
  readonly rules: readonly Item<ThresholdRule>[];
  readonly format: DecimalFormatter;
}): readonly ThresholdFault[] =>
  input.rules.flatMap(({ id, value }) => [
    ...(value.elements.length === 0 ? [{ rule: id, field: THRESHOLD_FIELD.ELEMENTS, fault: NUMBER_FAULT.MISSING }] : []),
    ...conditionFaults(value, input.format).map((fault) => ({ rule: id, ...fault })),
  ]);

export const thresholdFaultsInDraft = (faults: readonly ThresholdFault[]): readonly ThresholdFault[] =>
  faults.filter(({ fault }) => isUnreadNumber(fault));
