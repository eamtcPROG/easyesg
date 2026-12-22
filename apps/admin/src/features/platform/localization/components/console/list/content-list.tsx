import type { ContentItem } from '@easyesg/contracts';
import { DataTable, EmptyState, ListCard, ListCardMessage, TABLE_CAPTION } from '@easyesg/ui';
import { memo } from 'react';
import { useTranslations } from 'use-intl';
import { WholeList } from '~/shared/whole-list';
import { itemAddress } from '../../../tools/content-console-search';
import { useContentColumns } from './content-columns';

/**
 * A-03's items (task 67.5) — every help topic, article and plan copy the store holds, published or drafted, read whole
 * with nothing to page. The count beneath says the table is all there is (task 170).
 *
 * **Memoized** (task 278.4): an item opened over it redraws no row.
 */
export const ContentList = memo(function ContentList({
  items,
  onOpen,
}: {
  readonly items: readonly ContentItem[];
  readonly onOpen: (item: ContentItem) => void;
}) {
  const t = useTranslations('platform.content.table');
  const columns = useContentColumns({ onOpen });

  if (items.length === 0) {
    return (
      <ListCard>
        <ListCardMessage>
          <EmptyState title={t('emptyTitle')} action={null}>
            {t('emptyBody')}
          </EmptyState>
        </ListCardMessage>
      </ListCard>
    );
  }
  return (
    <WholeList count={t('count', { count: items.length })}>
      <DataTable
        caption={t('caption')}
        captionAs={TABLE_CAPTION.HEARD}
        columns={columns}
        rows={items}
        rowKey={itemAddress}
      />
    </WholeList>
  );
});
