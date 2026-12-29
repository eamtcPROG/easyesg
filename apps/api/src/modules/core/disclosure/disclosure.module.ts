import { Logger, Module, type Provider } from '@nestjs/common';
import configuration, { APP_MODE } from '@api/config/configuration';
import { CLOCK, type Clock } from '@api/contracts/clock.port';
import { DerivationInputStoreRepository } from '@api/infrastructure/persistence/core/derivation-input-store.repository';
import { DisclosureValueStoreRepository } from '@api/infrastructure/persistence/core/disclosure-value-store.repository';
import { SiteLinesRepository } from '@api/infrastructure/persistence/core/site-lines.repository';
import { randomUUID } from 'node:crypto';
import { NOTIFICATION_PORT, type NotificationPort } from '@api/contracts/notification.port';
import { SITE_LINES, type SiteLines } from '@api/contracts/site-lines.port';
import { METERING_STREAM, type MeteringStream } from '@api/contracts/metering.port';
import { ReminderPartiesRepository } from '@api/infrastructure/persistence/core/reminder-parties.repository';
import { ReportStoreRepository } from '@api/infrastructure/persistence/core/report-store.repository';
import { OrganizationStoreRepository } from '@api/infrastructure/persistence/core/organization-store.repository';
import { ReportingEntityStoreRepository } from '@api/infrastructure/persistence/core/reporting-entity-store.repository';
import { ReportingPeriodStoreRepository } from '@api/infrastructure/persistence/core/reporting-period-store.repository';
import {
  REPORTING_PERIOD_STORE,
  type ReportingPeriodStore,
} from '@api/modules/core/period/interfaces/reporting-period-store.interface';
import { COUNTRY_NAMES, type CountryNames } from '@api/contracts/country-names.port';
import { DERIVATION_INPUT_OWNERS } from '@api/contracts/derivation-input-owners.port';
import { DISCLOSURE_LABELS, type DisclosureLabelResolver } from '@api/contracts/disclosure-label.port';
import { TAXONOMY_REGISTRY, type TaxonomyRegistry } from '@api/contracts/taxonomy-registry.port';
import {
  REPORTING_ENTITY_STORE,
  type ReportingEntityStore,
} from '@api/modules/core/entity/interfaces/reporting-entity-store.interface';
import { ORGANIZATION_STORE, type OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { ManageReportingEntity } from '@api/modules/core/entity/use-cases/manage-reporting-entity.use-case';
import {
  ORGANIZATION_VOCABULARY,
  type OrganizationVocabulary,
} from '@api/modules/core/organization/interfaces/organization-vocabulary.interface';
import {
  ENTITY_SNAPSHOT_REFRESH,
  type EntitySnapshotRefresh,
} from '@api/modules/core/period/interfaces/entity-snapshot-refresh.interface';
import { OrganizationModule } from '@api/modules/core/organization/organization.module';
import { OpenReportingPeriod } from '@api/modules/core/period/use-cases/open-reporting-period.use-case';
import { LocalizationModule } from '@api/modules/platform/localization/localization.module';
import { NotificationModule } from '@api/modules/platform/notification/notification.module';
import { MeteringModule } from '@api/modules/platform/metering/metering.module';
import { TaxonomyModule } from '@api/modules/platform/taxonomy/taxonomy.module';
import { TraceModule } from '../trace/trace.module';
import { ReportsController } from './controllers/reports.controller';
import { WizardController } from './controllers/wizard.controller';
import { AXIS_SHAPES, type AxisShapes } from './interfaces/axis-shape.interface';
import { AxisShapeService } from './services/axis-shape.service';
import { OFFERED_MEMBERS, type OfferedMembers } from './interfaces/offered-members.interface';
import { OfferedMembersService } from './services/offered-members.service';
import { DerivationCalculator } from './services/derivation-calculator.service';
import { DerivationInputOwnersService } from './services/derivation-input-owners.service';
import { DerivationService } from './services/derivation.service';
import { TemplateDefaultService } from './services/template-default.service';
import {
  APPLICABILITY_RULES,
  type ApplicabilityRules,
} from './interfaces/applicability-rules.interface';
import {
  DISCLOSURE_VALUE_STORE,
  type DisclosureValueStore,
} from './interfaces/disclosure-value-store.interface';
import {
  DERIVATION_INPUT_STORE,
  type DerivationInputStore,
} from './interfaces/derivation-input-store.interface';
import {
  DERIVATIONS,
  DERIVATION_RECALCULATOR,
  type DerivationRecalculator,
  type Derivations,
} from './interfaces/derivation.interface';
import {
  TEMPLATE_DEFAULTS,
  type TemplateDefaults,
} from './interfaces/template-default.interface';
import { CALCULATED_FIGURES } from './interfaces/calculated-figures.interface';
import { REMINDER_PARTIES, type ReminderParties } from './interfaces/reminder-parties.interface';
import { REPORT_STORE, type ReportStore } from './interfaces/report-store.interface';
import { ApplicabilityRulesService } from './services/applicability-rules.service';
import { DisclosureFacade } from './services/disclosure-facade.service';
import { ReportService } from './services/report.service';
import { MarkReportFiled } from './use-cases/mark-report-filed.use-case';
import { WithdrawReportFiling } from './use-cases/withdraw-report-filing.use-case';
import { DeleteReport } from './use-cases/delete-report.use-case';
import { REPORT_DELETION_STORE, type ReportDeletionStore } from './interfaces/report-deletion.interface';
import { ReportFilingController } from './controllers/report-filing.controller';
import { REPORT_FILING_STORE, type ReportFilingStore } from './interfaces/report-filing-store.interface';
import { ReportFilingStoreRepository } from '@api/infrastructure/persistence/core/report-filing-store.repository';
import { FilingAnnouncementsRepository } from '@api/infrastructure/persistence/core/filing-announcements.repository';
import { FILING_ANNOUNCEMENTS, type FilingAnnouncements } from './interfaces/filing-announcements.interface';
import { ReportDeletionStoreRepository } from '@api/infrastructure/persistence/core/report-deletion-store.repository';
import { WizardService } from './services/wizard.service';
import { CreateReport } from './use-cases/create-report.use-case';
import { ChangeReportScope } from './use-cases/change-report-scope.use-case';
import { SendReportReminder } from './use-cases/send-report-reminder.use-case';
import { MeterSavedAnswers } from './use-cases/meter-saved-answers.use-case';
import { TENANT_WORK, type TenantWork } from '@api/contracts/tenant-work.port';
import { ApplicabilityReachQuestionRepository } from '@api/infrastructure/persistence/core/applicability-reach-question.repository';
import { OpenReportDirectoryRepository } from '@api/infrastructure/persistence/core/open-report-directory.repository';
import { ReportUpdateSubjectsRepository } from '@api/infrastructure/persistence/core/report-update-subjects.repository';
import { WorkerTenantWork } from '@api/infrastructure/persistence/worker-tenant-work';
import { ApplicabilityReachRequestedHandler } from './consumers/applicability-reach-requested.handler';
import { ApplicabilityReplacedHandler } from './consumers/applicability-replaced.handler';
import {
  APPLICABILITY_REACH_QUESTIONS,
  type ApplicabilityReachQuestions,
} from './interfaces/applicability-reach.interface';
import {
  APPLICABILITY_HISTORY,
  OPEN_REPORT_DIRECTORY,
  REPORT_UPDATE_SUBJECTS,
  type ApplicabilityHistory,
  type OpenReportDirectory,
  type ReportUpdateSubjects,
} from './interfaces/applicability-notice.interface';
import { ApplicabilityHistoryService } from './services/applicability-history.service';
import { CountApplicabilityReach } from './use-cases/count-applicability-reach.use-case';
import { FindObligedReports } from './use-cases/find-obliged-reports';
import { NotifyApplicabilityReplaced } from './use-cases/notify-applicability-replaced.use-case';
import { TAXONOMY_MAPPINGS, type TaxonomyMappings } from '@api/contracts/taxonomy-mapping.port';
import { ReportMigrationDecisionStoreRepository } from '@api/infrastructure/persistence/core/report-migration-decision-store.repository';
import { ReportMigrationController } from './controllers/report-migration.controller';
import {
  REPORT_MIGRATION_DECISION_STORE,
  type ReportMigrationDecisionStore,
} from './interfaces/report-migration-decision-store.interface';
import { ReportMigrationService } from './services/report-migration.service';
import { AcceptReportMigration } from './use-cases/accept-report-migration.use-case';
import { DeclineReportMigration } from './use-cases/decline-report-migration.use-case';
import { ReadMigrationReview } from './use-cases/read-migration-review.use-case';
import { ReadFieldStandings } from './use-cases/read-field-standings.use-case';
import { RemoveDisclosureRow } from './use-cases/remove-disclosure-row.use-case';
import { ReadWizardStep, type WizardVocabulary } from './use-cases/read-wizard-step.use-case';
import { OMISSION_SECTIONS, type OmissionSections } from './interfaces/omission-sections.interface';
import { OmissionSectionsService } from './services/omission-sections.service';
import { CalculatedFiguresService } from './services/calculated-figures.service';
import { ExplainCalculatedFigure } from './use-cases/explain-calculated-figure.use-case';
import { OverrideCalculatedFigure } from './use-cases/override-calculated-figure.use-case';
import { RestoreCalculatedFigure } from './use-cases/restore-calculated-figure.use-case';
import { WriteCalculatedFigures } from './use-cases/write-calculated-figures.use-case';
import { WriteDerivationInputs } from './use-cases/write-derivation-inputs.use-case';
import { WriteDisclosureValues } from './use-cases/write-disclosure-values.use-case';
import { LastRunOutstandingRepository } from '@api/infrastructure/persistence/core/last-run-outstanding.repository';
import { LAST_RUN_OUTSTANDING, type LastRunOutstanding } from './interfaces/last-run-outstanding.interface';
import { ClearOutstandingNotice } from './use-cases/clear-outstanding-notice.use-case';

/**
 * `core/disclosure` — FR-24 … FR-32, FR-177
 *
 * Taxonomy-keyed disclosure store (AD-3). The element key IS the VSME XBRL element local name.
 *
 * Since task 31.3 it also owns **the report itself** — `core.report`, its lifecycle and DR-4's
 * version pin. That is §17.5's allocation rather than a choice made here: this module holds
 * FR-24 … FR-32, and §7's own component table lists `core.report` beside
 * `core.report_disclosure_value` under the Disclosure Store.
 *
 * Boundary: `modules/core/**` and `modules/billing/**` may not import each other.
 * Both may import `contracts/**`. Enforced by dependency-cruiser, not by review.
 *
 * **It provides `REPORTING_PERIOD_STORE` itself**, following `EntityModule` and `PeriodModule`'s
 * pattern for their stated reason: creating a report reads the period to copy its pin and to refuse
 * a locked one, and importing `PeriodModule` would pull in its controllers and give this module a
 * dependency on routes it never calls. The repository is a stateless adapter over the request
 * transaction, so a second registration is a second reference to the same behaviour — which is the
 * distinction `PeriodModule` draws against the taxonomy registry, whose cache must not be doubled.
 *
 * **On the worker, the wizard's read alone** (task 51.2): a scheduled check evaluates a report's scope through
 * `ReadWizardStep`, which `evaluationProviders` registers in both modes. No outbox job routes to this module; creating
 * a report is synchronous and emits no notification of its own. **A reminder raises one** (task 50.3), on the
 * request's transaction through `NotificationModule`'s port, and the worker's notification consumer delivers it.
 */
const { mode } = configuration();

/**
 * The wizard's read and everything under it — what a report's evaluation scope is computed from (task 51.2). **Both
 * modes**: the request tier reads steps through it, and since task 51.2 a scheduled check on the worker evaluates a
 * report through `ReadWizardStep.evaluationScope`, as a validation run on the request tier does through `WizardService`.
 * Every member is a stateless adapter over the request's transaction or a reader over the configuration store, so a
 * worker job bound by `TENANT_WORK` reads its tenant exactly as a request does.
 */
const evaluationProviders: Provider[] = [
  { provide: REPORT_STORE, useClass: ReportStoreRepository },
  // Task 34.1's store. Provided and exported with no use case above it yet: the wizard that writes
  // through it is task 36 and the typed facade is 34.2, so what exists here is the adapter and the
  // guarantees under it. Registering it now is what makes those guarantees testable against the real
  // schema rather than described — `disclosure-value.e2e-spec.ts` is the proof.
  { provide: DISCLOSURE_VALUE_STORE, useClass: DisclosureValueStoreRepository },
  // Task 91.3's rules. `useClass` rather than a factory, like the taxonomy registry it sits beside:
  // it is an adapter over the configuration store — reads, validates and caches per revision — and
  // no framework-free use case owns it. The port is not exported: FR-28 belongs to this module
  // (§17.5), and a consumer elsewhere would be evaluating a report's shape from outside the module
  // that holds its values.
  { provide: APPLICABILITY_RULES, useClass: ApplicabilityRulesService },
  { provide: AXIS_SHAPES, useClass: AxisShapeService },
  // Task 79.7: which members a choice element offers where that is narrower than its domain — C7's rights. Beside the
  // axis shapes, for their reason: an adapter over the store that validates and caches per revision.
  { provide: OFFERED_MEMBERS, useClass: OfferedMembersService },
  // Task 41.2's sections: which elements each section B1's omission list offers withholds (FR-31 AC-3). Beside the
  // applicability rules, for their reason — an adapter over the store that validates and caches per revision.
  { provide: OMISSION_SECTIONS, useClass: OmissionSectionsService },
  {
    provide: ReadWizardStep,
    inject: [
      REPORT_STORE,
      DISCLOSURE_VALUE_STORE,
      TAXONOMY_REGISTRY,
      DISCLOSURE_LABELS,
      ORGANIZATION_VOCABULARY,
      APPLICABILITY_RULES,
      AXIS_SHAPES,
      DERIVATIONS,
      DERIVATION_INPUT_STORE,
      TEMPLATE_DEFAULTS,
      OMISSION_SECTIONS,
      OFFERED_MEMBERS,
      COUNTRY_NAMES,
      SITE_LINES,
    ],
    useFactory: (
      reports: ReportStore,
      values: DisclosureValueStore,
      taxonomy: TaxonomyRegistry,
      labels: DisclosureLabelResolver,
      vocabulary: WizardVocabulary,
      applicability: ApplicabilityRules,
      axisShapes: AxisShapes,
      derivations: Derivations,
      derivationInputs: DerivationInputStore,
      templateDefaults: TemplateDefaults,
      omissionSections: OmissionSections,
      offeredMembers: OfferedMembers,
      countryNames: CountryNames,
      siteLines: SiteLines,
    ) =>
      new ReadWizardStep(
        reports,
        values,
        taxonomy,
        labels,
        vocabulary,
        applicability,
        axisShapes,
        derivations,
        derivationInputs,
        templateDefaults,
        new Logger(ReadWizardStep.name),
        omissionSections,
        offeredMembers,
        countryNames,
        siteLines,
      ),
  },
  // Task 313: the sites the report's invoice lines belong to, which the step read counts as rows and a removal refuses.
  { provide: SITE_LINES, useClass: SiteLinesRepository },
  { provide: DERIVATION_INPUT_STORE, useClass: DerivationInputStoreRepository },
  { provide: DERIVATIONS, useClass: DerivationService },
  { provide: TEMPLATE_DEFAULTS, useClass: TemplateDefaultService },
];

const httpProviders: Provider[] = [
  ...evaluationProviders,
  ReportService,
  // FR-41's filed mark (task 47.5): its own port beside the report store, and its two use cases.
  { provide: REPORT_FILING_STORE, useClass: ReportFilingStoreRepository },
  { provide: FILING_ANNOUNCEMENTS, useClass: FilingAnnouncementsRepository },
  {
    provide: MarkReportFiled,
    inject: [REPORT_STORE, REPORT_FILING_STORE, FILING_ANNOUNCEMENTS],
    useFactory: (reports: ReportStore, filing: ReportFilingStore, announcements: FilingAnnouncements) =>
      new MarkReportFiled(reports, filing, announcements),
  },
  {
    provide: WithdrawReportFiling,
    inject: [REPORT_STORE, REPORT_FILING_STORE],
    useFactory: (reports: ReportStore, filing: ReportFilingStore) => new WithdrawReportFiling(reports, filing),
  },
  // UC-213's deletion (task 192): the database judges and marks; the use case withdraws the report's notice.
  { provide: REPORT_DELETION_STORE, useClass: ReportDeletionStoreRepository },
  {
    provide: DeleteReport,
    inject: [REPORT_DELETION_STORE, NOTIFICATION_PORT],
    useFactory: (deletion: ReportDeletionStore, notifications: NotificationPort) => new DeleteReport(deletion, notifications),
  },
  // Task 34.2's facade. Takes the store, and takes the *descriptor* from its caller rather than
  // importing one version's — DR-4 makes two coexist, and which applies is a property of the report
  // the caller holds.
  DisclosureFacade,
  { provide: REPORTING_PERIOD_STORE, useClass: ReportingPeriodStoreRepository },
  { provide: CLOCK, useValue: () => new Date() },
  // Task 89's wizard surface. Both use cases are framework-free, so each is a `useFactory` naming
  // its ports — the price of the constraint, and the shape `CreateReport` already sets here.
  WizardService,
  // Task 235: where S-33's *Apply this to your report* leads, read from the steps S-07 draws.
  {
    provide: ReadFieldStandings,
    inject: [REPORT_STORE, TAXONOMY_REGISTRY, ReadWizardStep],
    useFactory: (reports: ReportStore, taxonomy: TaxonomyRegistry, steps: ReadWizardStep) =>
      new ReadFieldStandings(reports, taxonomy, steps),
  },
  {
    provide: DERIVATION_RECALCULATOR,
    inject: [DERIVATIONS, DISCLOSURE_VALUE_STORE, DERIVATION_INPUT_STORE, AXIS_SHAPES],
    useFactory: (
      derivations: Derivations,
      values: DisclosureValueStore,
      inputs: DerivationInputStore,
      axisShapes: AxisShapes,
    ) => new DerivationCalculator(derivations, values, inputs, axisShapes),
  },
  {
    provide: WriteDisclosureValues,
    inject: [
      REPORT_STORE,
      DISCLOSURE_VALUE_STORE,
      TAXONOMY_REGISTRY,
      DERIVATIONS,
      DERIVATION_RECALCULATOR,
      AXIS_SHAPES,
      OFFERED_MEMBERS,
    ],
    useFactory: (
      reports: ReportStore,
      values: DisclosureValueStore,
      taxonomy: TaxonomyRegistry,
      derivations: Derivations,
      calculator: DerivationRecalculator,
      axisShapes: AxisShapes,
      offeredMembers: OfferedMembers,
    ) => new WriteDisclosureValues(reports, values, taxonomy, derivations, calculator, axisShapes, offeredMembers),
  },
  // Task 313: a row taken out of a list — its own act beside the ordinary write, since a row lies across several steps.
  {
    provide: RemoveDisclosureRow,
    inject: [
      REPORT_STORE,
      DISCLOSURE_VALUE_STORE,
      TAXONOMY_REGISTRY,
      DERIVATIONS,
      DERIVATION_RECALCULATOR,
      AXIS_SHAPES,
      ReadWizardStep,
      SITE_LINES,
    ],
    useFactory: (
      reports: ReportStore,
      values: DisclosureValueStore,
      taxonomy: TaxonomyRegistry,
      derivations: Derivations,
      calculator: DerivationRecalculator,
      axisShapes: AxisShapes,
      reads: ReadWizardStep,
      siteLines: SiteLines,
    ) => new RemoveDisclosureRow(reports, values, taxonomy, derivations, calculator, axisShapes, reads, siteLines),
  },
  // Task 38.4: the carbon calculator's figures arrive through this module's own rules, not through its store — a run's
  // write, and UC-34's override, its removal and an explanation, one use case each behind one service.
  {
    provide: WriteCalculatedFigures,
    inject: [DISCLOSURE_VALUE_STORE, DERIVATION_RECALCULATOR],
    useFactory: (values: DisclosureValueStore, recalculator: DerivationRecalculator) =>
      new WriteCalculatedFigures(values, recalculator),
  },
  {
    provide: OverrideCalculatedFigure,
    inject: [DISCLOSURE_VALUE_STORE, DERIVATION_RECALCULATOR],
    useFactory: (values: DisclosureValueStore, recalculator: DerivationRecalculator) =>
      new OverrideCalculatedFigure(values, recalculator),
  },
  {
    provide: RestoreCalculatedFigure,
    inject: [DISCLOSURE_VALUE_STORE, DERIVATION_RECALCULATOR],
    useFactory: (values: DisclosureValueStore, recalculator: DerivationRecalculator) =>
      new RestoreCalculatedFigure(values, recalculator),
  },
  {
    provide: ExplainCalculatedFigure,
    inject: [DISCLOSURE_VALUE_STORE],
    useFactory: (values: DisclosureValueStore) => new ExplainCalculatedFigure(values),
  },
  { provide: CALCULATED_FIGURES, useClass: CalculatedFiguresService },
  {
    provide: WriteDerivationInputs,
    inject: [REPORT_STORE, DERIVATION_INPUT_STORE, DERIVATIONS, DERIVATION_RECALCULATOR, TAXONOMY_REGISTRY],
    useFactory: (
      reports: ReportStore,
      inputs: DerivationInputStore,
      derivations: Derivations,
      calculator: DerivationRecalculator,
      taxonomy: TaxonomyRegistry,
    ) => new WriteDerivationInputs(reports, inputs, derivations, calculator, taxonomy),
  },
  // Task 312.1: a report may open its own year, by the use case `POST /periods` runs. Built here over the stores it reads,
  // as `PeriodModule` builds it, because that module imports this one for `ReadWizardStep` and an import back would close
  // a cycle.
  { provide: REPORTING_ENTITY_STORE, useClass: ReportingEntityStoreRepository },
  { provide: ORGANIZATION_STORE, useClass: OrganizationStoreRepository },
  {
    provide: OpenReportingPeriod,
    inject: [REPORTING_PERIOD_STORE, REPORTING_ENTITY_STORE, TAXONOMY_REGISTRY, CLOCK, ORGANIZATION_STORE],
    useFactory: (
      periods: ReportingPeriodStore,
      entities: ReportingEntityStore,
      taxonomy: TaxonomyRegistry,
      now: Clock,
      organizations: OrganizationStore,
    ) => new OpenReportingPeriod(periods, entities, taxonomy, now, organizations),
  },
  // Task 314: a report may bring what its entity's record lacks, saved by the use case `PATCH /entities/{id}` runs — built
  // here as `EntityModule` builds it, which exports nothing.
  { provide: ENTITY_SNAPSHOT_REFRESH, useClass: ReportingPeriodStoreRepository },
  {
    provide: ManageReportingEntity,
    inject: [REPORTING_ENTITY_STORE, ORGANIZATION_STORE, ORGANIZATION_VOCABULARY, ENTITY_SNAPSHOT_REFRESH, CLOCK],
    useFactory: (
      entities: ReportingEntityStore,
      organizations: OrganizationStore,
      vocabulary: OrganizationVocabulary,
      snapshots: EntitySnapshotRefresh,
      now: Clock,
    ) => new ManageReportingEntity(entities, organizations, vocabulary, snapshots, now),
  },
  {
    provide: CreateReport,
    inject: [REPORT_STORE, REPORTING_PERIOD_STORE, CLOCK, OpenReportingPeriod, ManageReportingEntity],
    useFactory: (
      reports: ReportStore,
      periods: ReportingPeriodStore,
      now: Clock,
      opening: OpenReportingPeriod,
      entities: ManageReportingEntity,
    ) => new CreateReport(reports, periods, now, opening, entities),
  },
  // UC-192's scope change (task 78.3), and B1's stored basis with it — on the request's transaction, as every store is.
  {
    provide: ChangeReportScope,
    inject: [REPORT_STORE, DISCLOSURE_VALUE_STORE, TAXONOMY_REGISTRY, CLOCK],
    useFactory: (reports: ReportStore, values: DisclosureValueStore, taxonomy: TaxonomyRegistry, now: Clock) =>
      new ChangeReportScope(reports, values, taxonomy, now),
  },
  // Task 51.2's withdrawal: the write that answers the last of what FR-164's notice listed cancels it on its own
  // transaction (182/134), judged against the last run's stored list.
  { provide: LAST_RUN_OUTSTANDING, useClass: LastRunOutstandingRepository },
  {
    provide: ClearOutstandingNotice,
    inject: [LAST_RUN_OUTSTANDING, ReadWizardStep, NOTIFICATION_PORT],
    useFactory: (lastRun: LastRunOutstanding, reads: ReadWizardStep, notifications: NotificationPort) =>
      new ClearOutstandingNotice(lastRun, reads, notifications),
  },
  // Tasks 62.4 and 62.5: the first value saved and each module reached, metered on the wizard write's own transaction.
  {
    provide: MeterSavedAnswers,
    inject: [METERING_STREAM],
    useFactory: (metering: MeteringStream) => new MeterSavedAnswers(metering),
  },
  // Task 50.3's reminder: the first producer to raise through `NOTIFICATION_PORT`, which `NotificationModule`
  // exports on the HTTP side. Its two people are read by this module's own narrow adapter, for the reason
  // `REPORTING_PERIOD_STORE` is registered here — neither identity module exports its store.
  { provide: REMINDER_PARTIES, useClass: ReminderPartiesRepository },
  {
    provide: SendReportReminder,
    inject: [REPORT_STORE, REMINDER_PARTIES, NOTIFICATION_PORT],
    useFactory: (reports: ReportStore, parties: ReminderParties, notifications: NotificationPort) =>
      new SendReportReminder(reports, parties, notifications, randomUUID),
  },
  // Task 295: where each derivation input is asked, for A-05 to list a rule on one under its module.
  { provide: DERIVATION_INPUT_OWNERS, useClass: DerivationInputOwnersService },
  // Task 67.20: the organization's decision on a migrated report — on the request's transaction, the decline through
  // `core.restore_report_migration`; the changed fields read from the pair's mapping and named by the pinned labels.
  { provide: REPORT_MIGRATION_DECISION_STORE, useClass: ReportMigrationDecisionStoreRepository },
  {
    provide: ReadMigrationReview,
    inject: [REPORT_MIGRATION_DECISION_STORE, TAXONOMY_MAPPINGS, DISCLOSURE_LABELS],
    useFactory: (store: ReportMigrationDecisionStore, mappings: TaxonomyMappings, labels: DisclosureLabelResolver) =>
      new ReadMigrationReview(store, mappings, labels),
  },
  {
    provide: AcceptReportMigration,
    inject: [REPORT_MIGRATION_DECISION_STORE, NOTIFICATION_PORT],
    useFactory: (store: ReportMigrationDecisionStore, notifications: NotificationPort) => new AcceptReportMigration(store, notifications),
  },
  {
    provide: DeclineReportMigration,
    inject: [REPORT_MIGRATION_DECISION_STORE, NOTIFICATION_PORT],
    useFactory: (store: ReportMigrationDecisionStore, notifications: NotificationPort) => new DeclineReportMigration(store, notifications),
  },
  ReportMigrationService,
];

/**
 * FR-166's threshold half on the worker (task 67.8; 182/135 … 182/137): an applicability rule set replaced in force is
 * compared, revision leaving against revision entering, over each open report's stored answers through the wizard's own
 * evaluation, and each organization whose report it obliges is told. **Worker only**: the publication writes the event,
 * and the comparison crosses every organization's open reports, which AD-10 keeps off the request tier. **Since task 296
 * the same comparison is counted before the publication**, for the operator about to confirm it.
 */
const thresholdChangeProviders: Provider[] = [
  { provide: APPLICABILITY_HISTORY, useClass: ApplicabilityHistoryService },
  { provide: OPEN_REPORT_DIRECTORY, useClass: OpenReportDirectoryRepository },
  { provide: REPORT_UPDATE_SUBJECTS, useClass: ReportUpdateSubjectsRepository },
  { provide: TENANT_WORK, useClass: WorkerTenantWork },
  {
    provide: FindObligedReports,
    inject: [OPEN_REPORT_DIRECTORY, ReadWizardStep, TENANT_WORK],
    useFactory: (directory: OpenReportDirectory, reports: ReadWizardStep, work: TenantWork) =>
      new FindObligedReports(directory, reports, work),
  },
  {
    provide: NotifyApplicabilityReplaced,
    inject: [APPLICABILITY_HISTORY, FindObligedReports, REPORT_UPDATE_SUBJECTS, NOTIFICATION_PORT],
    useFactory: (
      history: ApplicabilityHistory,
      obliged: FindObligedReports,
      subjects: ReportUpdateSubjects,
      notifications: NotificationPort,
    ) => new NotifyApplicabilityReplaced(history, obliged, subjects, notifications),
  },
  ApplicabilityReplacedHandler,
  { provide: APPLICABILITY_REACH_QUESTIONS, useClass: ApplicabilityReachQuestionRepository },
  {
    provide: CountApplicabilityReach,
    inject: [APPLICABILITY_REACH_QUESTIONS, APPLICABILITY_HISTORY, FindObligedReports],
    useFactory: (questions: ApplicabilityReachQuestions, history: ApplicabilityHistory, obliged: FindObligedReports) =>
      new CountApplicabilityReach(questions, history, obliged),
  },
  ApplicabilityReachRequestedHandler,
];

@Module({
  // `TaxonomyModule` and `LocalizationModule` imported rather than their providers re-registered:
  // both hold a parsed cache, and a second registration is a second cache (PeriodModule's rule).
  // `OrganizationModule` for its vocabulary port (task 91.1): the wizard names NACE members in the
  // platform's own Romanian and Russian and offers the countries the platform registers.
  // `NotificationModule` for `NOTIFICATION_PORT` (task 50.3), which the reminder raises through.
  // `TraceModule` for `FIELD_CHANGE_COUNTS` (task 84), which the step read's field footers state.
  imports: [TaxonomyModule, LocalizationModule, OrganizationModule, NotificationModule, MeteringModule, TraceModule],
  controllers: mode === APP_MODE.WORKER ? [] : [ReportsController, ReportFilingController, WizardController, ReportMigrationController],
  providers: mode === APP_MODE.WORKER ? [...evaluationProviders, ...thresholdChangeProviders] : httpProviders,
  // `ReportService` and `WizardService` since task 67.9: a read under a support-access grant runs exactly the
  // reads a member's S-06 and S-07 run, inside the grant's binding, so it borrows them rather than restating.
  // `CALCULATED_FIGURES` since task 38.4, for the carbon calculator's run.
  // `REPORT_STORE` in both since task 44.2: the report's document is composed from it, by the preview and by the
  // export's job on the worker alike.
  exports:
    mode === APP_MODE.WORKER
      ? [ReadWizardStep, REPORT_STORE]
      : [
          DISCLOSURE_VALUE_STORE,
          DisclosureFacade,
          ReportService,
          WizardService,
          CALCULATED_FIGURES,
          ReadWizardStep,
          REPORT_STORE,
          DERIVATION_INPUT_OWNERS,
        ],
})
export class DisclosureModule {}
