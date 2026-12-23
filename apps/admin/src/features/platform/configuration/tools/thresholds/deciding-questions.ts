import { APPLICABILITY_CONDITION, type ApplicabilityCondition, type RuleQuestion } from '@easyesg/contracts';
import { isAnsweredByNumber, isAnsweredByYesOrNo } from '../editing/answered-by';

/**
 * Which questions a condition may turn on (task 295.3), by how each is answered: at least so many asks for a number, a
 * choice for a list of choices, *yes* for a yes or a no, and *any of these* for what is written once per site. The
 * picker offers no other, so a condition that could never hold is not one an operator can write.
 */
const DECIDES: Readonly<Record<ApplicabilityCondition, (question: RuleQuestion) => boolean>> = {
  [APPLICABILITY_CONDITION.NUMERIC_AT_LEAST]: (question) => !question.rows && isAnsweredByNumber(question),
  [APPLICABILITY_CONDITION.MEMBER_WITHIN]: ({ choices, bySection, rows }) => !rows && (choices !== null || bySection),
  [APPLICABILITY_CONDITION.IS_TRUE]: (question) => !question.rows && isAnsweredByYesOrNo(question),
  [APPLICABILITY_CONDITION.ANY_ROW_ANSWERED]: ({ rows }) => rows,
};

export const decidesBy = (kind: ApplicabilityCondition): ((question: RuleQuestion) => boolean) => DECIDES[kind];
