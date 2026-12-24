import { Select } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'use-intl';
import { NUMBER_FAULT, numberFault, sameNumber } from '../../../tools/editing/typed-decimal';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import { FACTOR_FIELD, factorFieldId } from '../../../tools/factors/factor-faults';
import type { FactorSource } from '../../../tools/factors/factor-sources';
import { DecimalField } from '../../shared/fields/decimal-field';
import { RemoveButton } from '../../shared/fields/remove-button';
import { RULES_TABLE_MESSAGES } from '../../shared/table/rules-table-messages';
import { FACTOR_MESSAGES } from '../shared/factor-messages';
import { useFactorFault } from '../shared/use-factor-fault';

/**
 * How many MWh one of each unit holds (task 295.2) — which is also the list of units an organization may enter the
 * source in, so taking a conversion out takes the unit out of the calculator.
 *
 * **A unit is chosen, never typed** (OQ-43): the calculator offers it by a word the release holds.
 */
export function FactorConversions({
  scope,
  source,
  base,
  name,
  names,
  asked,
  onChange,
}: {
  readonly scope: string;
  readonly source: FactorSource;
  readonly base: FactorSource | null;
  readonly name: string;
  readonly names: VocabularyNames;
  readonly asked: boolean;
  readonly onChange: (source: FactorSource) => void;
}) {
  const t = useTranslations(`${FACTOR_MESSAGES}.conversions`);
  const tTable = useTranslations(RULES_TABLE_MESSAGES);
  const format = useFormatter();
  const word = useFactorFault();
  const held = new Set(source.units.map((each) => each.unit));
  const left = names.vocabulary.units.filter((unit) => !held.has(unit.key));
  const before = new Map(base?.units.map((each) => [each.unit, each.megawattHours]));

  return (
    <div role="group" aria-label={t('group', { source: name })} className="flex min-w-0 flex-col gap-[var(--space-3)]">
      <p className="t-label">{t('label')}</p>
      {source.units.map(({ unit, megawattHours }, index) => {
        const unitName = names.units.get(unit) ?? unit;
        const was = before.get(unit);
        return (
          <div key={unit} className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-start gap-x-[var(--space-3)]">
            <span className="pt-[10px] text-end [font:400_14px/20px_var(--font-text)]">{t('one', { unit: unitName })}</span>
            <div>
              <DecimalField
                id={factorFieldId({ scope, field: FACTOR_FIELD.UNITS, source: source.key, unit })}
                label={t('of', { unit: unitName, source: name })}
                value={megawattHours}
                fault={numberFault({ text: megawattHours, format, above: true })}
                asked={asked}
                trailing={<span className="[font:400_14px/20px_var(--font-text)] text-[var(--text-muted)]">{t('megawattHours')}</span>}
                onChange={(next) =>
                  onChange({
                    ...source,
                    units: source.units.map((each, at) => (at === index ? { unit, megawattHours: next } : each)),
                  })
                }
              />
              {was === undefined || sameNumber({ a: was, b: megawattHours, format }) ? null : (
                <span className="t-caption text-[var(--text-body)]">{tTable('was', { value: was })}</span>
              )}
            </div>
            <span className="pt-[var(--space-2)]">
              <RemoveButton
                label={t('remove', { unit: unitName })}
                onRemove={() => onChange({ ...source, units: source.units.filter((each) => each.unit !== unit) })}
              />
            </span>
          </div>
        );
      })}
      {left.length === 0 ? null : (
        <div className="ms-[72px] me-[40px]">
          <Select
            id={factorFieldId({ scope, field: FACTOR_FIELD.UNITS, source: source.key })}
            label={t('add')}
            labelHidden
            placeholder={t('add')}
            value=""
            options={left.map((unit) => ({ value: unit.key, label: unit.name }))}
            error={
              asked && source.units.length === 0
                ? word({ field: FACTOR_FIELD.UNITS, source: source.key, fault: NUMBER_FAULT.MISSING })
                : undefined
            }
            onValueChange={(unit) => {
              // Radix answers the reset of its own value too, which is no unit.
              if (unit !== '') onChange({ ...source, units: [...source.units, { unit, megawattHours: '' }] });
            }}
          />
        </div>
      )}
    </div>
  );
}
