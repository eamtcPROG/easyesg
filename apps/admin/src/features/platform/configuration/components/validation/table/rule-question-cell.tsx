import { RULE_KIND } from '@easyesg/validation';
import { useFormatter, useTranslations } from 'use-intl';
import { numberFault, sameNumber } from '../../../tools/editing/typed-decimal';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import { VERIFICATION_FIELD, verificationFieldId } from '../../../tools/validation/verification-faults';
import type { VerificationRule } from '../../../tools/validation/verification-rules';
import { DecimalField } from '../../shared/fields/decimal-field';
import { RULES_TABLE_MESSAGES } from '../../shared/table/rules-table-messages';
import { VERIFICATION_MESSAGES } from '../shared/verification-messages';

/**
 * What a rule is about, in the table (task 295.4; `A-05-validation`): its question and how many more, what a sum is held
 * to — and for the rule over every figure, the change it questions, typed in place.
 */
export function RuleQuestionCell({
  id,
  name,
  rule,
  was,
  names,
  asked,
  onChange,
}: {
  readonly id: string;
  readonly name: string;
  readonly rule: VerificationRule;
  /** The rule in force, where there is one. */
  readonly was: VerificationRule | null;
  readonly names: VocabularyNames;
  readonly asked: boolean;
  /** Left out where the rule is only read: one the draft takes out. */
  readonly onChange?: (rule: VerificationRule) => void;
}) {
  const t = useTranslations(VERIFICATION_MESSAGES);
  const tTable = useTranslations(RULES_TABLE_MESSAGES);
  const format = useFormatter();
  const others = rule.questions.length - 1;

  if (rule.kind !== RULE_KIND.YEAR_OVER_YEAR) {
    const total = names.questions.get(rule.total.element)?.name;
    return (
      <div className="flex flex-col gap-[var(--space-1)] py-[6px] [font:400_15px/20px_var(--font-text)]">
        <span className="font-semibold">{name}</span>
        {others < 1 ? null : <span className="t-caption text-[var(--text-muted)]">{t('others', { count: others })}</span>}
        {rule.kind === RULE_KIND.SUM && total !== undefined ? (
          <span className="t-caption text-[var(--text-muted)]">{t(`against.${rule.relation}`, { total })}</span>
        ) : null}
      </div>
    );
  }
  const before =
    was !== null && was.kind === rule.kind && !sameNumber({ a: was.percent, b: rule.percent, format }) ? was.percent : '';
  return (
    <div className="flex flex-col gap-[var(--space-1)] py-[6px] [font:400_15px/20px_var(--font-text)]">
      <span className="font-semibold">{name}</span>
      <div className="flex flex-wrap items-start gap-x-[var(--space-3)] text-[var(--text-body)]">
        <span className="py-[10px]">{t('changeOver')}</span>
        <div className="w-[96px]">
          {onChange === undefined ? (
            <span className="block py-[10px]">{t('percent', { value: rule.percent })}</span>
          ) : (
            <DecimalField
              id={verificationFieldId({ rule: id, field: VERIFICATION_FIELD.PERCENT })}
              label={t('changeOverLabel')}
              value={rule.percent}
              fault={numberFault({ text: rule.percent, format, above: true })}
              asked={asked}
              trailing={<span className="text-[var(--text-muted)]">{t('percentSign')}</span>}
              onChange={(percent) => onChange({ ...rule, percent })}
            />
          )}
        </div>
      </div>
      {before === '' ? null : <span className="t-caption">{tTable('was', { value: t('percent', { value: before }) })}</span>}
    </div>
  );
}
