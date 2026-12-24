import { useQuery } from '@tanstack/react-query';
import type { TaxonomyConsole } from '@easyesg/contracts';
import { useTranslations } from 'use-intl';
import { ScreenCard } from '~/shared/screen-card';
import { ScreenCardBody } from '~/shared/screen-card-body';
import { ScreenCardTable } from '~/shared/screen-card-table';
import { migrationRunsQuery } from '../../../queries/migration-runs';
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
    <ScreenCard id="taxonomy-runs" title={t('title')} description={t('lede')}>
      {pair === null ? null : (
        <ScreenCardBody>
          <RunsStart console={console} pair={pair} />
        </ScreenCardBody>
      )}
      <TaxonomyReadArms
        Frame={ScreenCardBody}
        query={query}
        ready={({ runs }) =>
          runs.length === 0 ? (
            <ScreenCardBody>
              <RunsEmpty />
            </ScreenCardBody>
          ) : (
            <ScreenCardTable>
              <RunsList runs={runs} />
            </ScreenCardTable>
          )
        }
      />
    </ScreenCard>
  );
}
