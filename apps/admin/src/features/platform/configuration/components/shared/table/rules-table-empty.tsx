import { useTranslations } from 'use-intl';
import { RULES_TABLE_MESSAGES } from './rules-table-messages';

/**
 * Where no row answers to the word and the filter: said in the table, which is what the reader is looking at.
 *
 * In `shared/` because all three families' tables are searched and filtered.
 */
export function RulesTableEmpty({ columns }: { readonly columns: number }) {
  const t = useTranslations(RULES_TABLE_MESSAGES);
  return (
    <tbody>
      <tr>
        <td colSpan={columns} className="t-body px-[var(--list-row-inset-inline)] py-[var(--space-6)] text-[var(--text-muted)]">
          {t('none')}
        </td>
      </tr>
    </tbody>
  );
}
