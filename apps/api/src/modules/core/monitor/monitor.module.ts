import { Module, type Provider } from '@nestjs/common';
import configuration, { APP_MODE } from '@api/config/configuration';
import { CLOCK, type Clock } from '@api/contracts/clock.port';
import { FIRM_WORK, type FirmWork } from '@api/contracts/firm-work.port';
import { NOTIFICATION_CADENCES, type NotificationCadences } from '@api/contracts/notification-cadence.port';
import { NOTIFICATION_PORT, type NotificationPort } from '@api/contracts/notification.port';
import {
  ELEMENT_PRECISION,
  PRESENTATION_PRECISION,
  type ElementPrecision,
  type PresentationPrecision,
} from '@api/contracts/presentation-precision.port';
import { TENANT_WORK, type TenantWork } from '@api/contracts/tenant-work.port';
import { OtelSharedCopyMetrics } from '@api/infrastructure/adapters/metrics/otel-shared-copy-metrics';
import { PortfolioWorkbookModule } from '@api/infrastructure/adapters/workbook/portfolio-workbook.module';
import { MetricsModule } from '@api/infrastructure/observability/metrics.module';
import { AdvisorClientDirectoryRepository } from '@api/infrastructure/persistence/core/advisor-client-directory.repository';
import { ClientReportRequestStoreRepository } from '@api/infrastructure/persistence/core/client-report-request-store.repository';
import { MonitoringAnnouncementsRepository } from '@api/infrastructure/persistence/core/monitoring-announcements.repository';
import { MonitoringNoticePartiesRepository } from '@api/infrastructure/persistence/core/monitoring-notice-parties.repository';
import { RequestReminderStoreRepository } from '@api/infrastructure/persistence/core/request-reminder-store.repository';
import { RequestDeadlineDirectoryRepository } from '@api/infrastructure/persistence/core/request-deadline-directory.repository';
import { MonitorInvitationsRepository } from '@api/infrastructure/persistence/core/monitor-invitations.repository';
import { MonitorPortfolioRepository } from '@api/infrastructure/persistence/core/monitor-portfolio.repository';
import { MonitorReadsRepository } from '@api/infrastructure/persistence/core/monitor-reads.repository';
import { MonitoringAccessStoreRepository } from '@api/infrastructure/persistence/core/monitoring-access-store.repository';
import { MonitorRelationshipStoreRepository } from '@api/infrastructure/persistence/core/monitor-relationship-store.repository';
import { MonitorRequestStoreRepository } from '@api/infrastructure/persistence/core/monitor-request-store.repository';
import { OfficerLimitStoreRepository } from '@api/infrastructure/persistence/core/officer-limit-store.repository';
import { OrganizationStoreRepository } from '@api/infrastructure/persistence/core/organization-store.repository';
import { ReportOpeningStoreRepository } from '@api/infrastructure/persistence/core/report-opening-store.repository';
import { ReportRequestStoreRepository } from '@api/infrastructure/persistence/core/report-request-store.repository';
import { SharedCopyDirectoryRepository } from '@api/infrastructure/persistence/core/shared-copy-directory.repository';
import { SharedCopySourceRepository } from '@api/infrastructure/persistence/core/shared-copy-source.repository';
import { SharedCopyStoreRepository } from '@api/infrastructure/persistence/core/shared-copy-store.repository';
import { RequestFirmWork } from '@api/infrastructure/persistence/request-firm-work';
import { WorkerTenantWork } from '@api/infrastructure/persistence/worker-tenant-work';
import {
  ADVISOR_CLIENT_DIRECTORY,
  type AdvisorClientDirectory,
} from '@api/modules/core/advisor/interfaces/advisor-client-directory.interface';
import {
  ORGANIZATION_STORE,
  type OrganizationStore,
} from '@api/modules/core/organization/interfaces/organization-store.interface';
import { LocalizationModule } from '@api/modules/platform/localization/localization.module';
import { NotificationModule } from '@api/modules/platform/notification/notification.module';
import { TaxonomyModule } from '@api/modules/platform/taxonomy/taxonomy.module';
import { ClientInvitationHandler } from './consumers/client-invitation.handler';
import { MonitoringChangedHandler } from './consumers/monitoring-changed.handler';
import { RequestDeadlineSweepHandler } from './consumers/request-deadline-sweep.handler';
import { SharedCopyCheckHandler } from './consumers/shared-copy-check.handler';
import { SharedCopyStaleHandler } from './consumers/shared-copy-stale.handler';
import { MonitorClientsController } from './controllers/monitor-clients.controller';
import { MonitorOfficersController } from './controllers/monitor-officers.controller';
import { MonitorPortfolioController } from './controllers/monitor-portfolio.controller';
import { MonitorRequestsController } from './controllers/monitor-requests.controller';
import { MonitoringAccessController } from './controllers/monitoring-access.controller';
import { ReportWatchersController } from './controllers/report-watchers.controller';
import {
  CLIENT_REPORT_REQUEST_STORE,
  type ClientReportRequestStore,
} from './interfaces/client-report-request-store.interface';
import { FIGURE_VOCABULARY, type FigureVocabulary } from './interfaces/figure-vocabulary.interface';
import { MONITOR_INVITATIONS, type MonitorInvitations } from './interfaces/monitor-invitations.interface';
import { MONITOR_READS, type MonitorReads } from './interfaces/monitor-reads.interface';
import { MONITORING_ACCESS_STORE, type MonitoringAccessStore } from './interfaces/monitoring-access-store.interface';
import { MONITORING_ANNOUNCEMENTS, type MonitoringAnnouncements } from './interfaces/monitoring-announcements.interface';
import { MONITORING_NOTICE_PARTIES, type MonitoringNoticeParties } from './interfaces/monitoring-notice-parties.interface';
import {
  MONITOR_RELATIONSHIP_STORE,
  type MonitorRelationshipStore,
} from './interfaces/monitor-relationship-store.interface';
import { MONITOR_REQUEST_LIMITS, type MonitorRequestLimits } from './interfaces/monitor-request-limits.interface';
import { MONITOR_REQUEST_STORE, type MonitorRequestStore } from './interfaces/monitor-request-store.interface';
import { OFFICER_LIMIT_STORE, type OfficerLimitStore } from './interfaces/officer-limit-store.interface';
import { PORTFOLIO_READS, type PortfolioReads } from './interfaces/portfolio-reads.interface';
import { REQUEST_REMINDER_STORE, type RequestReminderStore } from './interfaces/request-reminder-store.interface';
import { REQUEST_DEADLINE_DIRECTORY, type RequestDeadlineDirectory } from './interfaces/request-deadline-directory.interface';
import { REPORT_OPENING_STORE, type ReportOpeningStore } from './interfaces/report-opening-store.interface';
import { REPORT_REQUEST_STORE, type ReportRequestStore } from './interfaces/report-request-store.interface';
import { SHARED_COPY_DIRECTORY, type SharedCopyDirectory } from './interfaces/shared-copy-directory.interface';
import { SHARED_COPY_METRICS, type SharedCopyMetrics } from './interfaces/shared-copy-metrics.interface';
import { SHARED_COPY_SOURCE, type SharedCopySource } from './interfaces/shared-copy-source.interface';
import { SHARED_COPY_STORE, type SharedCopyStore } from './interfaces/shared-copy-store.interface';
import { FigureVocabularyProvider } from './providers/figure-vocabulary.provider';
import { MonitorRequestLimitsService } from './services/monitor-request-limits.service';
import { MonitorService } from './services/monitor.service';
import { MonitoringAccessService } from './services/monitoring-access.service';
import { PortfolioService } from './services/portfolio.service';
import { ReportRequestService } from './services/report-request.service';
import { AskForReport } from './use-cases/ask-for-report.use-case';
import { CheckSharedCopy } from './use-cases/check-shared-copy.use-case';
import { ChangeReportRequest } from './use-cases/change-report-request.use-case';
import { DeclineMonitoringRequest } from './use-cases/decline-monitoring-request.use-case';
import { EndMonitorRelationship } from './use-cases/end-monitor-relationship.use-case';
import { GrantMonitoringAccess } from './use-cases/grant-monitoring-access.use-case';
import { KeepSharedCopyInStep } from './use-cases/keep-shared-copy-in-step.use-case';
import { ListMonitoringAccess } from './use-cases/list-monitoring-access.use-case';
import { ListOfficerLimits } from './use-cases/list-officer-limits.use-case';
import { ListReportOpenings } from './use-cases/list-report-openings.use-case';
import { ListReportRequests } from './use-cases/list-report-requests.use-case';
import { NameReport } from './use-cases/name-report.use-case';
import { NotifyMonitoringChange } from './use-cases/notify-monitoring-change.use-case';
import { ReadCombinedFigures } from './use-cases/read-combined-figures.use-case';
import { ReadProgressBoard } from './use-cases/read-progress-board.use-case';
import { ReadReportWatchers } from './use-cases/read-report-watchers.use-case';
import { ReadMonitorRoster } from './use-cases/read-monitor-roster.use-case';
import { RemindLateClients } from './use-cases/remind-late-clients.use-case';
import { RequestMonitorAccess } from './use-cases/request-monitor-access.use-case';
import { RevokeMonitoringAccess } from './use-cases/revoke-monitoring-access.use-case';
import { SetOfficerLimit } from './use-cases/set-officer-limit.use-case';
import { SweepRequestDeadlines } from './use-cases/sweep-request-deadlines.use-case';
import { UnnameReport } from './use-cases/unname-report.use-case';
import { WithdrawReportRequest } from './use-cases/withdraw-report-request.use-case';

/**
 * The monitoring organization's side (task 245; FR-213 … FR-217; `architecture.md` §12.5.6's task-245 row): its
 * clients and its officers' limits on the request tier, and on the worker the invitation to register. Since task 246 the
 * client's half on the request tier too (FR-218 … FR-220): the grant, decline and revocation, the region's read — the
 * monitor's side through `FIRM_WORK`, which binds any one organization read-only, a firm or a monitor — and the record
 * of openings. Its expiry is the advisor's night job (§12.5.6's task-246 row (5)). Since task 247 the report requests
 * (FR-221, FR-222): the monitor's ask, change and withdrawal, the client's naming, and who can see a report. Since task
 * 250 the workspace (FR-223, FR-224, FR-227): S-47's board and S-48's table, read from the monitor's own copy, and their
 * workbooks.
 *
 * **On the worker since task 249, the shared-figures copy** (FR-229; D-18): a relationship's copy brought in step whenever
 * the database says it is stale, each side read bound to itself, and the night's check of every copy against its source,
 * its findings and NFR-111's latency served as metrics. **Since task 251.1, FR-228's notices**: each act above announced on
 * its own transaction, and told here to the side FR-228 names, read and raised bound to that side; and each morning the
 * deadline category raised against a monitor's due date.
 *
 * **Whom an address names is the advisor's directory**, registered here rather than exported from there: one adapter,
 * read by two contexts' requests, with nothing of either's in it.
 */
const { mode } = configuration();

const httpProviders: Provider[] = [
  MonitorService,
  MonitoringAccessService,
  { provide: MONITORING_ACCESS_STORE, useClass: MonitoringAccessStoreRepository },
  { provide: MONITORING_ANNOUNCEMENTS, useClass: MonitoringAnnouncementsRepository },
  { provide: MONITOR_READS, useClass: MonitorReadsRepository },
  { provide: REPORT_OPENING_STORE, useClass: ReportOpeningStoreRepository },
  { provide: FIRM_WORK, useClass: RequestFirmWork },
  ReportRequestService,
  { provide: REPORT_REQUEST_STORE, useClass: ReportRequestStoreRepository },
  { provide: CLIENT_REPORT_REQUEST_STORE, useClass: ClientReportRequestStoreRepository },
  {
    provide: ListMonitoringAccess,
    inject: [MONITORING_ACCESS_STORE, FIRM_WORK, MONITOR_READS, CLIENT_REPORT_REQUEST_STORE, CLOCK],
    useFactory: (
      store: MonitoringAccessStore,
      work: FirmWork,
      reads: MonitorReads,
      requests: ClientReportRequestStore,
      now: Clock,
    ) => new ListMonitoringAccess(store, work, reads, requests, now),
  },
  {
    provide: ListReportRequests,
    inject: [ORGANIZATION_STORE, OFFICER_LIMIT_STORE, REPORT_REQUEST_STORE, CLOCK],
    useFactory: (organizations: OrganizationStore, limits: OfficerLimitStore, store: ReportRequestStore, now: Clock) =>
      new ListReportRequests(organizations, limits, store, now),
  },
  {
    provide: AskForReport,
    inject: [ORGANIZATION_STORE, OFFICER_LIMIT_STORE, MONITOR_RELATIONSHIP_STORE, REPORT_REQUEST_STORE, CLOCK, MONITORING_ANNOUNCEMENTS],
    useFactory: (
      organizations: OrganizationStore,
      limits: OfficerLimitStore,
      relationships: MonitorRelationshipStore,
      store: ReportRequestStore,
      now: Clock,
      announcements: MonitoringAnnouncements,
    ) => new AskForReport(organizations, limits, relationships, store, now, announcements),
  },
  {
    provide: ChangeReportRequest,
    inject: [ORGANIZATION_STORE, OFFICER_LIMIT_STORE, REPORT_REQUEST_STORE, CLOCK, MONITORING_ANNOUNCEMENTS],
    useFactory: (
      organizations: OrganizationStore,
      limits: OfficerLimitStore,
      store: ReportRequestStore,
      now: Clock,
      announcements: MonitoringAnnouncements,
    ) => new ChangeReportRequest(organizations, limits, store, now, announcements),
  },
  {
    provide: WithdrawReportRequest,
    inject: [ORGANIZATION_STORE, OFFICER_LIMIT_STORE, REPORT_REQUEST_STORE, CLOCK, MONITORING_ANNOUNCEMENTS],
    useFactory: (
      organizations: OrganizationStore,
      limits: OfficerLimitStore,
      store: ReportRequestStore,
      now: Clock,
      announcements: MonitoringAnnouncements,
    ) => new WithdrawReportRequest(organizations, limits, store, now, announcements),
  },
  PortfolioService,
  { provide: PORTFOLIO_READS, useClass: MonitorPortfolioRepository },
  { provide: REQUEST_REMINDER_STORE, useClass: RequestReminderStoreRepository },
  {
    provide: RemindLateClients,
    inject: [
      ORGANIZATION_STORE,
      OFFICER_LIMIT_STORE,
      REPORT_REQUEST_STORE,
      PORTFOLIO_READS,
      REQUEST_REMINDER_STORE,
      MONITORING_ANNOUNCEMENTS,
      CLOCK,
    ],
    useFactory: (
      organizations: OrganizationStore,
      limits: OfficerLimitStore,
      requests: ReportRequestStore,
      portfolio: PortfolioReads,
      reminders: RequestReminderStore,
      announcements: MonitoringAnnouncements,
      now: Clock,
    ) => new RemindLateClients(organizations, limits, requests, portfolio, reminders, announcements, now),
  },
  { provide: FIGURE_VOCABULARY, useClass: FigureVocabularyProvider },
  {
    provide: ReadProgressBoard,
    inject: [ListReportRequests, PORTFOLIO_READS, CLOCK],
    useFactory: (requests: ListReportRequests, reads: PortfolioReads, now: Clock) =>
      new ReadProgressBoard(requests, reads, now),
  },
  {
    provide: ReadCombinedFigures,
    inject: [ListReportRequests, PORTFOLIO_READS, FIGURE_VOCABULARY, PRESENTATION_PRECISION, ELEMENT_PRECISION],
    useFactory: (
      requests: ListReportRequests,
      reads: PortfolioReads,
      vocabulary: FigureVocabulary,
      units: PresentationPrecision,
      elements: ElementPrecision,
    ) => new ReadCombinedFigures(requests, reads, vocabulary, units, elements),
  },
  {
    provide: NameReport,
    inject: [CLIENT_REPORT_REQUEST_STORE, CLOCK, MONITORING_ANNOUNCEMENTS],
    useFactory: (store: ClientReportRequestStore, now: Clock, announcements: MonitoringAnnouncements) =>
      new NameReport(store, now, announcements),
  },
  {
    provide: UnnameReport,
    inject: [CLIENT_REPORT_REQUEST_STORE, CLOCK],
    useFactory: (store: ClientReportRequestStore, now: Clock) => new UnnameReport(store, now),
  },
  {
    provide: ReadReportWatchers,
    inject: [CLIENT_REPORT_REQUEST_STORE, FIRM_WORK, MONITOR_READS, CLOCK],
    useFactory: (store: ClientReportRequestStore, work: FirmWork, reads: MonitorReads, now: Clock) =>
      new ReadReportWatchers(store, work, reads, now),
  },
  {
    provide: GrantMonitoringAccess,
    inject: [MONITORING_ACCESS_STORE, ORGANIZATION_STORE, CLOCK, MONITORING_ANNOUNCEMENTS],
    useFactory: (
      store: MonitoringAccessStore,
      organizations: OrganizationStore,
      now: Clock,
      announcements: MonitoringAnnouncements,
    ) => new GrantMonitoringAccess(store, organizations, now, announcements),
  },
  {
    provide: DeclineMonitoringRequest,
    inject: [MONITORING_ACCESS_STORE, MONITORING_ANNOUNCEMENTS],
    useFactory: (store: MonitoringAccessStore, announcements: MonitoringAnnouncements) =>
      new DeclineMonitoringRequest(store, announcements),
  },
  {
    provide: RevokeMonitoringAccess,
    inject: [MONITORING_ACCESS_STORE, MONITORING_ANNOUNCEMENTS],
    useFactory: (store: MonitoringAccessStore, announcements: MonitoringAnnouncements) =>
      new RevokeMonitoringAccess(store, announcements),
  },
  {
    provide: ListReportOpenings,
    inject: [REPORT_OPENING_STORE],
    useFactory: (store: ReportOpeningStore) => new ListReportOpenings(store),
  },
  { provide: ORGANIZATION_STORE, useClass: OrganizationStoreRepository },
  { provide: ADVISOR_CLIENT_DIRECTORY, useClass: AdvisorClientDirectoryRepository },
  { provide: MONITOR_REQUEST_STORE, useClass: MonitorRequestStoreRepository },
  { provide: MONITOR_REQUEST_LIMITS, useClass: MonitorRequestLimitsService },
  { provide: MONITOR_INVITATIONS, useClass: MonitorInvitationsRepository },
  { provide: MONITOR_RELATIONSHIP_STORE, useClass: MonitorRelationshipStoreRepository },
  { provide: OFFICER_LIMIT_STORE, useClass: OfficerLimitStoreRepository },
  { provide: CLOCK, useValue: () => new Date() },
  {
    provide: RequestMonitorAccess,
    inject: [
      ORGANIZATION_STORE,
      ADVISOR_CLIENT_DIRECTORY,
      MONITOR_REQUEST_STORE,
      MONITOR_REQUEST_LIMITS,
      MONITOR_INVITATIONS,
      CLOCK,
      MONITORING_ANNOUNCEMENTS,
    ],
    useFactory: (
      organizations: OrganizationStore,
      directory: AdvisorClientDirectory,
      store: MonitorRequestStore,
      limits: MonitorRequestLimits,
      invitations: MonitorInvitations,
      now: Clock,
      announcements: MonitoringAnnouncements,
    ) => new RequestMonitorAccess(organizations, directory, store, limits, invitations, now, announcements),
  },
  {
    provide: EndMonitorRelationship,
    inject: [ORGANIZATION_STORE, MONITOR_RELATIONSHIP_STORE, MONITORING_ANNOUNCEMENTS],
    useFactory: (organizations: OrganizationStore, store: MonitorRelationshipStore, announcements: MonitoringAnnouncements) =>
      new EndMonitorRelationship(organizations, store, announcements),
  },
  {
    provide: ReadMonitorRoster,
    inject: [ORGANIZATION_STORE, MONITOR_RELATIONSHIP_STORE, OFFICER_LIMIT_STORE],
    useFactory: (organizations: OrganizationStore, relationships: MonitorRelationshipStore, limits: OfficerLimitStore) =>
      new ReadMonitorRoster(organizations, relationships, limits),
  },
  {
    provide: ListOfficerLimits,
    inject: [ORGANIZATION_STORE, OFFICER_LIMIT_STORE],
    useFactory: (organizations: OrganizationStore, limits: OfficerLimitStore) => new ListOfficerLimits(organizations, limits),
  },
  {
    provide: SetOfficerLimit,
    inject: [ORGANIZATION_STORE, OFFICER_LIMIT_STORE, MONITOR_RELATIONSHIP_STORE],
    useFactory: (organizations: OrganizationStore, limits: OfficerLimitStore, relationships: MonitorRelationshipStore) =>
      new SetOfficerLimit(organizations, limits, relationships),
  },
];

const workerProviders: Provider[] = [
  ClientInvitationHandler,
  { provide: TENANT_WORK, useClass: WorkerTenantWork },
  { provide: SHARED_COPY_STORE, useClass: SharedCopyStoreRepository },
  { provide: SHARED_COPY_SOURCE, useClass: SharedCopySourceRepository },
  { provide: SHARED_COPY_DIRECTORY, useClass: SharedCopyDirectoryRepository },
  { provide: SHARED_COPY_METRICS, useClass: OtelSharedCopyMetrics },
  { provide: CLOCK, useValue: () => new Date() },
  {
    provide: KeepSharedCopyInStep,
    inject: [TENANT_WORK, SHARED_COPY_STORE, SHARED_COPY_SOURCE, SHARED_COPY_METRICS],
    useFactory: (work: TenantWork, store: SharedCopyStore, source: SharedCopySource, metrics: SharedCopyMetrics) =>
      new KeepSharedCopyInStep(work, store, source, metrics),
  },
  {
    provide: CheckSharedCopy,
    inject: [TENANT_WORK, SHARED_COPY_DIRECTORY, SHARED_COPY_STORE, SHARED_COPY_SOURCE, SHARED_COPY_METRICS, CLOCK],
    useFactory: (
      work: TenantWork,
      directory: SharedCopyDirectory,
      store: SharedCopyStore,
      source: SharedCopySource,
      metrics: SharedCopyMetrics,
      now: Clock,
    ) => new CheckSharedCopy(work, directory, store, source, metrics, now),
  },
  SharedCopyStaleHandler,
  SharedCopyCheckHandler,
  { provide: MONITORING_NOTICE_PARTIES, useClass: MonitoringNoticePartiesRepository },
  {
    provide: NotifyMonitoringChange,
    inject: [TENANT_WORK, MONITORING_NOTICE_PARTIES, NOTIFICATION_PORT, NOTIFICATION_CADENCES],
    useFactory: (
      work: TenantWork,
      parties: MonitoringNoticeParties,
      notifications: NotificationPort,
      cadences: NotificationCadences,
    ) => new NotifyMonitoringChange(work, parties, notifications, cadences),
  },
  MonitoringChangedHandler,
  { provide: REQUEST_DEADLINE_DIRECTORY, useClass: RequestDeadlineDirectoryRepository },
  {
    provide: SweepRequestDeadlines,
    inject: [REQUEST_DEADLINE_DIRECTORY, TENANT_WORK, MONITORING_NOTICE_PARTIES, NOTIFICATION_PORT, NOTIFICATION_CADENCES],
    useFactory: (
      directory: RequestDeadlineDirectory,
      work: TenantWork,
      parties: MonitoringNoticeParties,
      notifications: NotificationPort,
      cadences: NotificationCadences,
    ) => new SweepRequestDeadlines(directory, work, parties, notifications, cadences),
  },
  RequestDeadlineSweepHandler,
];

@Module({
  // `MetricsModule` for NFR-111's histogram and the night's gauge (task 249), as the notification module imports it.
  // Since task 250 the workspace's: the taxonomy and its labels name S-48's columns, and its two workbooks are written
  // in the request.
  imports:
    mode === APP_MODE.WORKER
      ? [NotificationModule, MetricsModule]
      : [TaxonomyModule, LocalizationModule, PortfolioWorkbookModule],
  controllers:
    mode === APP_MODE.WORKER
      ? []
      : [
          MonitorClientsController,
          MonitorOfficersController,
          MonitorPortfolioController,
          MonitorRequestsController,
          MonitoringAccessController,
          ReportWatchersController,
        ],
  providers: mode === APP_MODE.WORKER ? workerProviders : httpProviders,
})
export class MonitorModule {}
