import { APPLICABILITY_CONDITION } from '@easyesg/contracts';
import { useFormatter, useTranslations } from 'use-intl';
import { numberFault } from '../../../tools/editing/typed-decimal';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import { THRESHOLD_FIELD, thresholdFieldId } from '../../../tools/thresholds/threshold-faults';
import type { ThresholdRule } from '../../../tools/thresholds/threshold-rules';
import { DecimalField } from '../../shared/fields/decimal-field';
import { NAMED } from '../../shared/table/named-in-sentence';
import { THRESHOLD_MESSAGES } from '../shared/threshold-messages';
import { ConditionSections } from './condition-sections';
import { UnwrittenCondition } from './unwritten-condition';

/**
 * When a rule asks its questions, read as a sentence (task 295.3; `A-05-thresholds`) — with the number in it a field,
 * since a limit is what a threshold is changed by.
 */
export function ThresholdCondition({
  id,
  name,
  rule,
  names,
  asked,
  onChange,
}: {
  readonly id: string;
  readonly name: string;
  readonly rule: ThresholdRule;
  readonly names: VocabularyNames;
  readonly asked: boolean;
  /** Left out where the rule is only read: one the draft takes out. */
  readonly onChange?: (rule: ThresholdRule) => void;
}) {
  const t = useTranslations(`${THRESHOLD_MESSAGES}.when`);
  const format = useFormatter();
  const questionName = (key: string) => names.questions.get(key)?.name ?? t('unknown');
  const quoted = (all: readonly string[]) => format.list(all.map((name) => t('quoted', { name })), 'enumeration');

  if (rule.kind === APPLICABILITY_CONDITION.ANY_ROW_ANSWERED) {
    if (rule.anyOf.length === 0) return <UnwrittenCondition />;
    return <p className="py-[6px]">{t.rich('anyRow', { ...NAMED, questions: quoted(rule.anyOf.map(questionName)) })}</p>;
  }
  if (rule.question === '') return <UnwrittenCondition />;
  const question = questionName(rule.question);

  switch (rule.kind) {
    case APPLICABILITY_CONDITION.NUMERIC_AT_LEAST:
      return (
        <div className="flex flex-wrap items-start gap-x-[var(--space-3)] gap-y-[var(--space-2)]">
          <span className="py-[10px]">{t.rich('atLeast', { ...NAMED, question })}</span>
          <div className="w-[96px]">
            {onChange === undefined ? (
              <span className="block py-[10px]">{rule.threshold}</span>
            ) : (
              <DecimalField
                id={thresholdFieldId({ rule: id, field: THRESHOLD_FIELD.THRESHOLD })}
                label={t('thresholdOf', { name })}
                value={rule.threshold}
                fault={numberFault({ text: rule.threshold, format, above: false })}
                asked={asked}
                onChange={(threshold) => onChange({ ...rule, threshold })}
              />
            )}
          </div>
        </div>
      );
    case APPLICABILITY_CONDITION.IS_TRUE:
      return <p className="py-[6px]">{t.rich('isTrue', { ...NAMED, question })}</p>;
    case APPLICABILITY_CONDITION.MEMBER_WITHIN: {
      if (names.questions.get(rule.question)?.bySection === true) {
        return <ConditionSections keys={rule.members} names={names} />;
      }
      const choices = quoted(rule.members.map((member) => names.choices.get(member) ?? t('unknown')));
      return <p className="py-[6px]">{t.rich('includes', { ...NAMED, question, choices, count: rule.members.length })}</p>;
    }
  }
}
