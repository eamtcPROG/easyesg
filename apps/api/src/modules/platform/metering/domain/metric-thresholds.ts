import { ADOPTION_METRIC, type AdoptionMetric } from '../constants/adoption-metrics.constants';

/** Each metric's threshold, in contributing organizations; a metric absent has none set. */
export type MetricThresholds = ReadonlyMap<AdoptionMetric, number>;

/** The artefact's one member, spelled once. File-internal. */
const PAYLOAD = { THRESHOLDS: 'thresholds' } as const;

const METRICS: ReadonlySet<string> = new Set(Object.values(ADOPTION_METRIC));
const isMetric = (key: string): key is AdoptionMetric => METRICS.has(key);

/**
 * Why a payload is not a threshold set, or `null` (task 69; 182/55) — the artefact's publication rule, so the store
 * admits only what the reader reads: `{ "thresholds": { "<metric>": <whole number ≥ 1> } }`, each key a metric. A
 * metric may be left out, which marks every figure of it low-confidence.
 */
export function metricThresholdsRefusal(payload: unknown): string | null {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return 'not an object';
  const keys = Object.keys(payload);
  if (keys.length !== 1 || keys[0] !== PAYLOAD.THRESHOLDS) return 'holds anything but "thresholds"';
  const thresholds: unknown = (payload as { thresholds: unknown }).thresholds;
  if (typeof thresholds !== 'object' || thresholds === null || Array.isArray(thresholds)) return '"thresholds" is not an object';
  for (const [key, value] of Object.entries(thresholds)) {
    if (!isMetric(key)) return `"${key}" is not a metric`;
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) return `"${key}" is not a whole number of at least 1`;
  }
  return null;
}

/** The thresholds a payload holds, or `null` where `metricThresholdsRefusal` refuses it. */
export function readMetricThresholds(payload: unknown): MetricThresholds | null {
  if (metricThresholdsRefusal(payload) !== null) return null;
  const thresholds = (payload as { thresholds: Record<string, number> }).thresholds;
  return new Map(Object.entries(thresholds).filter((entry): entry is [AdoptionMetric, number] => isMetric(entry[0])));
}
