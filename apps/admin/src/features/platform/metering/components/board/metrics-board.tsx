import type { AdoptionMetrics } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import type { SearchChange } from '~/shared/search-change';
import { adoptionMetricsExportUrl } from '../../queries/adoption-metrics';
import type { MetricsSearch } from '../../tools/metrics-search';
import { FiguresRegion } from '../figures/figures-region';
import { MetricsFiltersForm } from '../filters/metrics-filters-form';
import { MetricsPage } from '../page/metrics-page';
import { METRICS_MESSAGES } from '../shared/metrics-messages';
import { MetricsViews } from '../views/metrics-views';

/**
 * A-06 read (task 69.2; UC-83, UC-84; `design_spec.md` A-06): the Dashboard's fixed elements — the period and its
 * export, the filter row, FR-83's four figures — then the funnel and the rule firings, one at a time (task 294). **The
 * export is everything the filters read**, whichever view is open: a link to the api's CSV, which records it (182/56).
 */
export function MetricsBoard({
  metrics,
  search,
  onSearchChange,
}: {
  readonly metrics: AdoptionMetrics;
  readonly search: MetricsSearch;
  readonly onSearchChange: SearchChange<MetricsSearch>;
}) {
  const t = useTranslations(METRICS_MESSAGES);

  return (
    <MetricsPage
      period={{ from: metrics.period.from, to: metrics.period.to }}
      action={
        <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
          <a href={adoptionMetricsExportUrl(search)}>{t('export')}</a>
        </Button>
      }
    >
      <MetricsFiltersForm metrics={metrics} search={search} onSearchChange={onSearchChange} />
      <FiguresRegion metrics={metrics} />
      <MetricsViews metrics={metrics} search={search} />
    </MetricsPage>
  );
}
