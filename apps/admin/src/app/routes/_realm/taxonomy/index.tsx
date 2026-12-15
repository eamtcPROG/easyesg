/**
 * A-04 — Taxonomy versions, mappings, migration runs · PA · UC-75 … UC-79 · Editor + Batch (tasks 67.6, 67.7)
 *
 * A version registered from what the release commits, the adoption schedule, a pair's mapping and its determination,
 * EFRAG's label diff, the exposure view, and the migration runs — UX-123's blast radius before a run starts. The screen
 * is `features/platform/taxonomy/`; this route owns only its addressable state, the open pair and the diff's locale
 * (UX-4). **The realm guard admits any operator; the api decides who reads**, as A-03's does.
 *
 * **Its reads start together** (task 278.3): the runs never needed the console's answer, and an address that names a
 * pair says which proposal and which label diff. **An address that names none** leaves those two to the screen, which
 * opens on the latest two versions and only the console's answer says which those are.
 */
import { createFileRoute } from '@tanstack/react-router';
import { openingRead } from '~/app/opening/opening-read';
import { TaxonomyConsoleSection } from '~/features/platform/taxonomy/components/section/taxonomy-console-section';
import { migrationRunsQuery } from '~/features/platform/taxonomy/queries/migration-runs';
import { labelDiffQuery, mappingProposalQuery, taxonomyConsoleQuery } from '~/features/platform/taxonomy/queries/taxonomy-console';
import { diffLocaleOf, openPair, readTaxonomySearch } from '~/features/platform/taxonomy/tools/taxonomy-search';
import { ScreenWords } from '~/i18n/screen-words';
import names from '~/messages/ro/names.json';
import taxonomy from '~/messages/ro/taxonomy.json';
import { useSearchChange } from '~/shared/search-change';

export const Route = createFileRoute('/_realm/taxonomy/')({
  validateSearch: readTaxonomySearch,
  staticData: {
    reads: ({ search: raw }) => {
      const search = readTaxonomySearch(raw);
      // The pair the address alone names: no version is known yet to default one from.
      const pair = openPair({ search, versions: [] });
      return [
        openingRead(taxonomyConsoleQuery()),
        openingRead(migrationRunsQuery()),
        ...(pair === null
          ? []
          : [openingRead(mappingProposalQuery(pair)), openingRead(labelDiffQuery({ ...pair, locale: diffLocaleOf(search) }))]),
      ];
    },
  },
  component: TaxonomyRoute,
});

const WORDS = { names, taxonomy };

function TaxonomyRoute() {
  const search = Route.useSearch();
  const onSearchChange = useSearchChange(Route.useNavigate());
  return (
    <ScreenWords platform={WORDS}>
      <div className="flex flex-col gap-[var(--space-7)] p-[var(--space-6)]">
        <TaxonomyConsoleSection search={search} onSearchChange={onSearchChange} />
      </div>
    </ScreenWords>
  );
}
