import type { ContentItem } from '@easyesg/contracts';
import { DataTable, EmptyState } from '@easyesg/ui';
import { memo } from 'react';
import { useTranslations } from 'use-intl';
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

  if (items.length === 0) return (
      <EmptyState title={t('emptyTitle')} action={null}>
        {t('emptyBody')}
      </EmptyState>
    );
  return (
    <div className="flex min-w-0 flex-col gap-[var(--space-2)]">
      <DataTable caption={t('caption')} columns={columns} rows={items} rowKey={itemAddress} />
      <p className="t-caption text-[var(--text-muted)]">{t('count', { count: items.length })}</p>
    </div>
  );
});
