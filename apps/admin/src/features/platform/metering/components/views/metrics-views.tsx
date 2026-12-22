import type { AdoptionMetrics } from '@easyesg/contracts';
import { useTranslations } from 'use-intl';
import { ScreenTabs } from '~/shared/screen-tabs';
import { METRICS_VIEW, metricsViewOf, withMetricsView, type MetricsSearch } from '../../tools/metrics-search';
import { FunnelRegion } from '../funnel/funnel-region';
import { RuleFiringsRegion } from '../rules/rule-firings-region';
import { METRICS_MESSAGES } from '../shared/metrics-messages';

/**
 * A-06's two views beneath the figures (task 294; `design_spec.md` §5.2): where reports stop, and what the rules find.
 * **Beneath rather than under the title**, since the figures belong to neither; each tab keeps the period and the
 * segment, which the whole screen is read by.
 */
export function MetricsViews({ metrics, search }: { readonly metrics: AdoptionMetrics; readonly search: MetricsSearch }) {
  const t = useTranslations(`${METRICS_MESSAGES}.views`);
  const view = metricsViewOf(search);
  return (
    <div className="flex flex-col gap-[var(--space-6)]">
      <ScreenTabs
        to="/metrics"
        current={view}
        tabs={Object.values(METRICS_VIEW).map((key) => ({ key, name: t(key), search: withMetricsView(search, key) }))}
      />
      {view === METRICS_VIEW.RULES ? (
        <RuleFiringsRegion firings={metrics.ruleFirings} />
      ) : (
        <FunnelRegion funnel={metrics.funnel} />
      )}
    </div>
  );
}
