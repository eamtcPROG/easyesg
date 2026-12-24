import type { AdminRosterRow, SystemAuditLogEntry } from '@easyesg/contracts';
import type { IndexPage } from '@easyesg/ui';
import { useCallback, useId } from 'react';
import { useTranslations } from 'use-intl';
import { ScreenCard } from '~/shared/screen-card';
import { ScreenCardBody } from '~/shared/screen-card-body';
import { ScreenCardTable } from '~/shared/screen-card-table';
import type { SearchChange } from '~/shared/search-change';
import {
  NO_LOG_FILTERS,
  logIsFiltered,
  withLogFilters,
  withLogPage,
  withLogPageSize,
  type AccountsSearch,
  type LogFilters,
  type LogView,
} from '../../../tools/accounts-search';
import { LogFiltersForm } from '../filters/log-filters-form';
import { LogList } from '../list/log-list';

/**
 * A-08's log, ready (task 67.4) — one card of its heading, its filters and its page. **Read-only by construction**:
 * nothing here writes, and §5.2's *read-only (the log)* state is the absence of any control on an entry —
 * which is also why its table has no action column (task 170; §5.2's preamble: *a row with nothing to
 * open carries none*). **Its page size is the operator's since task 170**, in the address like the rest.
 */
export function LogBoard({
  page,
  view,
  operators,
  onSearchChange,
}: {
  readonly page: IndexPage<SystemAuditLogEntry>;
  readonly view: LogView;
  readonly operators: readonly AdminRosterRow[];
  readonly onSearchChange: SearchChange<AccountsSearch>;
}) {
  const t = useTranslations('platform.accounts.log');
  const titleId = useId();

  const applyFilters = useCallback(
    (filters: LogFilters) => onSearchChange((current) => withLogFilters(current, filters)),
    [onSearchChange],
  );
  const clearFilters = useCallback(
    () => onSearchChange((current) => withLogFilters(current, NO_LOG_FILTERS)),
    [onSearchChange],
  );
  // Stable, like the two above, because the list is memoized on them — and `reactCompiler` is off (AD-9).
  const changePage = useCallback(
    (next: number) => onSearchChange((current) => withLogPage(current, next)),
    [onSearchChange],
  );
  const changePageSize = useCallback(
    (size: number) => onSearchChange((current) => withLogPageSize(current, size)),
    [onSearchChange],
  );

  return (
    <ScreenCard id={titleId} title={t('title')} description={t('lede')}>
      <ScreenCardBody>
        <LogFiltersForm view={view} operators={operators} onSubmit={applyFilters} onClear={clearFilters} />
      </ScreenCardBody>
      <ScreenCardTable>
        <LogList
          page={page}
          filtered={logIsFiltered(view)}
          onPageChange={changePage}
          onPageSizeChange={changePageSize}
          onClearFilters={clearFilters}
        />
      </ScreenCardTable>
    </ScreenCard>
  );
}
