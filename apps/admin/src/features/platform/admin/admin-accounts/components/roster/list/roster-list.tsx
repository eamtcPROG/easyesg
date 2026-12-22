import type { AdminRosterRow } from '@easyesg/contracts';
import { DataTable, TABLE_CAPTION } from '@easyesg/ui';
import { memo } from 'react';
import { useTranslations } from 'use-intl';
import { WholeList } from '~/shared/whole-list';
import type { AccountAction } from '../../../tools/account-action-state';
import type { RosterTally } from '../../../tools/roster-tally';
import { useRosterColumns } from './roster-columns';

/** Hoisted, so the table receives the same function every render. */
const rowKey = (row: AdminRosterRow): string => row.id;

/**
 * A-08's account table (task 67.4). **A table, not an Index**: the roster is tens of rows, read whole,
 * with no page to turn and no search — and it is never empty, since the reader holds one of its
 * accounts.
 *
 * **It says how many rows it holds beneath itself** (task 170; §5.2's preamble), where a paged list's
 * pager would stand — the tally the board counted once, so it agrees with the header's summary.
 *
 * **Memoized** (task 278.4): a record opened over it redraws no row.
 */
export const RosterList = memo(function RosterList({
  rows,
  tally,
  operatorId,
  busy,
  onOpen,
  onControl,
  onOwnCredentials,
}: {
  readonly rows: readonly AdminRosterRow[];
  readonly tally: RosterTally;
  readonly operatorId: string;
  readonly busy: boolean;
  readonly onOpen: (id: string) => void;
  readonly onControl: (action: AccountAction) => void;
  /** Leads to A-19, from the reader's own row. */
  readonly onOwnCredentials: () => void;
}) {
  const t = useTranslations('platform.accounts.table');
  const columns = useRosterColumns({ operatorId, busy, onOpen, onControl, onOwnCredentials });

  return (
    <WholeList count={t('count', { accounts: tally.accounts, invitations: tally.invitations })}>
      <DataTable
        caption={t('caption')}
        captionAs={TABLE_CAPTION.HEARD}
        columns={columns}
        rows={rows}
        rowKey={rowKey}
      />
    </WholeList>
  );
});
