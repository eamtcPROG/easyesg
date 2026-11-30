/**
 * A-06 — Adoption metrics · PA · UC-83, UC-84 · Dashboard (task 69)
 *
 * FR-83's four figures, the module funnel and the top rule firings, each with its confidence mark, for a period and a
 * segment held in the URL (`?from`, `?to`, `?plan`, `?locale`, `?legalForm`), exportable as a CSV the api records. The
 * screen is `features/platform/metering/`; this route reads the address and hands it over.
 *
 * **The realm guard admits any operator; the api decides who reads** — `metrics.read`, the Operations role's. An
 * operator without it sees §5.2's permission state, drawn from the api's 403.
 */
import { createFileRoute } from '@tanstack/react-router';
import { MetricsSection } from '~/features/platform/metering/components/section/metrics-section';
import { readMetricsSearch } from '~/features/platform/metering/tools/metrics-search';

export const Route = createFileRoute('/_realm/metrics')({
  validateSearch: readMetricsSearch,
  component: AdoptionMetricsRoute,
});

function AdoptionMetricsRoute() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <div className="flex flex-col gap-[var(--space-7)] p-[var(--space-6)]">
      <MetricsSection search={search} onSearchChange={(next) => void navigate({ search: next, resetScroll: false })} />
    </div>
  );
}
