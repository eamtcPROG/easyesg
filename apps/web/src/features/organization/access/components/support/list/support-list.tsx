'use client';

import type { OrganizationSupportAccessEntry } from '@easyesg/contracts';
import { COLUMN_SIZE, toPageSize, type DataTableColumn } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useMemo, type ReactNode } from 'react';
import { useRouter } from '@/i18n/navigation';
import { ROUTES, withQuery } from '@/lib/routes';
import { IndexView } from '@/shared/index-view';
import { supportAccessViewQuery, type SupportAccessView } from '../../../tools/support-access-view';
import { SUPPORT_GRANTS_MESSAGES } from '../shared/support-grants-messages';
import { SupportReadsCell } from './support-reads-cell';
import { SupportScopeCell } from './support-scope-cell';
import { SupportStateCell } from './support-state-cell';
import { SupportWhenCell } from './support-when-cell';
import { SupportWhoCell } from './support-who-cell';

const SUPPORT_COLUMN = {
  WHO: 'who',
  OPENS: 'opens',
  WHEN: 'when',
  OPENED: 'opened',
  STATE: 'state',
} as const;

type SupportColumn = (typeof SUPPORT_COLUMN)[keyof typeof SUPPORT_COLUMN];

/**
 * *Support access*'s table (tasks 238, 289): a row for each time support was let in or asked to be, newest first as the
 * api orders them, which is the only order it gives — so no header sorts.
 */
export function SupportList({
  entries,
  total,
  view,
  now,
  firstUse,
}: {
  readonly entries: readonly OrganizationSupportAccessEntry[];
  readonly total: number;
  readonly view: SupportAccessView;
  readonly now: Date;
  readonly firstUse: ReactNode;
}) {
  const t = useTranslations(SUPPORT_GRANTS_MESSAGES);
  const router = useRouter();
  const show = (next: SupportAccessView) =>
    router.push(withQuery(ROUTES.ORGANIZATION_SUPPORT_ACCESS, supportAccessViewQuery(next)), { scroll: false });

  const columns = useMemo<readonly DataTableColumn<OrganizationSupportAccessEntry, SupportColumn>[]>(
    () => [
      { key: SUPPORT_COLUMN.WHO, header: t('columns.who'), cell: (entry) => <SupportWhoCell entry={entry} /> },
      { key: SUPPORT_COLUMN.OPENS, header: t('columns.opens'), cell: (entry) => <SupportScopeCell entry={entry} /> },
      {
        key: SUPPORT_COLUMN.WHEN,
        header: t('columns.when'),
        size: COLUMN_SIZE.FIT,
        cell: (entry) => <SupportWhenCell entry={entry} />,
      },
      { key: SUPPORT_COLUMN.OPENED, header: t('columns.opened'), cell: (entry) => <SupportReadsCell accesses={entry.accesses} /> },
      {
        key: SUPPORT_COLUMN.STATE,
        header: t('columns.state'),
        size: COLUMN_SIZE.FIT,
        cell: (entry) => <SupportStateCell entry={entry} now={now} />,
      },
    ],
    [now, t],
  );

  return (
    <IndexView<OrganizationSupportAccessEntry, SupportColumn>
      page={{ rows: entries, matched: total, total, page: view.page, pageSize: view.pageSize }}
      caption={t('caption')}
      columns={columns}
      rowKey={(entry) => entry.id}
      toolbar={null}
      onPageChange={(page) => show({ ...view, page })}
      onPageSizeChange={(size) => show({ page: 1, pageSize: toPageSize(size) })}
      // Nothing filters this list, so no rows is always the first of the two empties.
      empty={{ firstUse, filtered: null }}
    />
  );
}
