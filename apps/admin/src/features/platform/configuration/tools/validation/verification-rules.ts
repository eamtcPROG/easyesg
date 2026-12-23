import type { RuleFamilySet, RuleMessage } from '@easyesg/contracts';
import { LOCALES, type DecimalFormatter } from '@easyesg/i18n';
import {
  ADMITTED_VERDICTS,
  CONDITION_KIND,
  RELATION,
  RULE_KIND,
  VERDICT,
  fillsMessage,
  isConditionKind,
  isRelation,
  isRuleKind,
  type ConditionKind,
  type Relation,
  type RuleKind,
  type Verdict,
} from '@easyesg/validation';
import type { Item } from '../editing/edited-rows';
import { inForceOf } from '../editing/in-force';
import type { WorkingSet } from '../editing/set-editor';
import { decimalTyped, percentOf, proportionOf, sameNumber, typedDecimal } from '../editing/typed-decimal';

/**
 * The verification rules between what the store holds and what A-05's table edits (task 295.4; FR-73, FR-74). The kinds
 * and what each admits are `@easyesg/validation`'s, which the interpreter runs by; what is here is their one editable
 * shape, and the way back.
 *
 * **One flat shape for the eight kinds**, every field held whichever is chosen, so an operator who changes a rule's
 * check keeps its questions and its condition, and one who changes it back has lost nothing. Only the chosen kind's
 * fields go out.
 */
export interface RuleQuestionField {
  readonly element: string;
  /** The row of a breakdown the rule is about, or the empty text for the question whole. */
  readonly member: string;
  /** How many times a sum counts this part, as typed: once where the store states none, and less than zero to take it away. */
  readonly weight: string;
}

export interface RuleWhen {
  readonly kind: ConditionKind;
  readonly element: string;
  readonly member: string;
}

export interface VerificationRule {
  readonly kind: RuleKind;
  readonly verdict: Verdict;
  readonly message: string;
  /** What the rule is about: its fields, a row's columns, a sum's parts, or what must stay empty. */
  readonly questions: readonly RuleQuestionField[];
  /** The answer it waits for, or `null` for always. */
  readonly when: RuleWhen | null;
  readonly total: RuleQuestionField;
  readonly relation: Relation;
  readonly min: string;
  readonly max: string;
  /** The change from last year past which a figure is questioned, as a percentage. */
  readonly percent: string;
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/** The verdicts a kind may give: one for most, and the sum's two. */
export const verdictsOf = (kind: RuleKind): readonly Verdict[] => ADMITTED_VERDICTS[kind];

/** How often a part is counted where nothing says otherwise — which is why it is not written out. */
const ONCE = '1';

export const questionField = (element = ''): RuleQuestionField => ({ element, member: '', weight: ONCE });

function readField(raw: unknown, format: DecimalFormatter): RuleQuestionField {
  if (typeof raw === 'string') return questionField(raw);
  const field = isRecord(raw) ? raw : {};
  return {
    element: text(field.element),
    member: text(field.member),
    weight: typedDecimal({ value: field.weight ?? ONCE, format }),
  };
}

const readWhen = (raw: unknown): RuleWhen | null =>
  isRecord(raw) && isConditionKind(raw.kind) ? { kind: raw.kind, element: text(raw.element), member: text(raw.member) } : null;

function readRule(raw: Readonly<Record<string, unknown>>, format: DecimalFormatter): VerificationRule {
  const kind = isRuleKind(raw.kind) ? raw.kind : RULE_KIND.REQUIRED;
  const about = [raw.fields, raw.elements, raw.parts, raw.empty].find(Array.isArray) ?? [];
  const typed = (value: unknown) => typedDecimal({ value, format });
  return {
    kind,
    verdict: verdictsOf(kind).find((verdict) => verdict === raw.verdict) ?? verdictsOf(kind)[0],
    message: text(raw.message),
    questions: about.map((field) => readField(field, format)),
    when: readWhen(raw.when),
    total: readField(raw.total, format),
    relation: isRelation(raw.relation) ? raw.relation : RELATION.EQUAL,
    min: typed(raw.min),
    max: typed(raw.max),
    percent: typed(percentOf(raw.proportion)),
  };
}

/** The rules, each under the identifier it has in the set — which a finding names it by, so it never changes. */
export const readVerificationRules = (input: {
  readonly payload: Readonly<Record<string, unknown>>;
  readonly format: DecimalFormatter;
}): readonly Item<VerificationRule>[] =>
  (Array.isArray(input.payload.rules) ? input.payload.rules : [])
    .filter(isRecord)
    .map((raw) => ({ id: text(raw.id), value: readRule(raw, input.format) }));

/** What there is to edit: the draft where one is saved, and the rules in force where none is. */
export const openVerifications = (input: {
  readonly set: Pick<RuleFamilySet, 'revisions' | 'draft'>;
  readonly format: DecimalFormatter;
}): WorkingSet<VerificationRule, null> => ({
  header: null,
  items: readVerificationRules({
    payload: input.set.draft?.payload ?? inForceOf(input.set)?.payload ?? {},
    format: input.format,
  }),
});

const whenOut = ({ kind, element, member }: RuleWhen) =>
  kind === CONDITION_KIND.HAS_MEMBER ? { kind, element, member } : { kind, element };

/** The kind's own fields, as `@easyesg/validation`'s definitions name them. */
function ownFields(rule: VerificationRule, format: DecimalFormatter): Record<string, unknown> {
  const decimal = (value: string) => decimalTyped({ text: value, format });
  const field = ({ element, member }: RuleQuestionField) => (member === '' ? { element } : { element, member });
  const stated = ({ name, value }: { readonly name: string; readonly value: string }) => {
    const read = decimal(value);
    return read === null ? {} : { [name]: read };
  };
  const when = rule.when === null ? {} : { when: whenOut(rule.when) };
  switch (rule.kind) {
    case RULE_KIND.REQUIRED:
    case RULE_KIND.REQUIRED_ANY:
      return { fields: rule.questions.map(field), ...when };
    case RULE_KIND.ROW_COMPLETE:
      return { elements: rule.questions.map(({ element }) => element) };
    case RULE_KIND.SUM:
      return {
        parts: rule.questions.map((part) => ({
          ...field(part),
          ...(sameNumber({ a: part.weight, b: ONCE, format }) ? {} : stated({ name: 'weight', value: part.weight })),
        })),
        total: field(rule.total),
        relation: rule.relation,
      };
    case RULE_KIND.RANGE:
      return { fields: rule.questions.map(field), ...stated({ name: 'min', value: rule.min }), ...stated({ name: 'max', value: rule.max }) };
    case RULE_KIND.URL:
      return { fields: rule.questions.map(field) };
    case RULE_KIND.EXCLUSIVE:
      return { ...when, empty: rule.questions.map(({ element }) => element) };
    case RULE_KIND.YEAR_OVER_YEAR: {
      const percent = decimal(rule.percent);
      return { proportion: percent === null ? '' : proportionOf(percent) };
    }
  }
}

const ruleOut = ({ id, value }: Item<VerificationRule>, format: DecimalFormatter) => ({
  id,
  kind: value.kind,
  verdict: value.verdict,
  message: value.message,
  ...ownFields(value, format),
});

export const verificationPayload = (input: {
  readonly rules: readonly Item<VerificationRule>[];
  readonly format: DecimalFormatter;
}): Record<string, unknown> => ({ rules: input.rules.map((rule) => ruleOut(rule, input.format)) });

/** Whether two rules say the same: what each would go out as, so a field its kind does not use is no difference. */
export const sameVerificationRule = (input: {
  readonly a: VerificationRule;
  readonly b: VerificationRule;
  readonly format: DecimalFormatter;
}): boolean => {
  const out = (value: VerificationRule) => JSON.stringify(ruleOut({ id: '', value }, input.format));
  return out(input.a) === out(input.b);
};

/** Whether a rule of this kind may carry the message: it fills what the message quotes, and every language has it. */
export const mayCarry = (input: { readonly kind: RuleKind; readonly message: RuleMessage }): boolean =>
  fillsMessage({ kind: input.kind, quotes: input.message.quotes }) &&
  LOCALES.every((locale) => input.message.locales.includes(locale));

/** A rule asked for another check: its questions stay, and a result or a message the new check cannot give goes. */
export function withKind(input: {
  readonly rule: VerificationRule;
  readonly kind: RuleKind;
  readonly messages: ReadonlyMap<string, RuleMessage>;
}): VerificationRule {
  const { rule, kind } = input;
  const message = input.messages.get(rule.message);
  return {
    ...rule,
    kind,
    verdict: verdictsOf(kind).find((verdict) => verdict === rule.verdict) ?? verdictsOf(kind)[0],
    message: message !== undefined && fillsMessage({ kind, quotes: message.quotes }) ? rule.message : '',
  };
}

export const NEW_VERIFICATION_RULE: VerificationRule = {
  kind: RULE_KIND.REQUIRED,
  verdict: VERDICT.MISSING_VALUE,
  message: '',
  questions: [],
  when: null,
  total: questionField(),
  relation: RELATION.EQUAL,
  min: '',
  max: '',
  percent: '',
};
