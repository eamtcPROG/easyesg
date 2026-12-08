import { PrometheusExporter, PrometheusSerializer } from '@opentelemetry/exporter-prometheus';
import { MeterProvider } from '@opentelemetry/sdk-metrics';
import { OtelSharedCopyMetrics } from './otel-shared-copy-metrics';
import { COPY_DISAGREEMENTS, SAVE_TO_COPY } from './save-to-copy';

/**
 * The copy's two instruments as Prometheus would scrape them (task 249; NFR-111, FR-229 behaviour 5) — the adapter over
 * the SDK's real meter, read back through the exporter's own serializer, as `otel-dispatch-latency.spec.ts` reads
 * NFR-106's. No port is opened here; the worker's is `entrypoint-boot.e2e-spec.ts`'s.
 */
describe('OtelSharedCopyMetrics (task 249)', () => {
  const STALE_SINCE_MICROS = 1_796_342_400_000_000;
  const staleAt = new Date(STALE_SINCE_MICROS / 1000);

  const build = () => {
    const exporter = new PrometheusExporter({ preventServerStart: true });
    const provider = new MeterProvider({ readers: [exporter] });
    let now = staleAt;
    const metrics = new OtelSharedCopyMetrics(provider.getMeter('spec'), () => now);
    const scrape = async (): Promise<string> => {
      const { resourceMetrics } = await exporter.collect();
      return new PrometheusSerializer('', false, undefined, true, true).serialize(resourceMetrics);
    };
    return { metrics, scrape, at: (seconds: number) => (now = new Date(staleAt.getTime() + seconds * 1000)), close: () => provider.shutdown() };
  };

  it('records one observation per copy, timed from the change to the clock, with no label', async () => {
    const { metrics, scrape, at, close } = build();
    at(1.5);
    metrics.copied({ staleSinceMicros: STALE_SINCE_MICROS });
    at(12);
    metrics.copied({ staleSinceMicros: STALE_SINCE_MICROS });

    const text = await scrape();
    const series = SAVE_TO_COPY.name;
    expect(text).toContain(`# TYPE ${series} histogram`);
    expect(text).toContain(`${series}_count 2`);
    expect(text).toContain(`${series}_sum 13.5`);
    expect(text).toContain(`${series}_bucket{le="10"} 1`);
    expect(text).toContain(`${series}_bucket{le="15"} 2`);
    await close();
  });

  it('carries every declared bucket, so the 10 s boundary is one Prometheus reads', async () => {
    const { metrics, scrape, at, close } = build();
    at(1);
    metrics.copied({ staleSinceMicros: STALE_SINCE_MICROS });
    const bounds = [...(await scrape()).matchAll(/_bucket\{le="([^"]+)"\}/g)].map((match) => match[1]);
    expect(bounds).toEqual([...SAVE_TO_COPY.buckets.map(String), '+Inf']);
    await close();
  });

  it('reports the night’s disagreements as a gauge holding the last night’s count, not a running total', async () => {
    const { metrics, scrape, close } = build();
    metrics.checked({ disagreeing: 3 });
    metrics.checked({ disagreeing: 1 });
    const text = await scrape();
    expect(text).toContain(`# TYPE ${COPY_DISAGREEMENTS.name} gauge`);
    expect(text).toMatch(new RegExp(`^${COPY_DISAGREEMENTS.name} 1$`, 'mu'));
    await close();
  });
});
