'use client';

import { Pagination } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { useRouter } from '@/i18n/navigation';
import { ROUTES, withQuery } from '@/lib/routes';
import { accessViewQuery, type AccessView } from '../../../tools/access';
import { MONITORING_OPENINGS_PER_PAGE } from '../../../tools/monitoring-access';

/**
 * The record of openings' pager (task 246.2) — `packages/ui`'s Pagination over the address's `?openings=`, with the
 * Index chrome's words, *Support access*'s shape: a fixed page size, the record being read rather than worked.
 */
export function ReportOpeningsPager({ view, total }: { readonly view: AccessView; readonly total: number }) {
  const t = useTranslations('chrome.index.pagination');
  const router = useRouter();

  // A fresh object each render otherwise, reaching `Pagination` as a prop; `reactCompiler` is off (AD-9).
  const labels = useMemo(
    () => ({
      region: t('region'),
      previous: t('previous'),
      next: t('next'),
      position: (of: { from: number; to: number; total: number }) => t('position', of),
      page: (page: number) => t('page', { page }),
    }),
    [t],
  );

  return (
    <Pagination
      page={view.openings}
      pageSize={MONITORING_OPENINGS_PER_PAGE}
      total={total}
      onPageChange={(openings) =>
        router.push(withQuery(ROUTES.ORGANIZATION_USERS, accessViewQuery({ ...view, openings })), { scroll: false })
      }
      labels={labels}
    />
  );
}
