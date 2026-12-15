import type { DataSubjectRequestRecord } from '@easyesg/contracts';
import { EmptyState, SORT_DIRECTION, type IndexPage } from '@easyesg/ui';
import { memo } from 'react';
import { useTranslations } from 'use-intl';
import { IndexView } from '~/shared/index-view';
import { DATA_REQUESTS_MESSAGES } from '../../shared/support-requests-messages';
import { DATA_REQUESTS_COLUMN, useDataRequestsColumns } from './data-requests-columns';

/** The list has one order — the last recorded first — and no control to change it. */
const LAST_RECORDED_FIRST = { column: DATA_REQUESTS_COLUMN.RECORDED, direction: SORT_DIRECTION.DESCENDING } as const;

const noSortChange = () => undefined;

const recordKey = (record: DataSubjectRequestRecord): string => record.id;

/**
 * The records on the Index archetype (task 196), paged like the requests beside them. **One empty state**: nothing
 * narrows this list, so an empty one has recorded nothing yet, and says where a request is recorded from.
 *
 * **Memoized** (task 278.4): a correction opened over it redraws no row.
 */
export const DataRequestsList = memo(function DataRequestsList({
  page,
  onCorrect,
  onPageChange,
  onPageSizeChange,
}: {
  readonly page: IndexPage<DataSubjectRequestRecord>;
  readonly onCorrect: (record: DataSubjectRequestRecord) => void;
  readonly onPageChange: (page: number) => void;
  readonly onPageSizeChange: (pageSize: number) => void;
}) {
  const t = useTranslations(DATA_REQUESTS_MESSAGES);
  const columns = useDataRequestsColumns({ onCorrect });

  return (
    <IndexView
      page={page}
      caption={t('caption')}
      columns={columns}
      rowKey={recordKey}
      sort={LAST_RECORDED_FIRST}
      onSortChange={noSortChange}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      empty={{
        firstUse: (
          <EmptyState title={t('empty.title')} action={null}>
            {t('empty.body')}
          </EmptyState>
        ),
        // No filter, so the api never answers fewer rows than it holds.
        filtered: null,
      }}
    />
  );
});
