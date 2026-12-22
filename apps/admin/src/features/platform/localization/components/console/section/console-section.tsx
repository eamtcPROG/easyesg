import { useQuery } from '@tanstack/react-query';
import { ADMIN_PERMISSION } from '@easyesg/contracts';
import { useTranslations } from 'use-intl';
import { SessionEnded } from '~/realm/components/shared/session-ended';
import { adminSessionQuery } from '~/realm/queries/session';
import { REALM_READ } from '~/realm/tools/realm-read';
import { ListLoading } from '~/shared/list-loading';
import type { SearchChange } from '~/shared/search-change';
import { contentConsoleQuery } from '../../../queries/content-console';
import { readContentConsoleOutcome } from '../../../tools/content-console-read';
import type { ContentConsoleSearch } from '../../../tools/content-console-search';
import { ConsoleBoard } from '../board/console-board';
import { ContentPage } from '../page/content-page';
import { ContentForbidden } from '../states/content-forbidden';
import { ContentUnavailable } from '../states/content-unavailable';

/**
 * A-03's region (task 67.5). **The section reads and picks the arm**: the board, the permission state for an operator
 * whose roles hold no content permission, a sign-in for a session that ended, or a retry — each under the screen's
 * title and its tabs. One read answers all three views, since the api gives the items, the queue and the registration
 * together.
 */
export function ConsoleSection({
  search,
  onSearchChange,
}: {
  readonly search: ContentConsoleSearch;
  readonly onSearchChange: SearchChange<ContentConsoleSearch>;
}) {
  const t = useTranslations('platform.content');
  const { data: operator } = useQuery(adminSessionQuery);
  const canPublish = operator?.permissions.includes(ADMIN_PERMISSION.CONTENT_PUBLISH) ?? false;
  const query = useQuery(contentConsoleQuery());

  const unavailable = (
    <ContentPage search={search} canPublish={canPublish}>
      <ContentUnavailable onRetry={() => void query.refetch()} />
    </ContentPage>
  );
  if (query.data === undefined) {
    return query.isError ? (
      unavailable
    ) : (
      <ContentPage search={search} canPublish={canPublish}>
        <ListLoading label={t('loading')} />
      </ContentPage>
    );
  }

  const read = readContentConsoleOutcome(query.data);
  switch (read.kind) {
    case REALM_READ.SIGNED_OUT:
      return <SessionEnded />;
    case REALM_READ.FORBIDDEN:
      return (
        <ContentPage search={search} canPublish={canPublish}>
          <ContentForbidden />
        </ContentPage>
      );
    case REALM_READ.UNAVAILABLE:
      return unavailable;
    case REALM_READ.READY:
      return <ConsoleBoard view={read.console} search={search} canPublish={canPublish} onSearchChange={onSearchChange} />;
  }
}
