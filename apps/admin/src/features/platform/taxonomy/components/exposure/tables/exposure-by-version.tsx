import type { TaxonomyExposure } from '@easyesg/contracts';
import { DataTable } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { EXPOSURE_MESSAGES } from '../shared/exposure-messages';

/** The exposure by version (task 67.6; FR-68): each older version, with its reports and the organizations holding them. */
export function ExposureByVersion({ exposure }: { readonly exposure: TaxonomyExposure }) {
  const t = useTranslations(EXPOSURE_MESSAGES);
  return (
    <DataTable
      caption={t('byVersion', { newest: exposure.newest ?? '' })}
      rows={exposure.versions}
      rowKey={(row) => row.version}
      columns={[
        { key: 'version', header: t('columns.version'), cell: (row) => row.version },
        { key: 'reports', header: t('columns.reports'), cell: (row) => row.reports },
        { key: 'organizations', header: t('columns.organizations'), cell: (row) => row.organizations },
      ]}
    />
  );
}
