import type { MetricThresholds } from '../domain/metric-thresholds';

/** The thresholds in force (182/55) — none where the artefact cannot be read, which marks every figure low-confidence. */
export interface MetricThresholdsReader {
  thresholds(): MetricThresholds;
}

export const METRIC_THRESHOLDS = Symbol('METRIC_THRESHOLDS');
