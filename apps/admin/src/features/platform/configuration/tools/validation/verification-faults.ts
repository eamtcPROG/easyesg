import type { RuleMessage } from '@easyesg/contracts';
import type { DecimalFormatter } from '@easyesg/i18n';
import { CONDITION_KIND, RULE_KIND } from '@easyesg/validation';
import type { Item } from '../editing/edited-rows';
import { NUMBER_FAULT, isUnreadNumber, numberFaultIn, unreadIn } from '../editing/typed-decimal';
import { mayCarry, type VerificationRule } from './verification-rules';

/**
 * What a verification rule still lacks before the set can be published (task 295.4; UX-111; FR-73 item 3) — a field its
 * check needs, or a message some language has no words for. The rule's soundness is the api's reader's to say.
 */
export const VERIFICATION_FIELD = {
  QUESTIONS: 'questions',
  WHEN: 'when',
  WHEN_MEMBER: 'whenMember',
  TOTAL: 'total',
  WEIGHT: 'weight',
  MIN: 'min',
  MAX: 'max',
  PERCENT: 'percent',
  MESSAGE: 'message',
} as const;

export type VerificationField = (typeof VERIFICATION_FIELD)[keyof typeof VERIFICATION_FIELD];

export const VERIFICATION_FAULT = {
  ...NUMBER_FAULT,
  /** The message quotes a value this check does not give, or is not written in every language. */
  UNFIT: 'unfit',
} as const;

export type VerificationFaultKind = (typeof VERIFICATION_FAULT)[keyof typeof VERIFICATION_FAULT];

export interface VerificationFault {
  readonly rule: string;
  readonly field: VerificationField;
  /** Which of the rule's questions, where the field is one of theirs. */
  readonly index?: number;
  readonly fault: VerificationFaultKind;
  /** What was typed, where the fault is a number's. */
  readonly text?: string;
}

export const verificationFieldId = (input: {
  readonly rule: string;
  readonly field: VerificationField;
  readonly index?: number;
}): string => ['rule', input.rule, input.field, input.index ?? null].filter((part) => part !== null).join('-');

type Found = Omit<VerificationFault, 'rule'>;

const missing = (field: VerificationField, held: boolean): readonly Found[] =>
  held ? [] : [{ field, fault: VERIFICATION_FAULT.MISSING }];

const whenFaults = (rule: VerificationRule): readonly Found[] =>
  rule.when === null
    ? missing(VERIFICATION_FIELD.WHEN, rule.kind !== RULE_KIND.EXCLUSIVE)
    : [
        ...missing(VERIFICATION_FIELD.WHEN, rule.when.element !== ''),
        ...missing(VERIFICATION_FIELD.WHEN_MEMBER, rule.when.kind !== CONDITION_KIND.HAS_MEMBER || rule.when.member !== ''),
      ];

/** A number that may be left out, and must be one if it is not. */
const stated = (input: {
  readonly field: VerificationField;
  readonly text: string;
  readonly format: DecimalFormatter;
  readonly index?: number;
}): readonly Found[] => {
  const { field, text, index } = input;
  const fault = unreadIn(input);
  return fault === null ? [] : [{ field, fault, text, ...(index === undefined ? {} : { index }) }];
};

function ownFaults(rule: VerificationRule, format: DecimalFormatter): readonly Found[] {
  const questions = missing(VERIFICATION_FIELD.QUESTIONS, rule.questions.length > 0);
  switch (rule.kind) {
    case RULE_KIND.REQUIRED:
    case RULE_KIND.REQUIRED_ANY:
      return [...questions, ...whenFaults(rule)];
    case RULE_KIND.EXCLUSIVE:
      return [...whenFaults(rule), ...questions];
    case RULE_KIND.ROW_COMPLETE:
    case RULE_KIND.URL:
      return questions;
    case RULE_KIND.SUM:
      return [
        ...questions,
        ...rule.questions.flatMap((part, index) =>
          stated({ field: VERIFICATION_FIELD.WEIGHT, text: part.weight, format, index }),
        ),
        ...missing(VERIFICATION_FIELD.TOTAL, rule.total.element !== ''),
      ];
    case RULE_KIND.RANGE:
      return [
        ...questions,
        ...missing(VERIFICATION_FIELD.MIN, rule.min.trim() !== '' || rule.max.trim() !== ''),
        ...stated({ field: VERIFICATION_FIELD.MIN, text: rule.min, format }),
        ...stated({ field: VERIFICATION_FIELD.MAX, text: rule.max, format }),
      ];
    case RULE_KIND.YEAR_OVER_YEAR: {
      const found = numberFaultIn({ text: rule.percent, format, above: true });
      return found === null ? [] : [{ field: VERIFICATION_FIELD.PERCENT, ...found }];
    }
  }
}

function messageFaults(rule: VerificationRule, messages: ReadonlyMap<string, RuleMessage>): readonly Found[] {
  if (rule.message === '') return [{ field: VERIFICATION_FIELD.MESSAGE, fault: VERIFICATION_FAULT.MISSING }];
  const message = messages.get(rule.message);
  return message !== undefined && mayCarry({ kind: rule.kind, message })
    ? []
    : [{ field: VERIFICATION_FIELD.MESSAGE, fault: VERIFICATION_FAULT.UNFIT }];
}

export const verificationFaults = (input: {
  readonly rules: readonly Item<VerificationRule>[];
  readonly messages: ReadonlyMap<string, RuleMessage>;
  readonly format: DecimalFormatter;
}): readonly VerificationFault[] =>
  input.rules.flatMap(({ id, value }) =>
    [...ownFaults(value, input.format), ...messageFaults(value, input.messages)].map((found) => ({ rule: id, ...found })),
  );

export const verificationFaultsInDraft = (faults: readonly VerificationFault[]): readonly VerificationFault[] =>
  faults.filter(({ fault }) => fault !== VERIFICATION_FAULT.UNFIT && isUnreadNumber(fault));
