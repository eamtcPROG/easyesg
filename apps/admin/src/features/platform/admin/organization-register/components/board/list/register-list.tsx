import type { OrganizationRegisterRow } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, EmptyState, type IndexPage, type SortDirection } from '@easyesg/ui';
import { memo } from 'react';
import { useTranslations } from 'use-intl';
import { IndexView } from '~/shared/index-view';
import { isRegisterSort, type RegisterSort } from '../../../tools/register-search';
import { useRegisterColumns } from './register-columns';

/**
 * A-02's table (task 67.3), on the Index archetype with the console's chrome bound (`shared/index-view.tsx`).
 *
 * **Both empty states, and they teach opposite things** (§4.6, `IndexShell`'s rule): *first use* —
 * no organization has registered, and the console does not create one, so its action reloads — and
 * *filtered*, where the search matched nothing and the action clears it.
 *
 * **Memoized, and handed only what it draws** (task 278.4): the search in force and the order as values, never the view,
 * which also holds the open record — so opening one redraws the record and not every row behind it.
 */
export const RegisterList = memo(function RegisterList({
  page,
  search,
  sort,
  direction,
  onOpen,
  onRequestAccess,
  onSortChange,
  onPageChange,
  onPageSizeChange,
  onClearSearch,
  onReload,
}: {
  readonly page: IndexPage<OrganizationRegisterRow>;
  readonly search: string;
  readonly sort: RegisterSort;
  readonly direction: SortDirection;
  readonly onOpen: (id: string) => void;
  readonly onRequestAccess: (id: string) => void;
  readonly onSortChange: (sort: { readonly column: RegisterSort; readonly direction: SortDirection }) => void;
  readonly onPageChange: (page: number) => void;
  readonly onPageSizeChange: (pageSize: number) => void;
  readonly onClearSearch: () => void;
  readonly onReload: () => void;
}) {
  const t = useTranslations('platform.organizations');
  const columns = useRegisterColumns({ onOpen, onRequestAccess });

  return (
    <IndexView
      page={page}
      caption={t('table.caption')}
      columns={columns}
      rowKey={(row) => row.id}
      sort={{ column: sort, direction }}
      onSortChange={(next) => {
        // Only an ordering column emits a sort; IDNO has no control, and this is where that is true.
        if (isRegisterSort(next.column)) onSortChange({ column: next.column, direction: next.direction });
      }}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      empty={{
        firstUse: (
          <EmptyState
            title={t('empty.firstUse.title')}
            action={
              <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onReload}>
                {t('empty.firstUse.action')}
              </Button>
            }
          >
            {t('empty.firstUse.body')}
          </EmptyState>
        ),
        filtered: (
          <EmptyState
            title={t('empty.filtered.title')}
            action={
              <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onClearSearch}>
                {t('empty.filtered.action')}
              </Button>
            }
          >
            {t('empty.filtered.body', { search })}
          </EmptyState>
        ),
      }}
    />
  );
});
