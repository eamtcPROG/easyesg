import type { AdoptionMetrics } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import type { SearchChange } from '~/shared/search-change';
import { adoptionMetricsExportUrl } from '../../queries/adoption-metrics';
import type { MetricsSearch } from '../../tools/metrics-search';
import { FiguresRegion } from '../figures/figures-region';
import { MetricsFiltersForm } from '../filters/metrics-filters-form';
import { FunnelRegion } from '../funnel/funnel-region';
import { RuleFiringsRegion } from '../rules/rule-firings-region';
import { METRICS_MESSAGES } from '../shared/metrics-messages';

/**
 * A-06 read (task 69.2; UC-83, UC-84; `design_spec.md` A-06): the Dashboard's fixed elements — the period and its
 * export, the filter row, FR-83's four figures — then the artboard's funnel and rule firings. **The export is the view
 * as filtered**, a link to the api's CSV, which records it (182/56).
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
    <div className="flex flex-col gap-[var(--space-7)]">
      <header className="flex flex-wrap items-end justify-between gap-[var(--space-4)]">
        <div className="flex flex-col gap-[var(--space-2)]">
          <h1 className="t-heading-2">{t('title')}</h1>
          <p className="t-body text-[var(--text-muted)]">{t('lede')}</p>
          <p className="t-caption text-[var(--text-muted)]">{t('period', { from: metrics.period.from, to: metrics.period.to })}</p>
        </div>
        <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
          <a href={adoptionMetricsExportUrl(search)}>{t('export')}</a>
        </Button>
      </header>
      <MetricsFiltersForm metrics={metrics} search={search} onSearchChange={onSearchChange} />
      <FiguresRegion metrics={metrics} />
      <FunnelRegion funnel={metrics.funnel} />
      <RuleFiringsRegion firings={metrics.ruleFirings} />
    </div>
  );
}
