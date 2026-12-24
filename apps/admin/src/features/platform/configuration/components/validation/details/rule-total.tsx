import { Select } from '@easyesg/ui';
import { RELATION, isRelation } from '@easyesg/validation';
import { useTranslations } from 'use-intl';
import { isAnsweredByNumber } from '../../../tools/editing/answered-by';
import { NUMBER_FAULT } from '../../../tools/editing/typed-decimal';
import { VERIFICATION_FIELD, verificationFieldId } from '../../../tools/validation/verification-faults';
import { FieldGroup } from '../../shared/fields/field-group';
import { QuestionPicker } from '../../shared/fields/question-picker';
import { useVerificationFault } from '../shared/use-verification-fault';
import { VERIFICATION_MESSAGES } from '../shared/verification-messages';
import { MemberSelect } from './member-select';
import type { RulePart } from './rule-part';

/** What a sum is held to (task 295.4): how its parts stand to the total, and the figure that is the total. */
export function RuleTotal({ id, rule, names, asked, onChange }: RulePart) {
  const t = useTranslations(`${VERIFICATION_MESSAGES}.details`);
  const word = useVerificationFault();
  const field = VERIFICATION_FIELD.TOTAL;
  const total = names.questions.get(rule.total.element);
  return (
    <FieldGroup legend={t('total')}>
      <div className="flex flex-wrap items-start gap-[var(--space-3)]">
        <div className="min-w-0 flex-[1_1_140px]">
          <Select
            label={t('relation')}
            labelHidden
            value={rule.relation}
            options={Object.values(RELATION).map((relation) => ({ value: relation, label: t(`relations.${relation}`) }))}
            onValueChange={(relation) => {
              if (isRelation(relation)) onChange({ ...rule, relation });
            }}
          />
        </div>
        <div className="min-w-0 flex-[1.6_1_180px]">
          <QuestionPicker
            id={verificationFieldId({ rule: id, field })}
            label={t('totalQuestion')}
            labelHidden
            error={asked && rule.total.element === '' ? word({ field, fault: NUMBER_FAULT.MISSING }) : undefined}
            names={names}
            among={isAnsweredByNumber}
            value={rule.total.element}
            onChoose={(element) => {
              if (element !== rule.total.element) onChange({ ...rule, total: { ...rule.total, element, member: '' } });
            }}
          />
        </div>
      </div>
      {total?.breakdown == null ? null : (
        <MemberSelect
          label={t('rowOf', { question: total.name })}
          names={names}
          list={total.breakdown}
          value={rule.total.member}
          whole={t('everyRow')}
          onChange={(member) => onChange({ ...rule, total: { ...rule.total, member } })}
        />
      )}
    </FieldGroup>
  );
}
