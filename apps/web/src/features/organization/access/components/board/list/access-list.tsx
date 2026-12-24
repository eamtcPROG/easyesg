'use client';

import { toPageSize } from '@easyesg/ui';
import { ACCESS_MESSAGES } from '../../shared/access-messages';
import { useTranslations } from 'next-intl';
import { useCallback } from 'react';
import { IndexView } from '@/shared/index-view';
import { useAccess } from '../../shared/access-context';
import { usePeople } from '../../shared/people-context';
import { AccessToolbar } from '../regions/access-toolbar';
import { AccessFirstUse } from '../states/access-first-use';
import { AccessNoMatch } from '../states/access-no-match';
import { useAccessColumns } from './access-columns';
import { SeatCounter } from './seat-counter';
import type { AccessColumnKey } from '../../../tools/access';
import { ACCESS_FILTER_ANY, accessRowKey, type AccessRow, type AccessSort } from '../../../tools/access';

/**
 * *People*'s list, as an instance of the Index archetype (§4.6), its toolbar above the card and the seats in its foot.
 *
 * Everything that is not about *this* screen moved into `IndexShell` and the app's `IndexView`
 * binding: the empty-state choice and its rule, the table-and-pager composition, and the seven
 * chrome strings every Index needs. What is left is what only S-16 knows — its columns, its
 * caption, and which two empty states go with them.
 *
 * **The two empty states are this screen's own (`states/`), and that is the point of them.** §4.6 requires an
 * Index to have "an empty state that teaches", which means naming the actual object: someone with
 * no colleagues yet is told to invite one, and someone whose filter matched nobody is told to clear
 * it. A shared component could only have offered a shrug.
 */
export function AccessList() {
  const t = useTranslations(ACCESS_MESSAGES);
  const { openInvite } = useAccess();
  const { page, view, setView } = usePeople();
  const columns = useAccessColumns();

  const clearFilters = useCallback(
    () => setView({ role: ACCESS_FILTER_ANY, standing: ACCESS_FILTER_ANY, q: '' }),
    [setView],
  );

  return (
    <IndexView<AccessRow, AccessColumnKey>
      page={page}
      caption={t('caption')}
      columns={columns}
      rowKey={accessRowKey}
      toolbar={<AccessToolbar />}
      note={<SeatCounter />}
      sort={{ column: view.sort, direction: view.direction }}
      onSortChange={(sort) =>
        setView({ sort: sort.column as AccessSort, direction: sort.direction })
      }
      onPageChange={(next) => setView({ page: next })}
      // UX-141's size, which resets the page as every other change of view does (task 203.1).
      onPageSizeChange={(size) => setView({ pageSize: toPageSize(size) })}
      empty={{
        firstUse: <AccessFirstUse onInviteAction={openInvite} />,
        filtered: <AccessNoMatch onClearAction={clearFilters} />,
      }}
    />
  );
}
