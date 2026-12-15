import { Module, type Provider } from '@nestjs/common';
import configuration, { APP_MODE } from '@api/config/configuration';
import { CLOCK, type Clock } from '@api/contracts/clock.port';
import { NOTIFICATION_CADENCES, type NotificationCadences } from '@api/contracts/notification-cadence.port';
import { NOTIFICATION_PORT, type NotificationPort } from '@api/contracts/notification.port';
import { TAXONOMY_REGISTRY, type TaxonomyRegistry } from '@api/contracts/taxonomy-registry.port';
import { ReportingEntityStoreRepository } from '@api/infrastructure/persistence/core/reporting-entity-store.repository';
import { ReportingPeriodStoreRepository } from '@api/infrastructure/persistence/core/reporting-period-store.repository';
import {
  REPORTING_ENTITY_STORE,
  type ReportingEntityStore,
} from '@api/modules/core/entity/interfaces/reporting-entity-store.interface';
import { OrganizationStoreRepository } from '@api/infrastructure/persistence/core/organization-store.repository';
import {
  ORGANIZATION_STORE,
  type OrganizationStore,
} from '@api/modules/core/organization/interfaces/organization-store.interface';
import { DisclosureModule } from '@api/modules/core/disclosure/disclosure.module';
import { NotificationModule } from '@api/modules/platform/notification/notification.module';
import { TaxonomyModule } from '@api/modules/platform/taxonomy/taxonomy.module';
import {
  VALIDATION_RULE_SETS,
  type ValidationRuleSets,
} from '@api/modules/core/validation/interfaces/validation-rule-sets.interface';
import { ValidationModule } from '@api/modules/core/validation/validation.module';
import { PeriodsController } from './controllers/periods.controller';
import {
  REPORTING_PERIOD_STORE,
  type ReportingPeriodStore,
} from './interfaces/reporting-period-store.interface';
import { PeriodService } from './services/period.service';
import { LockReportingPeriod } from './use-cases/lock-reporting-period.use-case';
import { OpenReportingPeriod } from './use-cases/open-reporting-period.use-case';

/**
 * `core/period` — FR-21, FR-22, FR-45
 *
 * Reporting periods, their lock and reopen, prior-period linkage, and the template and taxonomy
 * version pinned at period open.
 *
 * Boundary: `modules/core/**` and `modules/billing/**` may not import each other.
 * Both may import `contracts/**`. Enforced by dependency-cruiser, not by review.
 *
 * **It imports `TaxonomyModule` rather than re-providing the registry**, which is the opposite of
 * what `EntityModule` does with the organization's store — and the difference is deliberate. That
 * module re-registers two *stateless adapters over the request transaction*, so a second
 * registration is a second reference to the same behaviour. The taxonomy registry holds a cache
 * keyed on the configuration revision, so a second instance would be a second cache warming
 * separately over 143 elements and 973 waste members.
 *
 * **It provides `REPORTING_ENTITY_STORE` itself**, following `EntityModule`'s pattern for the same
 * stated reason: opening a period reads the entity to refuse an archived one (FR-20), and importing
 * `EntityModule` would pull in its controllers and give this module a dependency on routes it never
 * calls.
 *
 * **It imports `ValidationModule` for the rule set a lock pins** (task 41.1; FR-73 item 9) rather than re-providing the
 * catalogue, the registry's reason above: the catalogue caches each revision's reading, and a second one would be a
 * second cache.
 *
 * **Nothing here is registered on the worker.** No outbox job routes to this module; opening and
 * editing a period are synchronous and emit no notification of their own. UC-170's deadline notice
 * counts down to `due_date` and is task 50's, on its own schedule.
 */
const { mode } = configuration();

const httpProviders: Provider[] = [
  PeriodService,
  { provide: REPORTING_PERIOD_STORE, useClass: ReportingPeriodStoreRepository },
  { provide: REPORTING_ENTITY_STORE, useClass: ReportingEntityStoreRepository },
  // The bound organization's type, which refuses a period to an advisor (task 116.1) — re-provided, as `EntityModule`
  // re-provides it, rather than importing the organization module for one read.
  { provide: ORGANIZATION_STORE, useClass: OrganizationStoreRepository },
  { provide: CLOCK, useValue: () => new Date() },
  {
    provide: LockReportingPeriod,
    inject: [REPORTING_PERIOD_STORE, CLOCK, VALIDATION_RULE_SETS, NOTIFICATION_PORT, NOTIFICATION_CADENCES],
    useFactory: (
      store: ReportingPeriodStore,
      now: Clock,
      ruleSets: ValidationRuleSets,
      notifications: NotificationPort,
      cadences: NotificationCadences,
    ) => new LockReportingPeriod(store, now, ruleSets, notifications, cadences),
  },
  {
    provide: OpenReportingPeriod,
    inject: [REPORTING_PERIOD_STORE, REPORTING_ENTITY_STORE, TAXONOMY_REGISTRY, CLOCK, ORGANIZATION_STORE],
    useFactory: (
      store: ReportingPeriodStore,
      entities: ReportingEntityStore,
      taxonomy: TaxonomyRegistry,
      now: Clock,
      organizations: OrganizationStore,
    ) => new OpenReportingPeriod(store, entities, taxonomy, now, organizations),
  },
];

@Module({
  // `NotificationModule` for the notices a lock withdraws (task 51.2); `DisclosureModule` for `ReadWizardStep`, which
  // says where each listed report opens (task 275.4) — last, since the modules are scanned in this order and the contract
  // lists its routes in the scan's.
  imports: [TaxonomyModule, ValidationModule, NotificationModule, DisclosureModule],
  controllers: mode === APP_MODE.WORKER ? [] : [PeriodsController],
  providers: mode === APP_MODE.WORKER ? [] : httpProviders,
})
export class PeriodModule {}
