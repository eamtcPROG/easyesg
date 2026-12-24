import { RULE_KIND, selectsMembers } from '@easyesg/validation';
import { useFormatter, useTranslations } from 'use-intl';
import { NUMBER_FAULT, unreadIn } from '../../../tools/editing/typed-decimal';
import { VERIFICATION_FIELD, verificationFieldId } from '../../../tools/validation/verification-faults';
import { mayBeAbout } from '../../../tools/validation/rule-questions';
import { questionField, type RuleQuestionField } from '../../../tools/validation/verification-rules';
import { DecimalField } from '../../shared/fields/decimal-field';
import { QuestionList } from '../../shared/fields/question-list';
import { useVerificationFault } from '../shared/use-verification-fault';
import { VERIFICATION_MESSAGES } from '../shared/verification-messages';
import { MemberSelect } from './member-select';
import type { RulePart } from './rule-part';

/**
 * The questions a rule is about (task 295.4) — one for most, and as many as the check needs: a sum's parts, a row's
 * columns, what must stay empty. A question answered row by row may be asked of one row, and a sum may count a part more
 * than once or take it away.
 */
export function RuleQuestions({ id, rule, names, asked, onChange }: RulePart) {
  const t = useTranslations(`${VERIFICATION_MESSAGES}.details`);
  const format = useFormatter();
  const word = useVerificationFault();
  const field = VERIFICATION_FIELD.QUESTIONS;
  const change = (at: number, next: Partial<RuleQuestionField>) =>
    onChange({ ...rule, questions: rule.questions.map((each, index) => (index === at ? { ...each, ...next } : each)) });

  const beside = (index: number) => {
    const part = rule.questions[index];
    if (part === undefined) return null;
    const question = names.questions.get(part.element);
    const name = question?.name ?? t('unknown');
    return (
      <>
        {selectsMembers(rule.kind) && question?.breakdown != null ? (
          <div className="w-[180px] py-[var(--space-2)]">
            <MemberSelect
              label={t('rowOf', { question: name })}
              names={names}
              list={question.breakdown}
              value={part.member}
              whole={t('everyRow')}
              onChange={(member) => change(index, { member })}
            />
          </div>
        ) : null}
        {rule.kind === RULE_KIND.SUM ? (
          <div className="w-[96px] py-[var(--space-2)]">
            <DecimalField
              id={verificationFieldId({ rule: id, field: VERIFICATION_FIELD.WEIGHT, index })}
              label={t('weightOf', { question: name })}
              value={part.weight}
              fault={unreadIn({ text: part.weight, format })}
              asked={asked}
              trailing={<span className="text-[var(--text-muted)]">{t('times')}</span>}
              onChange={(weight) => change(index, { weight })}
            />
          </div>
        ) : null}
      </>
    );
  };

  return (
    <QuestionList
      id={verificationFieldId({ rule: id, field })}
      label={t(`questions.${rule.kind}`)}
      help={t('questionsHelp')}
      error={asked && rule.questions.length === 0 ? word({ field, fault: NUMBER_FAULT.MISSING }) : undefined}
      names={names}
      among={mayBeAbout(rule.kind)}
      values={rule.questions.map((each) => each.element)}
      beside={beside}
      onAdd={(element) => onChange({ ...rule, questions: [...rule.questions, questionField(element)] })}
      onRemove={(at) => onChange({ ...rule, questions: rule.questions.filter((_, index) => index !== at) })}
    />
  );
}
