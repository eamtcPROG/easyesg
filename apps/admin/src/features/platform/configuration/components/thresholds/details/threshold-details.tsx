import { APPLICABILITY_CONDITION, isApplicabilityCondition } from '@easyesg/contracts';
import { Select } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { NUMBER_FAULT } from '../../../tools/editing/typed-decimal';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import { THRESHOLD_FIELD, thresholdFieldId, type ThresholdField } from '../../../tools/thresholds/threshold-faults';
import type { ThresholdRule } from '../../../tools/thresholds/threshold-rules';
import { decidesBy } from '../../../tools/thresholds/deciding-questions';
import { QuestionList } from '../../shared/fields/question-list';
import { QuestionPicker } from '../../shared/fields/question-picker';
import { THRESHOLD_MESSAGES } from '../shared/threshold-messages';
import { useThresholdFault } from '../shared/use-threshold-fault';
import { MemberBoxes } from './member-boxes';

/**
 * A rule opened (task 295.3; `A-05-thresholds`): what decides it — the kind of answer, the question, and the choices as
 * boxes — beside the questions it asks for.
 */
export function ThresholdDetails({
  id,
  rule,
  names,
  asked,
  onChange,
}: {
  readonly id: string;
  readonly rule: ThresholdRule;
  readonly names: VocabularyNames;
  readonly asked: boolean;
  readonly onChange: (rule: ThresholdRule) => void;
}) {
  const t = useTranslations(`${THRESHOLD_MESSAGES}.details`);
  const word = useThresholdFault();
  const errorOf = (field: ThresholdField, held: boolean) =>
    asked && !held ? word({ field, fault: NUMBER_FAULT.MISSING }) : undefined;
  const deciding = names.questions.get(rule.question);
  const several = rule.kind === APPLICABILITY_CONDITION.ANY_ROW_ANSWERED;

  return (
    <div className="flex flex-col gap-[var(--space-6)]">
      {rule.kind === APPLICABILITY_CONDITION.MEMBER_WITHIN && deciding !== undefined ? (
        <MemberBoxes
          id={thresholdFieldId({ rule: id, field: THRESHOLD_FIELD.MEMBERS })}
          question={deciding}
          names={names}
          members={rule.members}
          error={errorOf(THRESHOLD_FIELD.MEMBERS, rule.members.length > 0)}
          onChange={(members) => onChange({ ...rule, members })}
        />
      ) : null}
      <div className="grid grid-cols-1 items-start gap-[var(--space-6)] lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-[var(--space-5)]">
          <Select
            label={t('kind')}
            help={t('kindHelp')}
            value={rule.kind}
            options={Object.values(APPLICABILITY_CONDITION).map((kind) => ({ value: kind, label: t(`kinds.${kind}`) }))}
            onValueChange={(kind) => {
              // The question goes with the kind: each kind turns on questions answered its own way.
              if (isApplicabilityCondition(kind) && kind !== rule.kind) onChange({ ...rule, kind, question: '', members: [] });
            }}
          />
          {several ? (
            <QuestionList
              id={thresholdFieldId({ rule: id, field: THRESHOLD_FIELD.ANY_OF })}
              label={t('anyOf')}
              error={errorOf(THRESHOLD_FIELD.ANY_OF, rule.anyOf.length > 0)}
              names={names}
              among={decidesBy(rule.kind)}
              values={rule.anyOf}
              onAdd={(key) => onChange({ ...rule, anyOf: [...rule.anyOf, key] })}
              onRemove={(at) => onChange({ ...rule, anyOf: rule.anyOf.filter((_, index) => index !== at) })}
            />
          ) : (
            <QuestionPicker
              id={thresholdFieldId({ rule: id, field: THRESHOLD_FIELD.QUESTION })}
              label={t('question')}
              error={errorOf(THRESHOLD_FIELD.QUESTION, rule.question !== '')}
              names={names}
              among={decidesBy(rule.kind)}
              value={rule.question}
              onChoose={(question) => {
                if (question !== rule.question) onChange({ ...rule, question, members: [] });
              }}
            />
          )}
        </div>
        <QuestionList
          id={thresholdFieldId({ rule: id, field: THRESHOLD_FIELD.ELEMENTS })}
          label={t('elements')}
          help={t('elementsHelp')}
          error={errorOf(THRESHOLD_FIELD.ELEMENTS, rule.elements.length > 0)}
          names={names}
          values={rule.elements}
          onAdd={(key) => onChange({ ...rule, elements: [...rule.elements, key] })}
          onRemove={(at) => onChange({ ...rule, elements: rule.elements.filter((_, index) => index !== at) })}
        />
      </div>
    </div>
  );
}
