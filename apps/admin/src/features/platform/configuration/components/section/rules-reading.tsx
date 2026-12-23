import { useQuery } from '@tanstack/react-query';
import { API_OUTCOME } from '@easyesg/contracts';
import type { SearchChange } from '~/shared/search-change';
import { rulesConsoleQuery, rulesVocabularyQuery } from '../../queries/rules-console';
import { FAMILY_OF_VIEW, rulesViewOf, type RulesSearch } from '../../tools/address/rules-search';
import { RulesFailure } from '../states/rules-failure';
import { RulesLoading } from '../states/rules-loading';
import { RulesUnavailable } from '../states/rules-unavailable';
import { RuleSets } from './rule-sets';

/**
 * A-05's readings and the arm they pick (task 295): the open view's sets, a refusal, or a retry — one read of the sets
 * for the three views, and one of the words every table names its rows by.
 *
 * **Neither is drawn without the other**: a set with no words would be a table of keys, which no operator is shown.
 */
export function RulesReading({
  search,
  onSearchChange,
}: {
  readonly search: RulesSearch;
  readonly onSearchChange: SearchChange<RulesSearch>;
}) {
  const sets = useQuery(rulesConsoleQuery());
  const words = useQuery(rulesVocabularyQuery());
  const retry = () => {
    for (const read of [sets, words]) if (read.data?.status !== API_OUTCOME.Ok) void read.refetch();
  };
  if (sets.isError || words.isError) return <RulesUnavailable onRetry={retry} />;
  if (sets.data === undefined || words.data === undefined) return <RulesLoading />;
  if (sets.data.status !== API_OUTCOME.Ok) return <RulesFailure failure={sets.data} onRetry={retry} />;
  if (words.data.status !== API_OUTCOME.Ok) return <RulesFailure failure={words.data} onRetry={retry} />;

  const view = rulesViewOf(search);
  return (
    <RuleSets
      key={view}
      view={view}
      sets={sets.data.value.sets.filter(({ family }) => family === FAMILY_OF_VIEW[view])}
      vocabulary={words.data.value}
      search={search}
      onSearchChange={onSearchChange}
    />
  );
}
