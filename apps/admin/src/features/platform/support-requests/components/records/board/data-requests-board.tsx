import type { DataSubjectRequestRecord } from '@easyesg/contracts';
import type { IndexPage } from '@easyesg/ui';
import { useCallback, useState } from 'react';
import type { SearchChange } from '~/shared/search-change';
import { DATA_REQUEST_SUBJECT } from '../../../tools/data-request-fields';
import {
  withSupportRequestsPage,
  withSupportRequestsPageSize,
  type SupportRequestsSearch,
} from '../../../tools/support-requests-search';
import { DataRequestDialog } from '../../shared/data-request-dialog';
import { DataRequestsList } from '../list/data-requests-list';

/**
 * A-22's *Data requests*, ready (task 196; `design_spec.md` §5.2 A-22): what was done for each data-subject request, the
 * last recorded first, and the correction of one that stands. **A correction adds a record rather than changing one**, so
 * once it is written the list returns to its first page, where the new one is. Nothing here names a person, since
 * nothing recorded does.
 */
export function DataRequestsBoard({
  page,
  refreshing,
  onSearchChange,
}: {
  readonly page: IndexPage<DataSubjectRequestRecord>;
  readonly refreshing: boolean;
  readonly onSearchChange: SearchChange<SupportRequestsSearch>;
}) {
  // The record being corrected — one value, the form open exactly while it holds one.
  const [correcting, setCorrecting] = useState<DataSubjectRequestRecord | null>(null);

  // Stable, both of them, because the list is memoized on them — and `reactCompiler` is off (AD-9).
  const changePage = useCallback(
    (next: number) => onSearchChange((current) => withSupportRequestsPage(current, next)),
    [onSearchChange],
  );
  const changePageSize = useCallback(
    (size: number) => onSearchChange((current) => withSupportRequestsPageSize(current, size)),
    [onSearchChange],
  );
  const finish = () => {
    setCorrecting(null);
    onSearchChange((current) => withSupportRequestsPage(current, 1));
  };

  return (
    <div aria-busy={refreshing}>
      <DataRequestsList
        page={page}
        onCorrect={setCorrecting}
        onPageChange={changePage}
        onPageSizeChange={changePageSize}
      />

      {correcting === null ? null : (
        <DataRequestDialog
          subject={{ kind: DATA_REQUEST_SUBJECT.RECORD, record: correcting }}
          onClose={() => setCorrecting(null)}
          onRecorded={finish}
        />
      )}
    </div>
  );
}
