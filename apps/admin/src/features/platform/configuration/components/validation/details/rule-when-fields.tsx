import { Select } from '@easyesg/ui';
import { CONDITION_KIND, RULE_KIND } from '@easyesg/validation';
import { useTranslations } from 'use-intl';
import { NUMBER_FAULT } from '../../../tools/editing/typed-decimal';
import { conditionKindsOf, whenOn } from '../../../tools/validation/rule-questions';
import { VERIFICATION_FIELD, verificationFieldId, type VerificationField } from '../../../tools/validation/verification-faults';
import { FieldGroup } from '../../shared/fields/field-group';
import { QuestionPicker } from '../../shared/fields/question-picker';
import { RemoveButton } from '../../shared/fields/remove-button';
import { useVerificationFault } from '../shared/use-verification-fault';
import { VERIFICATION_MESSAGES } from '../shared/verification-messages';
import { MemberSelect } from './member-select';
import type { RulePart } from './rule-part';

/**
 * *Only when* (task 295.4; `A-05-validation`): another question, what its answer must be, and — for a choice — which.
 * With no question chosen the rule always applies, which the field says; a check that is about one answer ruling out
 * others has no *always*. **The three wrap by what each needs, not by the window**: opened beside the message, they have
 * half a row that is itself narrower than the window says, and a column too thin for its answer lets the words out of it.
 */
export function RuleWhenFields({ id, rule, names, asked, onChange }: RulePart) {
  const t = useTranslations(`${VERIFICATION_MESSAGES}.details`);
  const tWhen = useTranslations(`${VERIFICATION_MESSAGES}.when`);
  const word = useVerificationFault();
  const { when } = rule;
  const question = names.questions.get(when?.element ?? '');
  const required = rule.kind === RULE_KIND.EXCLUSIVE;
  const errorOf = (field: VerificationField, held: boolean) =>
    asked && !held ? word({ field, fault: NUMBER_FAULT.MISSING }) : undefined;

  return (
    <FieldGroup legend={tWhen('legend')}>
      <div className="flex items-start gap-[var(--space-3)]">
        <div className="flex min-w-0 flex-1 flex-wrap items-start gap-[var(--space-3)]">
          <div className="min-w-0 flex-[1.4_1_160px]">
            <QuestionPicker
              id={verificationFieldId({ rule: id, field: VERIFICATION_FIELD.WHEN })}
              label={t('whenQuestion')}
              labelHidden
              help={when === null && !required ? t('whenAlways') : undefined}
              error={errorOf(VERIFICATION_FIELD.WHEN, !required || (when !== null && when.element !== ''))}
              names={names}
              among={(each) => !each.rows}
              value={when?.element ?? ''}
              onChoose={(key) => {
                const chosen = names.questions.get(key);
                if (chosen !== undefined && key !== when?.element) onChange({ ...rule, when: whenOn({ question: chosen, before: when }) });
              }}
            />
          </div>
          {when === null ? null : (
            <div className="min-w-0 flex-[0_0_120px]">
              <Select
                label={t('whenKind')}
                labelHidden
                value={when.kind}
                options={conditionKindsOf(question).map((kind) => ({ value: kind, label: tWhen(`kinds.${kind}`) }))}
                onValueChange={(chosen) => {
                  const kind = conditionKindsOf(question).find((each) => each === chosen);
                  if (kind !== undefined) onChange({ ...rule, when: { ...when, kind } });
                }}
              />
            </div>
          )}
          {when?.kind === CONDITION_KIND.HAS_MEMBER ? (
            <div className="min-w-0 flex-[1_1_140px]">
              <MemberSelect
                id={verificationFieldId({ rule: id, field: VERIFICATION_FIELD.WHEN_MEMBER })}
                label={t('whenMember')}
                names={names}
                list={question?.choices ?? null}
                value={when.member}
                error={errorOf(VERIFICATION_FIELD.WHEN_MEMBER, when.member !== '')}
                onChange={(member) => onChange({ ...rule, when: { ...when, member } })}
              />
            </div>
          ) : null}
        </div>
        {when === null || required ? null : (
          <span className="pt-[var(--space-2)]">
            <RemoveButton label={t('whenRemove')} onRemove={() => onChange({ ...rule, when: null })} />
          </span>
        )}
      </div>
    </FieldGroup>
  );
}
