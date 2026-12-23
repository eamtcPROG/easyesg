import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import type { FactorUnit } from '../../../tools/factors/factor-sources';

/** The units a source may be entered in, by the words the calculator offers them under. */
export function UnitPills({ units, names }: { readonly units: readonly FactorUnit[]; readonly names: VocabularyNames }) {
  return (
    <span className="flex flex-wrap gap-[6px]">
      {units.map(({ unit }) => (
        <span
          key={unit}
          className="rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-sunken)] px-[var(--space-3)] py-[1px] [font:400_13px/18px_var(--font-text)] text-[var(--text-body)]"
        >
          {names.units.get(unit) ?? unit}
        </span>
      ))}
    </span>
  );
}
