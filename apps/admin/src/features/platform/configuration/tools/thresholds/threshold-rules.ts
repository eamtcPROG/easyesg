import {
  APPLICABILITY_CONDITION,
  isApplicabilityCondition,
  type ApplicabilityCondition,
  type RuleFamilySet,
} from '@easyesg/contracts';
import type { DecimalFormatter } from '@easyesg/i18n';
import { alignItems } from '../editing/align-items';
import type { Item } from '../editing/edited-rows';
import { inForceOf } from '../editing/in-force';
import type { WorkingSet } from '../editing/set-editor';
import { decimalTyped, sameNumber, typedDecimal } from '../editing/typed-decimal';

/**
 * The applicability thresholds between what the store holds and what A-05's table edits (task 295.3; FR-72): the
 * questions a rule asks for, and the answer that has it ask them.
 *
 * **Every kind's fields are held at once**, though a rule uses one kind's: an operator who tries another kind and goes
 * back finds what they had, and only the kind chosen goes out.
 */
export interface ThresholdRule {
  readonly elements: readonly string[];
  readonly kind: ApplicabilityCondition;
  /** The question whose answer decides — for every kind but *any of these*. */
  readonly question: string;
  /** The least answer that decides, as typed. */
  readonly threshold: string;
  /** The questions any one of which decides. */
  readonly anyOf: readonly string[];
  /** The choices, or the sector sections, any one of which decides. */
  readonly members: readonly string[];
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const texts = (value: unknown): readonly string[] =>
  Array.isArray(value) ? value.filter((each): each is string => typeof each === 'string') : [];

function readRule(raw: Readonly<Record<string, unknown>>, format: DecimalFormatter): ThresholdRule {
  const condition = isRecord(raw.condition) ? raw.condition : {};
  return {
    elements: texts(raw.elements),
    kind: isApplicabilityCondition(condition.kind) ? condition.kind : APPLICABILITY_CONDITION.IS_TRUE,
    question: typeof condition.elementKey === 'string' ? condition.elementKey : '',
    threshold: typedDecimal({ value: condition.threshold, format }),
    anyOf: texts(condition.elementKeys),
    members: texts(condition.members),
  };
}

const rulesIn = (payload: Readonly<Record<string, unknown>>, format: DecimalFormatter): readonly ThresholdRule[] =>
  (Array.isArray(payload.rules) ? payload.rules : []).filter(isRecord).map((raw) => readRule(raw, format));

const sameKeys = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((key) => b.includes(key));

/** Whether two rules say the same: the fields of the kind each is, and no other. */
export function sameThresholdRule(input: {
  readonly a: ThresholdRule;
  readonly b: ThresholdRule;
  readonly format: DecimalFormatter;
}): boolean {
  const { a, b, format } = input;
  if (a.kind !== b.kind || !sameKeys(a.elements, b.elements)) return false;
  switch (a.kind) {
    case APPLICABILITY_CONDITION.NUMERIC_AT_LEAST:
      return a.question === b.question && sameNumber({ a: a.threshold, b: b.threshold, format });
    case APPLICABILITY_CONDITION.ANY_ROW_ANSWERED:
      return sameKeys(a.anyOf, b.anyOf);
    case APPLICABILITY_CONDITION.MEMBER_WITHIN:
      return a.question === b.question && sameKeys(a.members, b.members);
    case APPLICABILITY_CONDITION.IS_TRUE:
      return a.question === b.question;
  }
}

/** The rules in force, each named by its place: the store gives them no name, and nothing else moves them. */
export const readThresholds = (input: {
  readonly payload: Readonly<Record<string, unknown>>;
  readonly format: DecimalFormatter;
}): readonly Item<ThresholdRule>[] =>
  rulesIn(input.payload, input.format).map((value, index) => ({ id: `in-force-${index}`, value }));

/** A draft's rules, each under the name of the rule in force it was. */
export const readDraftedThresholds = (input: {
  readonly payload: Readonly<Record<string, unknown>>;
  readonly base: readonly Item<ThresholdRule>[];
  readonly format: DecimalFormatter;
}): readonly Item<ThresholdRule>[] =>
  alignItems({
    base: input.base,
    values: rulesIn(input.payload, input.format),
    same: (a, b) => sameThresholdRule({ a, b, format: input.format }),
    subject: (rule) => [...rule.elements].sort().join(' '),
  });

/** What there is to edit: the draft where one is saved, set beside the rules in force, and those rules where none is. */
export function openThresholds(input: {
  readonly set: Pick<RuleFamilySet, 'revisions' | 'draft'>;
  readonly format: DecimalFormatter;
}): WorkingSet<ThresholdRule, null> {
  const { set, format } = input;
  const base = readThresholds({ payload: inForceOf(set)?.payload ?? {}, format });
  return {
    header: null,
    items: set.draft === null ? base : readDraftedThresholds({ payload: set.draft.payload, base, format }),
  };
}

function conditionOf(rule: ThresholdRule, format: DecimalFormatter): Record<string, unknown> {
  switch (rule.kind) {
    case APPLICABILITY_CONDITION.NUMERIC_AT_LEAST:
      return {
        kind: rule.kind,
        elementKey: rule.question,
        threshold: decimalTyped({ text: rule.threshold, format }) ?? '',
      };
    case APPLICABILITY_CONDITION.ANY_ROW_ANSWERED:
      return { kind: rule.kind, elementKeys: rule.anyOf };
    case APPLICABILITY_CONDITION.MEMBER_WITHIN:
      return { kind: rule.kind, elementKey: rule.question, members: rule.members };
    case APPLICABILITY_CONDITION.IS_TRUE:
      return { kind: rule.kind, elementKey: rule.question };
  }
}

export const thresholdsPayload = (input: {
  readonly rules: readonly Item<ThresholdRule>[];
  readonly format: DecimalFormatter;
}): Record<string, unknown> => ({
  rules: input.rules.map(({ value }) => ({ elements: value.elements, condition: conditionOf(value, input.format) })),
});

/** A rule the operator adds: asked for after a yes, the plainest of the four, with everything still to choose. */
export const NEW_THRESHOLD: ThresholdRule = {
  elements: [],
  kind: APPLICABILITY_CONDITION.IS_TRUE,
  question: '',
  threshold: '',
  anyOf: [],
  members: [],
};
