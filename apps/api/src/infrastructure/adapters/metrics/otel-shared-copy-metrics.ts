import { Inject, Injectable } from '@nestjs/common';
import type { Gauge, Histogram, Meter } from '@opentelemetry/api';
import { CLOCK, type Clock } from '@api/contracts/clock.port';
import type { EpochMicros } from '@api/contracts/types/time';
import { METER } from '@api/infrastructure/observability/prometheus-metrics';
import type { SharedCopyMetrics } from '@api/modules/core/monitor/interfaces/shared-copy-metrics.interface';
import { secondsSinceRaise } from './raise-to-dispatch';
import { COPY_DISAGREEMENTS, SAVE_TO_COPY } from './save-to-copy';

/**
 * `SHARED_COPY_METRICS` as OpenTelemetry instruments (task 249; NFR-111, FR-229 behaviour 5) — `OtelDispatchLatency`'s
 * shape: the one place the copy's reports become metrics, so no vendor type reaches a use case (P-7).
 *
 * **The clock is read here, at the call**, which the use case makes once the monitor's unit has committed: that moment
 * is the copy in step. The change's moment is the database's (the outbox row's transaction), so the interval is
 * `secondsSinceRaise`'s, a skew read as zero. **No attribute on either series**: no organization, relationship or
 * client, so neither holds anything a monitor or a client could be told apart by.
 */
@Injectable()
export class OtelSharedCopyMetrics implements SharedCopyMetrics {
  private readonly latency: Histogram;
  private readonly disagreements: Gauge;

  constructor(
    @Inject(METER) meter: Meter,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {
    this.latency = meter.createHistogram(SAVE_TO_COPY.name, {
      unit: SAVE_TO_COPY.unit,
      description: SAVE_TO_COPY.description,
      advice: { explicitBucketBoundaries: [...SAVE_TO_COPY.buckets] },
    });
    this.disagreements = meter.createGauge(COPY_DISAGREEMENTS.name, { description: COPY_DISAGREEMENTS.description });
  }

  copied(input: { readonly staleSinceMicros: EpochMicros }): void {
    this.latency.record(secondsSinceRaise({ raisedAtMicros: input.staleSinceMicros, now: this.clock() }));
  }

  checked(input: { readonly disagreeing: number }): void {
    this.disagreements.record(input.disagreeing);
  }
}
