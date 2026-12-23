import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'use-intl';
import { SessionEnded } from '~/realm/components/shared/session-ended';
import { REALM_READ } from '~/realm/tools/realm-read';
import { ScreenCard } from '~/shared/screen-card';
import { ScreenCardBody } from '~/shared/screen-card-body';
import type { SearchChange } from '~/shared/search-change';
import { supportAccessLogQuery } from '../../../queries/support-access';
import { inProgressOf, readLogOutcome } from '../../../tools/support-access-read';
import { FIRST_LOG_PAGE, withGrant, type SupportAccessSearch } from '../../../tools/support-access-search';
import { SupportAccessForbidden } from '../../shared/support-access-forbidden';
import { SupportAccessLoading } from '../../shared/support-access-loading';
import { SupportAccessUnavailable } from '../../shared/support-access-unavailable';
import { InProgressItem } from '../list/in-progress-item';

const TITLE_ID = 'support-access-in-progress';

/**
 * What is in progress (task 67.9; UC-85) — requests an organization has yet to answer, and grants running now, each
 * running one with its countdown (UX-124). **The section reads and picks the arm**, and **it speaks for the whole
 * view's refusals**: the regions beside it read the same realm, and one explanation of a boundary is enough.
 *
 * **Read from the log's first page**, newest first: a request is in progress for at most 24 hours and a grant for 60
 * minutes, so they are the newest entries — and reading it here shares the log view's cache (`FIRST_LOG_PAGE`), so
 * opening that tab logs no second read.
 *
 * **Every Platform Administrator may end any running grant** (project owner, 14 Sep 2026), so each one offers the
 * end; **only the operator who asked may read under it**, so only their own offer the reports.
 */
export function InProgressSection({
  operatorId,
  onSearchChange,
}: {
  readonly operatorId: string;
  readonly onSearchChange: SearchChange<SupportAccessSearch>;
}) {
  const t = useTranslations('platform.supportAccess.inProgress');
  const query = useQuery(supportAccessLogQuery(FIRST_LOG_PAGE));

  if (query.data === undefined) {
    return query.isError ? (
      <SupportAccessUnavailable onRetry={() => void query.refetch()} />
    ) : (
      <ScreenCard id={TITLE_ID} title={t('title')}>
        <ScreenCardBody>
          <SupportAccessLoading />
        </ScreenCardBody>
      </ScreenCard>
    );
  }

  const read = readLogOutcome({ outcome: query.data, view: FIRST_LOG_PAGE });
  switch (read.kind) {
    case REALM_READ.SIGNED_OUT:
      return <SessionEnded />;
    case REALM_READ.FORBIDDEN:
      return <SupportAccessForbidden />;
    case REALM_READ.UNAVAILABLE:
      return <SupportAccessUnavailable onRetry={() => void query.refetch()} />;
    case REALM_READ.READY: {
      const { awaiting, active } = inProgressOf(read.page.rows);
      const running = [...active, ...awaiting];
      if (running.length === 0) return <ScreenCard id={TITLE_ID} title={t('title')} description={t('empty')} />;
      return (
        <ScreenCard id={TITLE_ID} title={t('title')}>
          <ScreenCardBody>
            <ul className="flex flex-col gap-[var(--space-5)]">
              {running.map((entry) => (
                <li key={entry.id}>
                  <InProgressItem
                    entry={entry}
                    mayRead={entry.requesterId === operatorId}
                    onRead={() => onSearchChange((current) => withGrant(current, entry.id))}
                  />
                </li>
              ))}
            </ul>
          </ScreenCardBody>
        </ScreenCard>
      );
    }
  }
}
