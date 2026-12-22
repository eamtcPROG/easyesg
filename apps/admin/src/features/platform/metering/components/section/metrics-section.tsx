import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { SessionEnded } from '~/realm/components/shared/session-ended';
import { REALM_READ } from '~/realm/tools/realm-read';
import type { SearchChange } from '~/shared/search-change';
import { adoptionMetricsQuery } from '../../queries/adoption-metrics';
import { readMetricsOutcome } from '../../tools/metrics-read';
import type { MetricsSearch } from '../../tools/metrics-search';
import { MetricsBoard } from '../board/metrics-board';
import { MetricsPage } from '../page/metrics-page';
import { MetricsForbidden } from '../states/metrics-forbidden';
import { MetricsLoading } from '../states/metrics-loading';
import { MetricsUnavailable } from '../states/metrics-unavailable';

/**
 * A-06's read and its arms (task 69.2; §5.2's states): loading, the session ended, the permission state from the api's
 * 403, a recoverable failure, and the board. **The previous view stays while a new filter is read**, so the figures do
 * not blank between two periods.
 */
export function MetricsSection({
  search,
  onSearchChange,
}: {
  readonly search: MetricsSearch;
  readonly onSearchChange: SearchChange<MetricsSearch>;
}) {
  const query = useQuery({ ...adoptionMetricsQuery(search), placeholderData: keepPreviousData });

  const unavailable = (
    <MetricsPage>
      <MetricsUnavailable onRetry={() => void query.refetch()} />
    </MetricsPage>
  );
  if (query.data === undefined) {
    return query.isError ? (
      unavailable
    ) : (
      <MetricsPage>
        <MetricsLoading />
      </MetricsPage>
    );
  }
  const read = readMetricsOutcome(query.data);
  switch (read.kind) {
    case REALM_READ.SIGNED_OUT:
      return <SessionEnded />;
    case REALM_READ.FORBIDDEN:
      return (
        <MetricsPage>
          <MetricsForbidden />
        </MetricsPage>
      );
    case REALM_READ.UNAVAILABLE:
      return unavailable;
    case REALM_READ.READY:
      return <MetricsBoard metrics={read.metrics} search={search} onSearchChange={onSearchChange} />;
  }
}
