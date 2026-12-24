import { useTranslations } from 'use-intl';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import { THRESHOLD_MESSAGES } from '../shared/threshold-messages';

/** The sector's sections, by letter and name — in the classification's order, whatever order they were chosen in. */
export function ConditionSections({ keys, names }: { readonly keys: readonly string[]; readonly names: VocabularyNames }) {
  const t = useTranslations(`${THRESHOLD_MESSAGES}.when`);
  const chosen = names.vocabulary.sections.filter((section) => keys.includes(section.key));
  return (
    <div className="flex flex-col gap-[6px] py-[6px]">
      <p>{t('sections')}</p>
      <ul className="flex flex-wrap gap-[6px]">
        {chosen.map(({ key, code, name }) => (
          // A name on one line, which its title holds whole; opened, the row holds every name whole.
          <li
            key={key}
            title={name}
            className="flex max-w-[220px] min-w-0 items-center gap-[6px] rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--surface-sunken)] px-[var(--space-3)] [font:400_13px/20px_var(--font-text)]"
          >
            <span className="[font:600_12px/20px_var(--font-mono)] text-[var(--text-body)]">{code}</span>
            <span className="truncate">{name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
