import type { OrganizationRegisterRow } from '@easyesg/contracts';
import type { IndexPage, SortDirection } from '@easyesg/ui';
import { useNavigate } from '@tanstack/react-router';
import { useCallback } from 'react';
import type { SearchChange } from '~/shared/search-change';
import {
  withPage,
  withPageSize,
  withSearch,
  withSelected,
  withSort,
  type RegisterSearch,
  type RegisterSort,
  type RegisterView,
} from '../../../tools/register-search';
import { RegisterPage } from '../../page/register-page';
import { RegisterList } from '../list/register-list';
import { OrganizationRecord } from '../record/organization-record';
import { RegisterSearchForm } from '../search/register-search-form';

/**
 * A-02's ready arm (task 67.3): the heading, the search, the table and — when one is chosen — the
 * account-level record in a dialogue over it (task 170; `design_spec.md` §5.2's preamble).
 *
 * **Every change is a navigation**, through `register-search.ts`'s transitions, so the view the
 * operator sees is always the view the address holds (UX-4): a reload, a bookmark or a link pasted
 * into a support ticket reopens the same search, order, page, page size and record.
 *
 * **Busy while the next page loads**, and still readable: `aria-busy` says a refresh is in flight,
 * over the previous page `keepPreviousData` keeps on screen.
 */
export function RegisterBoard({
  view,
  page,
  refreshing,
  onSearchChange,
  onReload,
}: {
  readonly view: RegisterView;
  readonly page: IndexPage<OrganizationRegisterRow>;
  readonly refreshing: boolean;
  readonly onSearchChange: SearchChange<RegisterSearch>;
  readonly onReload: () => void;
}) {
  const navigate = useNavigate();
  const selected =
    view.selected === null ? null : (page.rows.find((row) => row.id === view.selected) ?? null);

  // Stable, every one of them, because the list is memoized on all of them — and `reactCompiler` is off (AD-9).
  const onOpen = useCallback(
    (id: string) => onSearchChange((current) => withSelected(current, id)),
    [onSearchChange],
  );
  const onRequestAccess = useCallback(
    (id: string) => void navigate({ to: '/support-access', search: { organization: id } }),
    [navigate],
  );
  const onSortChange = useCallback(
    (sort: { readonly column: RegisterSort; readonly direction: SortDirection }) =>
      onSearchChange((current) => withSort(current, sort)),
    [onSearchChange],
  );
  const onPageChange = useCallback(
    (next: number) => onSearchChange((current) => withPage(current, next)),
    [onSearchChange],
  );
  const onClearSearch = useCallback(() => onSearchChange((current) => withSearch(current, '')), [onSearchChange]);
  const onPageSizeChange = useCallback(
    (size: number) => onSearchChange((current) => withPageSize(current, size)),
    [onSearchChange],
  );

  return (
    <RegisterPage total={page.total} busy={refreshing}>
      <RegisterSearchForm
        value={view.search}
        onSubmit={(q) => onSearchChange((current) => withSearch(current, q))}
      />

      <RegisterList
        page={page}
        search={view.search}
        sort={view.sort}
        direction={view.direction}
        onOpen={onOpen}
        onRequestAccess={onRequestAccess}
        onSortChange={onSortChange}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        onClearSearch={onClearSearch}
        onReload={onReload}
      />

      {selected === null ? null : (
        <OrganizationRecord row={selected} onClose={() => onSearchChange((current) => withSelected(current, null))} />
      )}
    </RegisterPage>
  );
}
