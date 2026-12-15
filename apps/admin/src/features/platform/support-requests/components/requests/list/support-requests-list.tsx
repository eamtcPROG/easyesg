import type { ConsoleSupportRequest, SupportRequestStatus } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, EmptyState, SORT_DIRECTION, type IndexPage } from '@easyesg/ui';
import { memo } from 'react';
import { useTranslations } from 'use-intl';
import { IndexView } from '~/shared/index-view';
import { SUPPORT_REQUESTS_MESSAGES } from '../../shared/support-requests-messages';
import { SUPPORT_REQUESTS_COLUMN, useSupportRequestsColumns } from './support-requests-columns';

/** The list has one order — newest first — and no control to change it. */
const NEWEST_FIRST = { column: SUPPORT_REQUESTS_COLUMN.SENT, direction: SORT_DIRECTION.DESCENDING } as const;

const noSortChange = () => undefined;

const requestKey = (request: ConsoleSupportRequest): string => request.id;

/**
 * A-22's table on the Index archetype (task 239), paged like A-08's log, with its two empty states — **first use**, no
 * request on record, and **filtered**, none at the status chosen — told apart by the page's `total` against `matched`.
 *
 * **Memoized** (task 278.4): a dialogue a row opened redraws no row; a mark in flight does, since it stills the others.
 */
export const SupportRequestsList = memo(function SupportRequestsList({
  page,
  filtered,
  marking,
  onMark,
  onRecordData,
  onExportData,
  onEraseData,
  onPageChange,
  onPageSizeChange,
  onShowEvery,
}: {
  readonly page: IndexPage<ConsoleSupportRequest>;
  readonly filtered: boolean;
  /** The request whose mark is in flight, or `null`. */
  readonly marking: string | null;
  readonly onMark: (id: string, status: SupportRequestStatus) => void;
  /** Records the data-subject request this one brought. */
  readonly onRecordData: (request: ConsoleSupportRequest) => void;
  /** Opens the export of its sender's account data. */
  readonly onExportData: (request: ConsoleSupportRequest) => void;
  /** Opens the erasure of its sender's account data. */
  readonly onEraseData: (request: ConsoleSupportRequest) => void;
  readonly onPageChange: (page: number) => void;
  readonly onPageSizeChange: (pageSize: number) => void;
  readonly onShowEvery: () => void;
}) {
  const t = useTranslations(SUPPORT_REQUESTS_MESSAGES);
  const columns = useSupportRequestsColumns({ marking, onMark, onRecordData, onExportData, onEraseData });

  return (
    <IndexView
      page={page}
      caption={t('caption')}
      columns={columns}
      rowKey={requestKey}
      sort={NEWEST_FIRST}
      onSortChange={noSortChange}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      empty={{
        // Nothing to do about a list no one has written to yet — the first request sent fills it.
        firstUse: (
          <EmptyState title={t('empty.firstUse.title')} action={null}>
            {t('empty.firstUse.body')}
          </EmptyState>
        ),
        filtered: (
          <EmptyState
            title={t('empty.filtered.title')}
            action={
              filtered ? (
                <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onShowEvery}>
                  {t('empty.filtered.action')}
                </Button>
              ) : null
            }
          >
            {t('empty.filtered.body')}
          </EmptyState>
        ),
      }}
    />
  );
});
