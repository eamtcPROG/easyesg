import { Module, type Provider } from '@nestjs/common';
import configuration, { APP_MODE } from '@api/config/configuration';
import { CLOCK, type Clock } from '@api/contracts/clock.port';
import { FIRM_WORK, type FirmWork } from '@api/contracts/firm-work.port';
import { AdvisorClientDirectoryRepository } from '@api/infrastructure/persistence/core/advisor-client-directory.repository';
import { MonitorInvitationsRepository } from '@api/infrastructure/persistence/core/monitor-invitations.repository';
import { MonitorReadsRepository } from '@api/infrastructure/persistence/core/monitor-reads.repository';
import { MonitoringAccessStoreRepository } from '@api/infrastructure/persistence/core/monitoring-access-store.repository';
import { MonitorRelationshipStoreRepository } from '@api/infrastructure/persistence/core/monitor-relationship-store.repository';
import { MonitorRequestStoreRepository } from '@api/infrastructure/persistence/core/monitor-request-store.repository';
import { OfficerLimitStoreRepository } from '@api/infrastructure/persistence/core/officer-limit-store.repository';
import { OrganizationStoreRepository } from '@api/infrastructure/persistence/core/organization-store.repository';
import { ReportOpeningStoreRepository } from '@api/infrastructure/persistence/core/report-opening-store.repository';
import { RequestFirmWork } from '@api/infrastructure/persistence/request-firm-work';
import {
  ADVISOR_CLIENT_DIRECTORY,
  type AdvisorClientDirectory,
} from '@api/modules/core/advisor/interfaces/advisor-client-directory.interface';
import {
  ORGANIZATION_STORE,
  type OrganizationStore,
} from '@api/modules/core/organization/interfaces/organization-store.interface';
import { NotificationModule } from '@api/modules/platform/notification/notification.module';
import { ClientInvitationHandler } from './consumers/client-invitation.handler';
import { MonitorClientsController } from './controllers/monitor-clients.controller';
import { MonitorOfficersController } from './controllers/monitor-officers.controller';
import { MonitoringAccessController } from './controllers/monitoring-access.controller';
import { MONITOR_INVITATIONS, type MonitorInvitations } from './interfaces/monitor-invitations.interface';
import { MONITOR_READS, type MonitorReads } from './interfaces/monitor-reads.interface';
import { MONITORING_ACCESS_STORE, type MonitoringAccessStore } from './interfaces/monitoring-access-store.interface';
import {
  MONITOR_RELATIONSHIP_STORE,
  type MonitorRelationshipStore,
} from './interfaces/monitor-relationship-store.interface';
import { MONITOR_REQUEST_LIMITS, type MonitorRequestLimits } from './interfaces/monitor-request-limits.interface';
import { MONITOR_REQUEST_STORE, type MonitorRequestStore } from './interfaces/monitor-request-store.interface';
import { OFFICER_LIMIT_STORE, type OfficerLimitStore } from './interfaces/officer-limit-store.interface';
import { REPORT_OPENING_STORE, type ReportOpeningStore } from './interfaces/report-opening-store.interface';
import { MonitorRequestLimitsService } from './services/monitor-request-limits.service';
import { MonitorService } from './services/monitor.service';
import { MonitoringAccessService } from './services/monitoring-access.service';
import { DeclineMonitoringRequest } from './use-cases/decline-monitoring-request.use-case';
import { EndMonitorRelationship } from './use-cases/end-monitor-relationship.use-case';
import { GrantMonitoringAccess } from './use-cases/grant-monitoring-access.use-case';
import { ListMonitoringAccess } from './use-cases/list-monitoring-access.use-case';
import { ListOfficerLimits } from './use-cases/list-officer-limits.use-case';
import { ListReportOpenings } from './use-cases/list-report-openings.use-case';
import { ReadMonitorRoster } from './use-cases/read-monitor-roster.use-case';
import { RequestMonitorAccess } from './use-cases/request-monitor-access.use-case';
import { RevokeMonitoringAccess } from './use-cases/revoke-monitoring-access.use-case';
import { SetOfficerLimit } from './use-cases/set-officer-limit.use-case';

/**
 * The monitoring organization's side (task 245; FR-213 … FR-217; `architecture.md` §12.5.6's task-245 row): its
 * clients and its officers' limits on the request tier, and on the worker the invitation to register. Since task 246 the
 * client's half on the request tier too (FR-218 … FR-220): the grant, decline and revocation, the region's read — the
 * monitor's side through `FIRM_WORK`, which binds any one organization read-only, a firm or a monitor — and the record
 * of openings. Its expiry is the advisor's night job (§12.5.6's task-246 row (5)).
 *
 * **Whom an address names is the advisor's directory**, registered here rather than exported from there: one adapter,
 * read by two contexts' requests, with nothing of either's in it.
 */
const { mode } = configuration();

const httpProviders: Provider[] = [
  MonitorService,
  MonitoringAccessService,
  { provide: MONITORING_ACCESS_STORE, useClass: MonitoringAccessStoreRepository },
  { provide: MONITOR_READS, useClass: MonitorReadsRepository },
  { provide: REPORT_OPENING_STORE, useClass: ReportOpeningStoreRepository },
  { provide: FIRM_WORK, useClass: RequestFirmWork },
  {
    provide: ListMonitoringAccess,
    inject: [MONITORING_ACCESS_STORE, FIRM_WORK, MONITOR_READS, CLOCK],
    useFactory: (store: MonitoringAccessStore, work: FirmWork, reads: MonitorReads, now: Clock) =>
      new ListMonitoringAccess(store, work, reads, now),
  },
  {
    provide: GrantMonitoringAccess,
    inject: [MONITORING_ACCESS_STORE, ORGANIZATION_STORE, CLOCK],
    useFactory: (store: MonitoringAccessStore, organizations: OrganizationStore, now: Clock) =>
      new GrantMonitoringAccess(store, organizations, now),
  },
  {
    provide: DeclineMonitoringRequest,
    inject: [MONITORING_ACCESS_STORE],
    useFactory: (store: MonitoringAccessStore) => new DeclineMonitoringRequest(store),
  },
  {
    provide: RevokeMonitoringAccess,
    inject: [MONITORING_ACCESS_STORE],
    useFactory: (store: MonitoringAccessStore) => new RevokeMonitoringAccess(store),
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
    inject: [ORGANIZATION_STORE, ADVISOR_CLIENT_DIRECTORY, MONITOR_REQUEST_STORE, MONITOR_REQUEST_LIMITS, MONITOR_INVITATIONS, CLOCK],
    useFactory: (
      organizations: OrganizationStore,
      directory: AdvisorClientDirectory,
      store: MonitorRequestStore,
      limits: MonitorRequestLimits,
      invitations: MonitorInvitations,
      now: Clock,
    ) => new RequestMonitorAccess(organizations, directory, store, limits, invitations, now),
  },
  {
    provide: EndMonitorRelationship,
    inject: [ORGANIZATION_STORE, MONITOR_RELATIONSHIP_STORE],
    useFactory: (organizations: OrganizationStore, store: MonitorRelationshipStore) =>
      new EndMonitorRelationship(organizations, store),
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

@Module({
  imports: mode === APP_MODE.WORKER ? [NotificationModule] : [],
  controllers: mode === APP_MODE.WORKER ? [] : [MonitorClientsController, MonitorOfficersController, MonitoringAccessController],
  providers: mode === APP_MODE.WORKER ? [ClientInvitationHandler] : httpProviders,
})
export class MonitorModule {}
