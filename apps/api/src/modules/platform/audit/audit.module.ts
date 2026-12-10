import { Module, type Provider } from '@nestjs/common';
import configuration, { APP_MODE } from '@api/config/configuration';
import { SYSTEM_AUDIT_LOG } from '@api/contracts/system-audit-log.port';
import { OtelPartitionMetrics } from '@api/infrastructure/adapters/metrics/otel-partition-metrics';
import { MetricsModule } from '@api/infrastructure/observability/metrics.module';
import { PartitionUpkeepStoreRepository } from '@api/infrastructure/persistence/platform/partition-upkeep-store.repository';
import { SystemAuditLogRepository } from '@api/infrastructure/persistence/platform/system-audit-log.repository';
import { PartitionUpkeepHandler } from './consumers/partition-upkeep.handler';
import { PARTITION_METRICS, type PartitionMetrics } from './interfaces/partition-metrics.interface';
import { PARTITION_UPKEEP_STORE, type PartitionUpkeepStore } from './interfaces/partition-upkeep-store.interface';
import { KeepPartitions } from './use-cases/keep-partitions.use-case';

/**
 * `platform/audit` — FR-79, FR-81, FR-151, FR-159
 *
 * System audit log and billing ledger. Append-only at database privilege level (DR-6).
 *
 * Boundary: `modules/core/**` and `modules/billing/**` may not import each other.
 * Both may import `contracts/**`. Enforced by dependency-cruiser, not by review.
 *
 * **The system audit log's writer is provided here since task 67.4**, and exported: `AdminModule`
 * writes sign-in events through it and `AuditInterceptor` — registered in `AppModule`'s pipeline —
 * writes every admin-realm change. Until then `AdminModule` provided its own copy, which this file
 * said would move when the interceptor arrived.
 *
 * **Its worker half since task 262**: the night's upkeep of every partitioned append-only store — partitions made a
 * quarter ahead, expired ones cut, the default partitions counted onto a gauge (§12.5.6's task-262 row). The stores are
 * the audit schema's and `core.field_change`, which is why the job is this module's and not each store's owner's: one
 * plan, read by one pair of database functions. `MetricsModule` for the gauge, on the worker alone, as the notification
 * and monitor modules import it.
 */
const { mode } = configuration();

const upkeepProviders: Provider[] = [
  { provide: PARTITION_UPKEEP_STORE, useClass: PartitionUpkeepStoreRepository },
  { provide: PARTITION_METRICS, useClass: OtelPartitionMetrics },
  {
    provide: KeepPartitions,
    inject: [PARTITION_UPKEEP_STORE, PARTITION_METRICS],
    useFactory: (store: PartitionUpkeepStore, metrics: PartitionMetrics) => new KeepPartitions(store, metrics),
  },
  PartitionUpkeepHandler,
];

@Module({
  imports: mode === APP_MODE.WORKER ? [MetricsModule] : [],
  providers: [
    { provide: SYSTEM_AUDIT_LOG, useClass: SystemAuditLogRepository },
    ...(mode === APP_MODE.WORKER ? upkeepProviders : []),
  ],
  exports: [SYSTEM_AUDIT_LOG],
})
export class AuditModule {}
