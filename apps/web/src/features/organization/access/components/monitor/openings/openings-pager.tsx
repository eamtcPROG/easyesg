'use client';

import { Pagination } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { withQuery } from '@/lib/routes';
import { MONITORING_OPENINGS_PER_PAGE } from '../../../tools/monitoring-access';
import { recordPageQuery } from '../../../tools/record-page';

/**
 * The record of openings' pager (task 246.2) — `packages/ui`'s Pagination over the address's `?page=`, with the Index
 * chrome's words, on *Monitoring* and on one organization's page alike: it moves whichever address it stands on. A fixed
 * page size and no choice of it, the record being read rather than worked.
 */
export function OpeningsPager({ page, total }: { readonly page: number; readonly total: number }) {
  const t = useTranslations('chrome.index.pagination');
  const router = useRouter();
  const pathname = usePathname();

  // A fresh object each render otherwise, reaching `Pagination` as a prop; `reactCompiler` is off (AD-9).
  const labels = useMemo(
    () => ({
      region: t('region'),
      previous: t('previous'),
      next: t('next'),
      position: (of: { from: number; to: number; total: number }) => t('position', of),
      page: (number: number) => t('page', { page: number }),
    }),
    [t],
  );

  return (
    <Pagination
      page={page}
      pageSize={MONITORING_OPENINGS_PER_PAGE}
      total={total}
      onPageChange={(next) => router.push(withQuery(pathname, recordPageQuery(next)), { scroll: false })}
      labels={labels}
    />
  );
}
