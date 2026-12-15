import type { LabelDiffEntry } from '@easyesg/contracts';
import { DataTable } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { LABEL_DIFF_MESSAGES } from '../shared/label-diff-messages';

/** The labels that changed (task 67.6): each one's kind of change, and its official wording before and after. */
export function LabelDiffList({ entries }: { readonly entries: readonly LabelDiffEntry[] }) {
  const t = useTranslations(LABEL_DIFF_MESSAGES);
  return (
    <DataTable
      caption={t('caption', { count: entries.length })}
      rows={entries}
      rowKey={(row) => row.element}
      columns={[
        { key: 'change', header: t('columns.change'), cell: (row) => t(`changes.${row.change}`) },
        { key: 'before', header: t('columns.before'), cell: (row) => row.before ?? '—' },
        { key: 'after', header: t('columns.after'), cell: (row) => row.after ?? '—' },
      ]}
    />
  );
}
