import { useQuery } from '@tanstack/react-query';
import { API_OUTCOME } from '@easyesg/contracts';
import { useTranslations } from 'use-intl';
import { ScreenCard } from '~/shared/screen-card';
import { ScreenCardBody } from '~/shared/screen-card-body';
import type { SearchChange } from '~/shared/search-change';
import { grantsWithRequestsQuery } from '../../../queries/support-access';
import { withGrant, type SupportAccessSearch } from '../../../tools/support-access-search';
import { SupportAccessUnavailable } from '../../shared/support-access-unavailable';
import { WithRequestItem } from '../list/with-request-item';

const TITLE_ID = 'support-access-with-request';

/**
 * *Granted with a request* (task 238; `design_spec.md` A-07; `architecture.md` §12.5.6's task-238 row (3)) — every
 * grant an Organization Administrator gave as they wrote to support that runs now, across organizations, each opening
 * the one report it names, read-only, to any operator.
 *
 * **The screen's refusals are the in-progress region's to say**, which reads the same realm; this one draws nothing on
 * a refusal or while loading, and its own retry where the read failed.
 */
export function WithRequestSection({
  onSearchChange,
}: {
  readonly onSearchChange: SearchChange<SupportAccessSearch>;
}) {
  const t = useTranslations('platform.supportAccess.withRequest');
  const query = useQuery(grantsWithRequestsQuery());

  if (query.data === undefined) {
    return query.isError ? <SupportAccessUnavailable onRetry={() => void query.refetch()} /> : null;
  }
  if (query.data.status !== API_OUTCOME.Ok) return null;
  const running = query.data.value.items;

  if (running.length === 0) return <ScreenCard id={TITLE_ID} title={t('title')} description={t('empty')} />;
  return (
    <ScreenCard id={TITLE_ID} title={t('title')}>
      <ScreenCardBody>
        <ul className="flex flex-col gap-[var(--space-5)]">
          {running.map((entry) => (
            <li key={entry.id}>
              <WithRequestItem entry={entry} onRead={() => onSearchChange((current) => withGrant(current, entry.id))} />
            </li>
          ))}
        </ul>
      </ScreenCardBody>
    </ScreenCard>
  );
}
