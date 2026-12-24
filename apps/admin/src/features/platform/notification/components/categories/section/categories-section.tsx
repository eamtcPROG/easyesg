import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'use-intl';
import { SessionEnded } from '~/realm/components/shared/session-ended';
import { REALM_READ } from '~/realm/tools/realm-read';
import { ListLoading } from '~/shared/list-loading';
import type { SearchChange } from '~/shared/search-change';
import { notificationCategoriesQuery } from '../../../queries/notification-categories';
import { readCategoriesOutcome } from '../../../tools/categories-read';
import type { NotificationCategoriesSearch } from '../../../tools/notification-categories-search';
import { NotificationCategoriesPage } from '../../page/notification-categories-page';
import { CategoriesBoard } from '../board/categories-board';
import { CategoriesForbidden } from '../states/categories-forbidden';
import { CategoriesUnavailable } from '../states/categories-unavailable';

/**
 * A-17's categories region (task 67.10). **The section reads and picks the arm**: the categories, §5.2's permission
 * state for a Billing Operator, a sign-in for a session that ended, or a retry — each beneath the screen's title.
 */
export function CategoriesSection({
  search,
  onSearchChange,
}: {
  readonly search: NotificationCategoriesSearch;
  readonly onSearchChange: SearchChange<NotificationCategoriesSearch>;
}) {
  const t = useTranslations('platform.notificationCategories');
  const query = useQuery(notificationCategoriesQuery());

  if (query.data === undefined) {
    return (
      <NotificationCategoriesPage>
        {query.isError ? (
          <CategoriesUnavailable onRetry={() => void query.refetch()} />
        ) : (
          <ListLoading label={t('loading')} />
        )}
      </NotificationCategoriesPage>
    );
  }

  const read = readCategoriesOutcome(query.data);
  switch (read.kind) {
    case REALM_READ.SIGNED_OUT:
      return <SessionEnded />;
    case REALM_READ.FORBIDDEN:
      return (
        <NotificationCategoriesPage>
          <CategoriesForbidden />
        </NotificationCategoriesPage>
      );
    case REALM_READ.UNAVAILABLE:
      return (
        <NotificationCategoriesPage>
          <CategoriesUnavailable onRetry={() => void query.refetch()} />
        </NotificationCategoriesPage>
      );
    case REALM_READ.READY:
      return <CategoriesBoard categories={read.categories} search={search} onSearchChange={onSearchChange} />;
  }
}
