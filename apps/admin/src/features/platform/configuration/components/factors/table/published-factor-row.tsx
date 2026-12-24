import { useTranslations } from 'use-intl';
import { ROW_CHANGE } from '../../../tools/editing/edited-rows';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import type { FactorSource } from '../../../tools/factors/factor-sources';
import { RulesCell } from '../../shared/table/rules-cell';
import { RulesTableRow } from '../../shared/table/rules-table-row';
import { FACTOR_MESSAGES } from '../shared/factor-messages';
import { ReferenceLine } from './reference-line';
import { UnitPills } from './unit-pills';

/** One source of a published revision (task 295.2), which nothing changes: its figures, opened to what they rest on. */
export function PublishedFactorRow({
  scope,
  source,
  names,
  open,
  onToggle,
}: {
  readonly scope: string;
  readonly source: FactorSource;
  readonly names: VocabularyNames;
  readonly open: boolean;
  readonly onToggle: () => void;
}) {
  const t = useTranslations(FACTOR_MESSAGES);
  return (
    <RulesTableRow
      id={`published-factor-${scope}-${source.key}`}
      name={names.sources.get(source.key) ?? t('unnamed')}
      change={ROW_CHANGE.NONE}
      columns={4}
      toggle={{ open, shown: true, onToggle }}
      details={
        <dl className="grid grid-cols-1 gap-x-[var(--space-7)] gap-y-[var(--space-5)] lg:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
          <div className="flex flex-col gap-[var(--space-2)]">
            <dt className="t-label">{t('conversions.label')}</dt>
            {source.units.map(({ unit, megawattHours }) => (
              <dd key={unit} className="[font:400_14px/20px_var(--font-text)]">
                {t('conversions.whole', { unit: names.units.get(unit) ?? unit, value: megawattHours })}
              </dd>
            ))}
          </div>
          <div className="flex flex-col gap-[var(--space-2)]">
            <dt className="t-label">{t('reference.label')}</dt>
            <dd className="[font:400_14px/20px_var(--font-text)] text-[var(--text-body)]">{source.reference}</dd>
          </div>
        </dl>
      }
    >
      <RulesCell>
        <UnitPills units={source.units} names={names} />
      </RulesCell>
      <RulesCell end>
        <span className="[font:400_14px/24px_var(--font-mono)]">{source.factor}</span>
      </RulesCell>
      <RulesCell>
        <ReferenceLine reference={source.reference} />
      </RulesCell>
    </RulesTableRow>
  );
}
