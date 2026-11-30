import type { TaxonomyExposure } from '@easyesg/contracts';
import { DataTable } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { EXPOSURE_MESSAGES } from '../shared/exposure-messages';

/** The exposure by organization (task 67.6; FR-68): each organization, with its reports counted per older version. */
export function ExposureByOrganization({ exposure }: { readonly exposure: TaxonomyExposure }) {
  const t = useTranslations(EXPOSURE_MESSAGES);
  return (
    <DataTable
      caption={t('byOrganization')}
      rows={exposure.organizations}
      rowKey={(row) => row.organizationId}
      columns={[
        { key: 'name', header: t('columns.organization'), cell: (row) => row.name },
        {
          key: 'versions',
          header: t('columns.versions'),
          cell: (row) => row.versions.map((version) => t('versionCount', version)).join(' · '),
        },
      ]}
    />
  );
}
