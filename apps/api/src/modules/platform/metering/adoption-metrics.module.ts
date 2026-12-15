import { Module } from '@nestjs/common';
import { ORGANIZATION_PLANS, type OrganizationPlans } from '@api/contracts/organization-plans.port';
import { TAXONOMY_REGISTRY, type TaxonomyRegistry } from '@api/contracts/taxonomy-registry.port';
import { calendarDateIn } from '@api/contracts/types/time';
import { AdminReadOnly } from '@api/infrastructure/persistence/admin-readonly';
import { AdoptionMetricsStoreRepository } from '@api/infrastructure/persistence/platform/adoption-metrics-store.repository';
import { ValidationModule } from '@api/modules/core/validation/validation.module';
import { AuditModule } from '../audit/audit.module';
import { LocalizationModule } from '../localization/localization.module';
import { TaxonomyModule } from '../taxonomy/taxonomy.module';
import { METRICS_TIMEZONE } from './constants/adoption-metrics.constants';
import { ADOPTION_METRICS_STORE, type AdoptionMetricsStore } from './interfaces/adoption-metrics-store.interface';
import { METRIC_THRESHOLDS, type MetricThresholdsReader } from './interfaces/metric-thresholds-reader.interface';
import { AdoptionMetricsService } from './services/adoption-metrics.service';
import { MetricThresholdsService } from './services/metric-thresholds.service';
import { ReadAdoptionMetrics } from './use-cases/read-adoption-metrics.use-case';

/**
 * `platform/metering`'s reader — A-06's adoption metrics (task 69; UC-83, UC-84; FR-83; `architecture.md` §12.5.6's
 * task-69 row). **The HTTP tier's alone**, imported by `AdminModule`, whose controller serves it under the console's
 * guard — `TaxonomyConsoleModule`'s shape, so this module imports nothing of the admin realm and no cycle can close.
 * The stream's writer stays `MeteringModule`'s, in both modes.
 *
 * `ValidationModule` for what a rule checks (`RULE_DESCRIPTIONS`), `LocalizationModule` for the labels that name its
 * field, `AuditModule` for the export's row; `ORGANIZATION_PLANS` is the billing context's, reached by its token
 * through `EntitlementModule`, which is global.
 */
@Module({
  imports: [TaxonomyModule, LocalizationModule, ValidationModule, AuditModule],
  providers: [
    AdminReadOnly,
    { provide: ADOPTION_METRICS_STORE, useClass: AdoptionMetricsStoreRepository },
    { provide: METRIC_THRESHOLDS, useClass: MetricThresholdsService },
    {
      provide: ReadAdoptionMetrics,
      inject: [ADOPTION_METRICS_STORE, ORGANIZATION_PLANS, TAXONOMY_REGISTRY, METRIC_THRESHOLDS],
      useFactory: (
        store: AdoptionMetricsStore,
        plans: OrganizationPlans,
        taxonomy: TaxonomyRegistry,
        thresholds: MetricThresholdsReader,
      ) =>
        new ReadAdoptionMetrics(store, plans, taxonomy, thresholds, () =>
          calendarDateIn({ instant: new Date(), timezone: METRICS_TIMEZONE }),
        ),
    },
    AdoptionMetricsService,
  ],
  exports: [AdoptionMetricsService],
})
export class AdoptionMetricsModule {}
