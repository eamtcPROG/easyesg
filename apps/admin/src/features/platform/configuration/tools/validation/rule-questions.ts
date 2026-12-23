import type { RuleQuestion } from '@easyesg/contracts';
import { CONDITION_KIND, RULE_KIND, type ConditionKind, type RuleKind } from '@easyesg/validation';
import { isAnsweredByNumber, isAnsweredByText, isAnsweredByYesOrNo } from '../editing/answered-by';
import type { RuleWhen } from './verification-rules';

/**
 * Which questions a check may be about, and what a condition may ask of each (task 295.4) — so the pickers offer only
 * pairs that mean something: a sum adds numbers, an address is a text, and *includes* needs a list of choices.
 */
const anyQuestion = (): boolean => true;

const ABOUT: Readonly<Record<RuleKind, (question: RuleQuestion) => boolean>> = {
  [RULE_KIND.REQUIRED]: anyQuestion,
  [RULE_KIND.REQUIRED_ANY]: anyQuestion,
  [RULE_KIND.ROW_COMPLETE]: anyQuestion,
  [RULE_KIND.SUM]: isAnsweredByNumber,
  [RULE_KIND.RANGE]: isAnsweredByNumber,
  [RULE_KIND.URL]: isAnsweredByText,
  [RULE_KIND.EXCLUSIVE]: anyQuestion,
  [RULE_KIND.YEAR_OVER_YEAR]: isAnsweredByNumber,
};

export const mayBeAbout = (kind: RuleKind): ((question: RuleQuestion) => boolean) => ABOUT[kind];

/** What a condition on this question may be, the likeliest first. */
export function conditionKindsOf(question: RuleQuestion | undefined): readonly ConditionKind[] {
  if (question === undefined) return Object.values(CONDITION_KIND);
  if (isAnsweredByYesOrNo(question)) return [CONDITION_KIND.IS_TRUE, CONDITION_KIND.ANSWERED];
  return question.choices === null ? [CONDITION_KIND.ANSWERED] : [CONDITION_KIND.HAS_MEMBER, CONDITION_KIND.ANSWERED];
}

/** A condition on another question: of the kind it had where that question can answer it, with no choice made yet. */
export function whenOn(input: { readonly question: RuleQuestion; readonly before: RuleWhen | null }): RuleWhen {
  const kinds = conditionKindsOf(input.question);
  const kind = kinds.find((each) => each === input.before?.kind) ?? kinds[0] ?? CONDITION_KIND.ANSWERED;
  return { kind, element: input.question.key, member: '' };
}
