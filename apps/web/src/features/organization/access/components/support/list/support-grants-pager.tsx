'use client';

import { Pagination } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { useRouter } from '@/i18n/navigation';
import { ROUTES, withQuery } from '@/lib/routes';
import { accessViewQuery, type AccessView } from '../../../tools/access';
import { SUPPORT_GRANTS_PER_PAGE } from '../../../tools/support-access-history';

/**
 * *Support access*'s pager (task 238) — `packages/ui`'s Pagination over the address's `?grants=`, with the Index
 * chrome's words. A fixed page size: the region offers no choice of it, being a record read rather than a list worked.
 */
export function SupportGrantsPager({ view, total }: { readonly view: AccessView; readonly total: number }) {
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
      page={view.grants}
      pageSize={SUPPORT_GRANTS_PER_PAGE}
      total={total}
      onPageChange={(grants) =>
        router.push(withQuery(ROUTES.ORGANIZATION_USERS, accessViewQuery({ ...view, grants })), { scroll: false })
      }
      labels={labels}
    />
  );
}
