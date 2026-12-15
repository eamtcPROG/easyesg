import { useQuery } from '@tanstack/react-query';
import type { TaxonomyConsole } from '@easyesg/contracts';
import { useTranslations } from 'use-intl';
import { migrationRunsQuery } from '../../../queries/migration-runs';
import { TaxonomyRegion } from '../../shared/taxonomy-region';
import { TaxonomyReadArms } from '../../states/taxonomy-read-arms';
import { RunsList } from '../list/runs-list';
import { RUNS_MESSAGES } from '../shared/runs-messages';
import { RunsStart } from '../start/runs-start';
import { RunsEmpty } from '../states/runs-empty';

/**
 * UC-78's batch half on A-04 (task 67.7; FR-69; 182/42, 182/43): the latest runs, each with what it moved, and the start
 * of a run over the open pair. **The section reads the runs and picks the arm**; the start, the list and the empty state
 * each draw what they are handed. A run's progress, result and revert are its own page.
 */
export function RunsRegion({
  console,
  pair,
}: {
  readonly console: TaxonomyConsole;
  readonly pair: { readonly from: string; readonly to: string } | null;
}) {
  const t = useTranslations(RUNS_MESSAGES);
  const query = useQuery(migrationRunsQuery());

  return (
    <TaxonomyRegion id="taxonomy-runs" title={t('title')} lede={t('lede')}>
      {pair === null ? null : <RunsStart console={console} pair={pair} />}
      <TaxonomyReadArms query={query} ready={({ runs }) => (runs.length === 0 ? <RunsEmpty /> : <RunsList runs={runs} />)} />
    </TaxonomyRegion>
  );
}
