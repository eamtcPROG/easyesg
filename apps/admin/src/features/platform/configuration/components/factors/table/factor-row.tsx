import { memo } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import { ROW_CHANGE, type EditedRow } from '../../../tools/editing/edited-rows';
import { numberFault, sameNumber } from '../../../tools/editing/typed-decimal';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import { FACTOR_FIELD, factorFieldId } from '../../../tools/factors/factor-faults';
import type { FactorSource } from '../../../tools/factors/factor-sources';
import { DecimalField } from '../../shared/fields/decimal-field';
import { RulesCell } from '../../shared/table/rules-cell';
import { RULES_TABLE_MESSAGES } from '../../shared/table/rules-table-messages';
import { RulesTableRow } from '../../shared/table/rules-table-row';
import type { RowActs } from '../../shared/table/use-row-acts';
import { FactorDetails } from '../details/factor-details';
import { FACTOR_MESSAGES } from '../shared/factor-messages';
import { ReferenceLine } from './reference-line';
import { UnitPills } from './unit-pills';

/**
 * One source of a drafted revision (task 295.2; `A-05-rules`): its factor typed in the row, everything else beneath it.
 * A changed factor keeps the one in force under it, so a slip of a digit is seen beside what it slipped from.
 *
 * **`memo`, on what the row is made of** rather than on the row object, which is made again whenever any row changes:
 * a key pressed in one factor redraws that row and leaves the rest.
 */
export const FactorRow = memo(function FactorRow({
  scope,
  id,
  base,
  value,
  change,
  names,
  open,
  asked,
  acts,
}: EditedRow<FactorSource> & {
  /** The set's, for its fields' ids. */
  readonly scope: string;
  readonly names: VocabularyNames;
  readonly open: boolean;
  /** Whether what is missing is being pointed out. */
  readonly asked: boolean;
  readonly acts: RowActs<FactorSource>;
}) {
  const t = useTranslations(FACTOR_MESSAGES);
  const tTable = useTranslations(RULES_TABLE_MESSAGES);
  const format = useFormatter();
  const source = value ?? base;
  if (source === null) return null;
  const name = names.sources.get(source.key) ?? t('unnamed');
  const was = base !== null && value !== null && !sameNumber({ a: base.factor, b: value.factor, format }) ? base.factor : null;

  return (
    <RulesTableRow
      id={`factor-${scope}-${id}`}
      name={name}
      under={
        base === null || value === null || base.ghgScope === value.ghgScope ? null : (
          <span className="t-caption text-[var(--text-body)]">{t(`moves.${value.ghgScope}`)}</span>
        )
      }
      change={change}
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
        value === null ? null : (
          <FactorDetails
            scope={scope}
            source={value}
            base={base}
            name={name}
            names={names}
            asked={asked}
            onChange={(next) => acts.onChange({ id, value: next })}
          />
        )
      }
    >
      <RulesCell>
        <UnitPills units={source.units} names={names} />
      </RulesCell>
      <RulesCell end>
        {value === null ? (
          <span className="[font:400_14px/24px_var(--font-mono)] text-[var(--text-muted)]">{source.factor}</span>
        ) : (
          <DecimalField
            id={factorFieldId({ scope, field: FACTOR_FIELD.FACTOR, source: id })}
            label={t('factorOf', { source: name })}
            value={value.factor}
            fault={numberFault({ text: value.factor, format, above: false })}
            asked={asked}
            onChange={(factor) => acts.onChange({ id, value: { ...value, factor } })}
          />
        )}
        {was === null ? null : <span className="t-caption text-[var(--text-body)]">{tTable('was', { value: was })}</span>}
      </RulesCell>
      <RulesCell>
        <ReferenceLine reference={source.reference} />
      </RulesCell>
    </RulesTableRow>
  );
});
