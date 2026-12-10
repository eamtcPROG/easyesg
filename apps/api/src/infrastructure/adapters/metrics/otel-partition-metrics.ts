import { Inject, Injectable } from '@nestjs/common';
import type { Gauge, Meter } from '@opentelemetry/api';
import { METER } from '@api/infrastructure/observability/prometheus-metrics';
import type { PartitionMetrics } from '@api/modules/platform/audit/interfaces/partition-metrics.interface';
import { DEFAULT_PARTITION_ROWS } from './default-partition-rows';

/**
 * `PARTITION_METRICS` as an OpenTelemetry gauge (task 262; §12.5.6's task-262 row) — `OtelSharedCopyMetrics`' shape: the
 * one place the night's finding becomes a metric, so no vendor type reaches a use case (P-7).
 */
@Injectable()
export class OtelPartitionMetrics implements PartitionMetrics {
  private readonly defaultRows: Gauge;

  constructor(@Inject(METER) meter: Meter) {
    this.defaultRows = meter.createGauge(DEFAULT_PARTITION_ROWS.name, { description: DEFAULT_PARTITION_ROWS.description });
  }

  counted(input: { readonly store: string; readonly defaultRows: number }): void {
    this.defaultRows.record(input.defaultRows, { [DEFAULT_PARTITION_ROWS.storeLabel]: input.store });
  }
}
