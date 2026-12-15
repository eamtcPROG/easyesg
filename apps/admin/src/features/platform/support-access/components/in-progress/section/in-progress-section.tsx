import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'use-intl';
import { SessionEnded } from '~/realm/components/shared/session-ended';
import { REALM_READ } from '~/realm/tools/realm-read';
import type { SearchChange } from '~/shared/search-change';
import { supportAccessLogQuery } from '../../../queries/support-access';
import { inProgressOf, readLogOutcome } from '../../../tools/support-access-read';
import { firstLogPageOf, withGrant, type SupportAccessSearch } from '../../../tools/support-access-search';
import { SupportAccessForbidden } from '../../shared/support-access-forbidden';
import { SupportAccessLoading } from '../../shared/support-access-loading';
import { SupportAccessUnavailable } from '../../shared/support-access-unavailable';
import { InProgressItem } from '../list/in-progress-item';

/**
 * What is in progress (task 67.9; UC-85) — requests an organization has yet to answer, and grants running now, each
 * running one with its countdown (UX-124). **The section reads and picks the arm**, and **it speaks for the whole
 * screen's refusals**: the log below reads the same realm, and one explanation of a boundary is enough.
 *
 * **Read from the log's first page**, newest first: a request is in progress for at most 24 hours and a grant for 60
 * minutes, so they are the newest entries — and reading it here shares the log region's cache and its poll. **At the
 * size the log is showing** (`firstLogPageOf`, task 170), which is what keeps that sharing true once the size can be
 * chosen; the window this region sees is that size.
 *
 * **Every Platform Administrator may end any running grant** (project owner, 14 Sep 2026), so each one offers the
 * end; **only the operator who asked may read under it**, so only their own offer the reports.
 */
export function InProgressSection({
  search,
  operatorId,
  onSearchChange,
}: {
  readonly search: SupportAccessSearch;
  readonly operatorId: string;
  readonly onSearchChange: SearchChange<SupportAccessSearch>;
}) {
  const t = useTranslations('platform.supportAccess.inProgress');
  const view = firstLogPageOf(search);
  const query = useQuery(supportAccessLogQuery(view));

  if (query.data === undefined) {
    return query.isError ? (
      <SupportAccessUnavailable onRetry={() => void query.refetch()} />
    ) : (
      <SupportAccessLoading />
    );
  }

  const read = readLogOutcome({ outcome: query.data, view });
  switch (read.kind) {
    case REALM_READ.SIGNED_OUT:
      return <SessionEnded />;
    case REALM_READ.FORBIDDEN:
      return <SupportAccessForbidden />;
    case REALM_READ.UNAVAILABLE:
      return <SupportAccessUnavailable onRetry={() => void query.refetch()} />;
    case REALM_READ.READY: {
      const { awaiting, active } = inProgressOf(read.page.rows);
      return (
        <section aria-label={t('region')} className="flex flex-col gap-[var(--space-4)]">
          <h2 className="t-heading-2">{t('title')}</h2>
          {awaiting.length === 0 && active.length === 0 ? (
            <p className="t-body text-[var(--text-muted)]">{t('empty')}</p>
          ) : (
            <ul className="flex flex-col gap-[var(--space-3)]">
              {[...active, ...awaiting].map((entry) => (
                <li key={entry.id}>
                  <InProgressItem
                    entry={entry}
                    mayRead={entry.requesterId === operatorId}
                    onRead={() => onSearchChange((current) => withGrant(current, entry.id))}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      );
    }
  }
}
