import type { TaxonomyConsole } from '@easyesg/contracts';
import type { SearchChange } from '~/shared/search-change';
import {
  TAXONOMY_VIEW,
  diffLocaleOf,
  openPair,
  taxonomyViewOf,
  type TaxonomySearch,
} from '../../tools/taxonomy-search';
import { AdoptionRegion } from '../adoption/section/adoption-region';
import { ExposureRegion } from '../exposure/section/exposure-region';
import { LabelDiffRegion } from '../labels/section/label-diff-region';
import { MappingRegion } from '../mapping/section/mapping-region';
import { RunsRegion } from '../runs/section/runs-region';
import { VersionsRegion } from '../versions/versions-region';

/**
 * A-04's open view (tasks 67.6, 67.7, 294): the version record and the adoption schedule; the pair's mapping and its
 * EFRAG label diff; or the exposure and the migration runs, UX-123's Batch half. **Only the open one is mounted**, so
 * only its data is read. **The open pair is the address's** (UX-4), defaulting to the latest two versions.
 */
export function TaxonomyBoard({
  console,
  search,
  onSearchChange,
}: {
  readonly console: TaxonomyConsole;
  readonly search: TaxonomySearch;
  readonly onSearchChange: SearchChange<TaxonomySearch>;
}) {
  const pair = openPair({ search, versions: console.versions.map((version) => version.version) });

  switch (taxonomyViewOf(search)) {
    case TAXONOMY_VIEW.VERSIONS:
      return (
        <>
          <VersionsRegion console={console} />
          <AdoptionRegion console={console} />
        </>
      );
    case TAXONOMY_VIEW.MAPPING:
      return (
        <>
          <MappingRegion
            console={console}
            pair={pair}
            onPairChange={(next) => onSearchChange((current) => ({ ...current, ...next }))}
          />
          {pair === null ? null : (
            <LabelDiffRegion
              pair={pair}
              locale={diffLocaleOf(search)}
              onLocaleChange={(locale) => onSearchChange((current) => ({ ...current, ...pair, locale }))}
            />
          )}
        </>
      );
    case TAXONOMY_VIEW.RUNS:
      return (
        <>
          <ExposureRegion />
          <RunsRegion console={console} pair={pair} />
        </>
      );
  }
}
