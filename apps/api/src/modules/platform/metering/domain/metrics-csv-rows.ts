import { ADOPTION_METRIC, REVIEW_STEP } from '../constants/adoption-metrics.constants';
import type { Confidence } from '../models/adoption-metrics.model';
import type { WordedAdoptionMetrics } from '../models/worded-adoption-metrics.model';

const HOUR_MS = 3_600_000;

/** A word of A-06's catalogue by its key under `platform.metrics`, in the reader's language. */
export type Say = (key: string, params?: Record<string, unknown>) => string;

/**
 * A-06's figures as CSV rows (task 69; 182/56; UC-84): a header, then each figure a row carrying the period and segment
 * it was read under, so a file read away from the screen says what it counts. **Values are machine-readable** — a count
 * as a whole number, a time in hours to two places, a rate as a percent to one — and every word is the reader's.
 */
export function csvRows(metrics: WordedAdoptionMetrics, say: Say): (string | number | null)[][] {
  const all = say('segment.all');
  const filters = [
    metrics.period.from,
    metrics.period.to,
    metrics.segmentLabels.plan ?? all,
    metrics.segmentLabels.locale ?? all,
    metrics.segmentLabels.legalForm ?? all,
  ];
  const metric = (key: string) => say(`csv.metrics.${key}`);
  const marked = (confidence: Confidence) => [
    confidence.contributing,
    say(confidence.lowConfidence ? 'csv.confidence.low' : 'csv.confidence.reliable'),
  ];
  const row = (name: string, breakdown: string, value: number | null, unit: string, confidence: Confidence) => [
    ...filters,
    name,
    breakdown,
    value,
    say(`csv.units.${unit}`),
    ...marked(confidence),
  ];
  const hours = (ms: number | null) => (ms === null ? null : Math.round((ms / HOUR_MS) * 100) / 100);
  const stepName = (step: string) => (step === REVIEW_STEP ? say('csv.review') : step);
  const measure = (step: string, key: string) => say('csv.funnelMeasure', { step: stepName(step), measure: say(`csv.measures.${key}`) });

  const completing = metrics.completingOrganizations;
  const exportsCount = metrics.exportsByFormat;
  const funnelMetric = metric(ADOPTION_METRIC.MODULE_FUNNEL);
  return [
    ['from', 'to', 'plan', 'locale', 'legalForm', 'metric', 'breakdown', 'value', 'unit', 'contributing', 'confidence'].map(
      (column) => say(`csv.columns.${column}`),
    ),
    row(metric(ADOPTION_METRIC.COMPLETING_ORGANIZATIONS), '', completing.value, 'organizations', completing),
    row(metric(ADOPTION_METRIC.EXPORTS_BY_FORMAT), say('csv.formats.pdf'), exportsCount.pdf, 'exports', exportsCount),
    row(metric(ADOPTION_METRIC.EXPORTS_BY_FORMAT), say('csv.formats.xlsx'), exportsCount.xlsx, 'exports', exportsCount),
    row(metric(ADOPTION_METRIC.AVERAGE_COMPLETION_TIME), '', hours(metrics.averageCompletionMs.value), 'hours', metrics.averageCompletionMs),
    row(
      metric(ADOPTION_METRIC.EXPORT_USAGE_RATE),
      '',
      metrics.exportUsageRate.value === null ? null : Math.round(metrics.exportUsageRate.value * 1000) / 10,
      'percent',
      metrics.exportUsageRate,
    ),
    ...metrics.funnel.flatMap((step) => [
      row(funnelMetric, measure(step.step, 'reached'), step.reached, 'reports', step),
      row(funnelMetric, measure(step.step, 'completed'), step.completed, 'reports', step),
      row(funnelMetric, measure(step.step, 'stalled'), step.stalled, 'reports', step),
      row(funnelMetric, measure(step.step, 'median'), hours(step.medianMs), 'hours', step),
      ...(step.supportTickets === null ? [] : [row(funnelMetric, measure(step.step, 'tickets'), step.supportTickets, 'requests', step)]),
    ]),
    ...metrics.ruleFirings.map((firing) => row(metric(ADOPTION_METRIC.RULE_FIRINGS), firing.name, firing.firings, 'findings', firing)),
  ];
}
