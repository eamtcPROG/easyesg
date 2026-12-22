import type { TaxonomyConsole } from '@easyesg/contracts';
import { DataTable, TABLE_CAPTION } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { ADOPTION_MESSAGES } from '../shared/adoption-messages';

/** The adoption schedule as it stands (task 67.6; FR-66): each window's first and last day, its version and template. */
export function AdoptionSchedule({ adoption }: { readonly adoption: TaxonomyConsole['adoption'] }) {
  const t = useTranslations(ADOPTION_MESSAGES);
  return (
    <DataTable
      caption={t('caption')}
      captionAs={TABLE_CAPTION.HEARD}
      rows={adoption}
      rowKey={(row) => `${row.validFrom ?? ''}/${row.version}`}
      columns={[
        { key: 'from', header: t('columns.from'), cell: (row) => row.validFrom ?? t('always') },
        { key: 'to', header: t('columns.to'), cell: (row) => row.validTo ?? t('open') },
        { key: 'version', header: t('columns.version'), cell: (row) => row.version },
        { key: 'template', header: t('columns.template'), cell: (row) => row.templateVersion },
      ]}
    />
  );
}
