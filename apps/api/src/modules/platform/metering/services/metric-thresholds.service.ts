import { Injectable, Logger } from '@nestjs/common';
import { ConfigurationStore } from '@api/infrastructure/configuration/configuration-store.service';
import {
  ADOPTION_METRIC_THRESHOLDS_KIND,
  ADOPTION_METRIC_THRESHOLDS_SCOPE,
} from '../constants/adoption-metrics.constants';
import { readMetricThresholds, type MetricThresholds } from '../domain/metric-thresholds';
import type { MetricThresholdsReader } from '../interfaces/metric-thresholds-reader.interface';

/**
 * Each metric's threshold in force (task 69; 182/55; AD-4) — the `adoption_metric_thresholds` artefact, changed by
 * publication with no release. **Unreadable reads as none set**, logged, so every figure is marked low-confidence rather
 * than the dashboard failing: a figure nobody has said is reliable is not presented as reliable. Parsed once per revision.
 */
@Injectable()
export class MetricThresholdsService implements MetricThresholdsReader {
  private readonly logger = new Logger(MetricThresholdsService.name);
  private held: { readonly revision: number; readonly thresholds: MetricThresholds } | null = null;

  constructor(private readonly configurationStore: ConfigurationStore) {}

  thresholds(): MetricThresholds {
    const entry = this.configurationStore.get({ kind: ADOPTION_METRIC_THRESHOLDS_KIND, scope: ADOPTION_METRIC_THRESHOLDS_SCOPE });
    const artefact = `${ADOPTION_METRIC_THRESHOLDS_KIND}/${ADOPTION_METRIC_THRESHOLDS_SCOPE}`;
    if (!entry) {
      this.logger.error(`No ${artefact} is in force; every adoption figure is marked low-confidence until one is published`);
      return new Map();
    }
    if (this.held !== null && this.held.revision === entry.revision) return this.held.thresholds;
    const thresholds = readMetricThresholds(entry.payload);
    if (thresholds === null) {
      this.logger.error(`Configuration entry ${artefact} (revision ${entry.revision}) is malformed; every figure is marked low-confidence`);
      return new Map();
    }
    this.held = { revision: entry.revision, thresholds };
    return thresholds;
  }
}
