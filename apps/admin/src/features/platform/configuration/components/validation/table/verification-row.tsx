import { memo } from 'react';
import { useTranslations } from 'use-intl';
import { ROW_CHANGE, type EditedRow } from '../../../tools/editing/edited-rows';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import type { VerificationRule } from '../../../tools/validation/verification-rules';
import { RulesCell } from '../../shared/table/rules-cell';
import { RULES_TABLE_MESSAGES } from '../../shared/table/rules-table-messages';
import { ROW_ALIGNED, RulesTableRow } from '../../shared/table/rules-table-row';
import type { RowActs } from '../../shared/table/use-row-acts';
import { VerificationDetails } from '../details/verification-details';
import { useRuleName } from '../shared/use-rule-name';
import { VERIFICATION_MESSAGES } from '../shared/verification-messages';
import { RuleQuestionCell } from './rule-question-cell';
import { RuleWhenCell } from './rule-when-cell';
import { VerdictChip } from './verdict-chip';

/**
 * One verification rule (task 295.4; `A-05-validation`): its check, what it is about, when it applies and what it
 * results in. `memo` for the reason `FactorRow` has it, over sixty rows rather than eleven.
 */
export const VerificationRow = memo(function VerificationRow({
  id,
  base,
  value,
  change,
  names,
  open,
  asked,
  acts,
}: EditedRow<VerificationRule> & {
  readonly names: VocabularyNames;
  readonly open: boolean;
  readonly asked: boolean;
  readonly acts: RowActs<VerificationRule>;
}) {
  const t = useTranslations(VERIFICATION_MESSAGES);
  const tTable = useTranslations(RULES_TABLE_MESSAGES);
  const nameOf = useRuleName();
  const rule = value ?? base;
  if (rule === null) return null;
  const name = nameOf({ rule, names });
  const onChange = value === null ? undefined : (next: VerificationRule) => acts.onChange({ id, value: next });

  return (
    <RulesTableRow
      id={`verification-${id}`}
      heading={<span className="font-normal">{t(`kinds.${rule.kind}`)}</span>}
      name={name}
      change={change}
      aligned={ROW_ALIGNED.TOP}
      columns={5}
      toggle={{ open, shown: true, onToggle: () => acts.onToggle(id) }}
      actions={{
        onRestore: () => base !== null && acts.onRestore({ id, value: base }),
        menu: [
          { key: 'details', label: tTable(open ? 'close' : 'open'), onSelect: () => acts.onToggle(id) },
          ...(change === ROW_CHANGE.CHANGED && base !== null
            ? [{ key: 'undo', label: tTable('undo'), onSelect: () => acts.onChange({ id, value: base }) }]
            : []),
          { key: 'remove', label: t('remove'), destructive: true, onSelect: () => acts.onRemove(id) },
        ],
      }}
      details={
        value === null || onChange === undefined ? null : (
          <VerificationDetails id={id} rule={value} names={names} asked={asked} onChange={onChange} />
        )
      }
    >
      <RulesCell>
        <RuleQuestionCell id={id} name={name} rule={rule} was={base} names={names} asked={asked} onChange={onChange} />
      </RulesCell>
      <RulesCell>
        <RuleWhenCell when={rule.when} names={names} />
      </RulesCell>
      <RulesCell>
        <span className="block py-[6px]">
          <VerdictChip verdict={rule.verdict} />
        </span>
      </RulesCell>
    </RulesTableRow>
  );
});
