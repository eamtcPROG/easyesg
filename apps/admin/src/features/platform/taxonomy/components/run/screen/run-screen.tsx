import { useMutationState, useQuery } from '@tanstack/react-query';
import { useFormatter, useTranslations } from 'use-intl';
import { migrationRunQuery, runActsKey } from '../../../queries/migration-runs';
import { TaxonomyReadArms } from '../../states/taxonomy-read-arms';
import { RunOrganizations } from '../organizations/run-organizations';
import { RunPage } from '../page/run-page';
import { RunUnread } from '../page/run-unread';
import { RUN_MESSAGES } from '../shared/run-messages';
import { RunSummary } from '../summary/run-summary';

/**
 * A-04's migration run, UX-123's batch page (task 67.7; UC-78; FR-69; 182/42, 182/43): progress per organization, then
 * the result, then one step back. **Its read polls while the worker moves it** (`migrationRunQuery`), and for a minute
 * after a retry or a revert pressed here until the run shows it done (task 264) — the presses read from the mutation
 * cache, where `RunSummary` makes them under `runActsKey`. Counts and outcomes only — never a report's value (D-5).
 */
export function RunScreen({ runId }: { readonly runId: string }) {
  const t = useTranslations(RUN_MESSAGES);
  const format = useFormatter();
  const presses = useMutationState({ filters: { mutationKey: runActsKey(runId) }, select: (act) => act.state.submittedAt });
  const query = useQuery(migrationRunQuery({ runId, presses }));

  return (
    <TaxonomyReadArms
      Frame={RunUnread}
      query={query}
      ready={(run) => (
        <RunPage
          title={t('title', { from: run.from, to: run.to })}
          description={t('started', {
            at: format.dateTime(new Date(run.requestedAt), 'stamp'),
            by: run.requestedBy ?? t('unknownOperator'),
          })}
        >
          <RunSummary run={run} />
          <RunOrganizations organizations={run.organizations} />
        </RunPage>
      )}
    />
  );
}
