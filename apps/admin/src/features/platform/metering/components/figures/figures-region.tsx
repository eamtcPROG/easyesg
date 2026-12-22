import type { AdoptionMetrics } from '@easyesg/contracts';
import { useFormatter, useTranslations } from 'use-intl';
import { metricHours } from '../../tools/metric-hours';
import { METRICS_MESSAGES } from '../shared/metrics-messages';
import { MetricFigure } from './metric-figure';

/** FR-83's four figures (task 69.2; UC-83), each with its confidence mark; a figure the period gives no value reads —. */
export function FiguresRegion({ metrics }: { readonly metrics: AdoptionMetrics }) {
  const t = useTranslations(`${METRICS_MESSAGES}.figures`);
  const tMetrics = useTranslations(METRICS_MESSAGES);
  const format = useFormatter();
  const { completingOrganizations, exportsByFormat, averageCompletionMs, exportUsageRate } = metrics;

  return (
    <section aria-labelledby="metrics-figures" className="flex flex-col gap-[var(--space-5)]">
      <h2 id="metrics-figures" className="t-heading-2">
        {t('title')}
      </h2>
      <div className="grid gap-[var(--space-5)] sm:grid-cols-2 xl:grid-cols-4">
        <MetricFigure
          title={t('completing.title')}
          value={format.number(completingOrganizations.value ?? 0)}
          caption={t('completing.caption')}
          contributing={completingOrganizations.contributing}
          lowConfidence={completingOrganizations.lowConfidence}
        />
        <MetricFigure
          title={t('exports.title')}
          value={t('exports.value', { pdf: exportsByFormat.pdf, xlsx: exportsByFormat.xlsx })}
          caption={t('exports.caption')}
          contributing={exportsByFormat.contributing}
          lowConfidence={exportsByFormat.lowConfidence}
        />
        <MetricFigure
          title={t('completion.title')}
          value={
            averageCompletionMs.value === null
              ? tMetrics('none')
              : t('completion.value', { hours: metricHours(averageCompletionMs.value) })
          }
          caption={t('completion.caption')}
          contributing={averageCompletionMs.contributing}
          lowConfidence={averageCompletionMs.lowConfidence}
        />
        <MetricFigure
          title={t('rate.title')}
          value={
            exportUsageRate.value === null
              ? tMetrics('none')
              : format.number(exportUsageRate.value, { style: 'percent', maximumFractionDigits: 1 })
          }
          caption={t('rate.caption')}
          contributing={exportUsageRate.contributing}
          lowConfidence={exportUsageRate.lowConfidence}
        />
      </div>
    </section>
  );
}
