import { memo } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import { ROW_CHANGE, type EditedRow } from '../../../tools/editing/edited-rows';
import { sameNumber } from '../../../tools/editing/typed-decimal';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import type { ThresholdRule } from '../../../tools/thresholds/threshold-rules';
import { RulesCell } from '../../shared/table/rules-cell';
import { RULES_TABLE_MESSAGES } from '../../shared/table/rules-table-messages';
import { ROW_ALIGNED, RulesTableRow } from '../../shared/table/rules-table-row';
import type { RowActs } from '../../shared/table/use-row-acts';
import { ThresholdDetails } from '../details/threshold-details';
import { THRESHOLD_MESSAGES } from '../shared/threshold-messages';
import { useThresholdName } from '../shared/use-threshold-name';
import { ThresholdCondition } from './threshold-condition';

/**
 * One threshold (task 295.3; `A-05-thresholds`): the questions it asks for and when, read as a sentence. A rule by
 * sector opens from its row, its sections being what is changed in it; any other from its ⋯. `memo` for the reason
 * `FactorRow` has it.
 */
export const ThresholdRow = memo(function ThresholdRow({
  id,
  base,
  value,
  change,
  names,
  open,
  asked,
  acts,
}: EditedRow<ThresholdRule> & {
  readonly names: VocabularyNames;
  readonly open: boolean;
  readonly asked: boolean;
  readonly acts: RowActs<ThresholdRule>;
}) {
  const t = useTranslations(THRESHOLD_MESSAGES);
  const tTable = useTranslations(RULES_TABLE_MESSAGES);
  const format = useFormatter();
  const nameOf = useThresholdName();
  const rule = value ?? base;
  if (rule === null) return null;
  const name = nameOf({ rule, names });
  const others = rule.elements.length - 1;
  const bySection = names.questions.get(rule.question)?.bySection === true;
  const was =
    base !== null && value !== null && base.kind === value.kind && !sameNumber({ a: base.threshold, b: value.threshold, format })
      ? base.threshold
      : '';

  return (
    <RulesTableRow
      id={`threshold-${id}`}
      name={name}
      under={
        others < 1 ? null : (
          <span className="t-caption text-[var(--text-muted)]">{t('others', { count: others })}</span>
        )
      }
      change={change}
      aligned={ROW_ALIGNED.TOP}
      columns={3}
      toggle={{ open, shown: bySection || open, onToggle: () => acts.onToggle(id) }}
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
        value === null ? null : (
          <ThresholdDetails id={id} rule={value} names={names} asked={asked} onChange={(next) => acts.onChange({ id, value: next })} />
        )
      }
    >
      <RulesCell>
        <div className="[font:400_15px/22px_var(--font-text)]">
          <ThresholdCondition
            id={id}
            name={name}
            rule={rule}
            names={names}
            asked={asked}
            onChange={value === null ? undefined : (next) => acts.onChange({ id, value: next })}
          />
          {was === '' ? null : <span className="t-caption text-[var(--text-body)]">{tTable('was', { value: was })}</span>}
        </div>
      </RulesCell>
    </RulesTableRow>
  );
});
