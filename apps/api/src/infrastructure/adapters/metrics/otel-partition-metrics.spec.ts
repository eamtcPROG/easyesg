import { PrometheusExporter, PrometheusSerializer } from '@opentelemetry/exporter-prometheus';
import { MeterProvider } from '@opentelemetry/sdk-metrics';
import { DEFAULT_PARTITION_ROWS } from './default-partition-rows';
import { OtelPartitionMetrics } from './otel-partition-metrics';

/**
 * The night's finding as Prometheus would scrape it (task 262) — the adapter over the SDK's real meter, read back through
 * the exporter's own serializer, as `otel-shared-copy-metrics.spec.ts` reads task 249's gauge.
 */
describe('OtelPartitionMetrics (task 262)', () => {
  const build = () => {
    const exporter = new PrometheusExporter({ preventServerStart: true });
    const provider = new MeterProvider({ readers: [exporter] });
    const metrics = new OtelPartitionMetrics(provider.getMeter('spec'));
    const scrape = async (): Promise<string> => {
      const { resourceMetrics } = await exporter.collect();
      return new PrometheusSerializer('', false, undefined, true, true).serialize(resourceMetrics);
    };
    return { metrics, scrape, close: () => provider.shutdown() };
  };

  it('holds each store’s last count apart, by its store label, as a gauge rather than a running total', async () => {
    const { metrics, scrape, close } = build();
    metrics.counted({ store: 'audit.metering_event', defaultRows: 4 });
    metrics.counted({ store: 'audit.system_audit_log', defaultRows: 0 });
    metrics.counted({ store: 'audit.metering_event', defaultRows: 1 });

    const text = await scrape();
    const series = DEFAULT_PARTITION_ROWS.name;
    expect(text).toContain(`# TYPE ${series} gauge`);
    expect(text).toMatch(new RegExp(`^${series}\\{store="audit\\.metering_event"\\} 1$`, 'mu'));
    expect(text).toMatch(new RegExp(`^${series}\\{store="audit\\.system_audit_log"\\} 0$`, 'mu'));
    expect(text.match(new RegExp(`^${series}\\{`, 'gmu'))).toHaveLength(2);
    await close();
  });
});
