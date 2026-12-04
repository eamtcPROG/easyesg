import { Module, type Provider } from '@nestjs/common';
import configuration, { APP_MODE } from '@api/config/configuration';
import { CLOCK, type Clock } from '@api/contracts/clock.port';
import { CLIENT_WORK, type ClientWork } from '@api/contracts/client-work.port';
import { FIRM_WORK, type FirmWork } from '@api/contracts/firm-work.port';
import { ENTITLEMENT_PORT, type EntitlementPort } from '@api/contracts/entitlement.port';
import { ORGANIZATION_PLANS, type OrganizationPlans } from '@api/contracts/organization-plans.port';
import { NOTIFICATION_CADENCES, type NotificationCadences } from '@api/contracts/notification-cadence.port';
import { NOTIFICATION_PORT, type NotificationPort } from '@api/contracts/notification.port';
import { TENANT_WORK, type TenantWork } from '@api/contracts/tenant-work.port';
import { NotificationModule } from '@api/modules/platform/notification/notification.module';
import { BoardWorkbookModule } from '@api/infrastructure/adapters/workbook/board-workbook.module';
import { AccessCodeStoreRepository } from '@api/infrastructure/persistence/core/access-code-store.repository';
import { AdvisorClientReadsRepository } from '@api/infrastructure/persistence/core/advisor-client-reads.repository';
import { AdvisorClientDirectoryRepository } from '@api/infrastructure/persistence/core/advisor-client-directory.repository';
import { AdvisorRelationshipStoreRepository } from '@api/infrastructure/persistence/core/advisor-relationship-store.repository';
import { AdvisorRequestStoreRepository } from '@api/infrastructure/persistence/core/advisor-request-store.repository';
import { AdvisorStaffScopeStoreRepository } from '@api/infrastructure/persistence/core/advisor-staff-scope-store.repository';
import { FirmReadsRepository } from '@api/infrastructure/persistence/core/firm-reads.repository';
import { OrganizationStoreRepository } from '@api/infrastructure/persistence/core/organization-store.repository';
import { RequestClientWork } from '@api/infrastructure/persistence/request-client-work';
import { RequestFirmWork } from '@api/infrastructure/persistence/request-firm-work';
import { RelationshipAnnouncementsRepository } from '@api/infrastructure/persistence/core/relationship-announcements.repository';
import { RelationshipExpiryDirectoryRepository } from '@api/infrastructure/persistence/core/relationship-expiry-directory.repository';
import { RelationshipNoticePartiesRepository } from '@api/infrastructure/persistence/core/relationship-notice-parties.repository';
import { WorkerTenantWork } from '@api/infrastructure/persistence/worker-tenant-work';
import { ReportingEntityStoreRepository } from '@api/infrastructure/persistence/core/reporting-entity-store.repository';
import {
  REPORTING_ENTITY_STORE,
  type ReportingEntityStore,
} from '@api/modules/core/entity/interfaces/reporting-entity-store.interface';
import {
  ORGANIZATION_STORE,
  type OrganizationStore,
} from '@api/modules/core/organization/interfaces/organization-store.interface';
import { RelationshipChangedHandler } from './consumers/relationship-changed.handler';
import { RelationshipExpiryHandler } from './consumers/relationship-expiry.handler';
import { AdvisorAccessController } from './controllers/advisor-access.controller';
import { AdvisorClientsController } from './controllers/advisor-clients.controller';
import { AdvisorStaffController } from './controllers/advisor-staff.controller';
import { AdvisorWorkspaceController } from './controllers/advisor-workspace.controller';
import { mintAccessCode } from './domain/access-code';
import { ACCESS_CODE_LIFETIME, type AccessCodeLifetime } from './interfaces/access-code-lifetime.interface';
import { ACCESS_CODE_STORE, type AccessCodeStore } from './interfaces/access-code-store.interface';
import { BOARD_WORKBOOK_WRITER, type BoardWorkbookWriter } from './interfaces/board-workbook-writer.interface';
import { CLIENT_READS, type ClientReads } from './interfaces/client-reads.interface';
import { FIRM_READS, type FirmReads } from './interfaces/firm-reads.interface';
import { ADVISOR_CLIENT_DIRECTORY, type AdvisorClientDirectory } from './interfaces/advisor-client-directory.interface';
import {
  ADVISOR_RELATIONSHIP_STORE,
  type AdvisorRelationshipStore,
} from './interfaces/advisor-relationship-store.interface';
import { ADVISOR_REQUEST_STORE, type AdvisorRequestStore } from './interfaces/advisor-request-store.interface';
import { ADVISOR_REQUEST_THROTTLE, type AdvisorRequestThrottle } from './interfaces/advisor-request-throttle.interface';
import { ADVISOR_STAFF_SCOPE_STORE, type AdvisorStaffScopeStore } from './interfaces/advisor-staff-scope-store.interface';
import {
  RELATIONSHIP_ANNOUNCEMENTS,
  type RelationshipAnnouncements,
} from './interfaces/relationship-announcements.interface';
import {
  RELATIONSHIP_NOTICE_PARTIES,
  type RelationshipNoticeParties,
} from './interfaces/relationship-notice-parties.interface';
import {
  RELATIONSHIP_EXPIRY_DIRECTORY,
  type RelationshipExpiryDirectory,
} from './interfaces/relationship-expiry-directory.interface';
import { AdvisorAccessCodeLifetimeService } from './services/advisor-access-code-lifetime.service';
import { AdvisorAccessService } from './services/advisor-access.service';
import { AdvisorFirmService } from './services/advisor-firm.service';
import { AdvisorRequestThrottleService } from './services/advisor-request-throttle.service';
import { AdvisorWorkspaceService } from './services/advisor-workspace.service';
import { ChangeAdvisorGrant } from './use-cases/change-advisor-grant.use-case';
import { DeclineAdvisorRequest } from './use-cases/decline-advisor-request.use-case';
import { EndEngagement } from './use-cases/end-engagement.use-case';
import { ExportBoard } from './use-cases/export-board.use-case';
import { ExpireRelationships } from './use-cases/expire-relationships.use-case';
import { GenerateAccessCode } from './use-cases/generate-access-code.use-case';
import { GrantAdvisorAccess } from './use-cases/grant-advisor-access.use-case';
import { ListClientAccess } from './use-cases/list-client-access.use-case';
import { ListFirmClients } from './use-cases/list-firm-clients.use-case';
import { ListStaffScopes } from './use-cases/list-staff-scopes.use-case';
import { NotifyRelationshipChange } from './use-cases/notify-relationship-change.use-case';
import { ReadBoard } from './use-cases/read-board.use-case';
import { ReadRoster } from './use-cases/read-roster.use-case';
import { ReadStaffScope } from './use-cases/read-staff-scope.use-case';
import { RequestAdvisorAccess } from './use-cases/request-advisor-access.use-case';
import { RevokeAdvisorAccess } from './use-cases/revoke-advisor-access.use-case';
import { SetStaffScope } from './use-cases/set-staff-scope.use-case';

/**
 * `core/advisor` — FR-190 … FR-198, FR-203 (task 116)
 *
 * The advisor firm's relationship to its clients on FR-14's typed edge: the request, the client's grant, decline and
 * revocation, the firm's ending, the staff's client scopes, and the night's expiry. Entry into a client is 117's, the
 * roster, board and its workbook 118's (each client read in its own scoped query, `CLIENT_WORK`), the client's screens
 * 119's — its region read inside each firm's own scoped query (`FIRM_WORK`), the change, and the access code.
 *
 * Boundary: `modules/core/**` and `modules/billing/**` may not import each other. The client quota is asked through
 * `ENTITLEMENT_PORT`, which is global.
 *
 * **It re-provides the organization's and the entity's stores**, `PeriodModule`'s pattern for the same reason:
 * stateless adapters over the request transaction, and importing their modules would bring routes this one never calls.
 *
 * **Providers are split by entrypoint**: the request tier holds the routes, and announces each act on its own
 * transaction (`RELATIONSHIP_ANNOUNCEMENTS`); the worker holds the expiry job and FR-203's notices (task 121.1), each
 * side read and told bound to itself through `TENANT_WORK`.
 */
const { mode } = configuration();

const httpProviders: Provider[] = [
  AdvisorAccessService,
  AdvisorFirmService,
  AdvisorWorkspaceService,
  { provide: CLIENT_WORK, useClass: RequestClientWork },
  { provide: CLIENT_READS, useClass: AdvisorClientReadsRepository },
  { provide: FIRM_WORK, useClass: RequestFirmWork },
  { provide: FIRM_READS, useClass: FirmReadsRepository },
  { provide: ACCESS_CODE_STORE, useClass: AccessCodeStoreRepository },
  { provide: ACCESS_CODE_LIFETIME, useClass: AdvisorAccessCodeLifetimeService },
  { provide: ADVISOR_RELATIONSHIP_STORE, useClass: AdvisorRelationshipStoreRepository },
  { provide: ADVISOR_REQUEST_STORE, useClass: AdvisorRequestStoreRepository },
  { provide: RELATIONSHIP_ANNOUNCEMENTS, useClass: RelationshipAnnouncementsRepository },
  { provide: ADVISOR_CLIENT_DIRECTORY, useClass: AdvisorClientDirectoryRepository },
  { provide: ADVISOR_STAFF_SCOPE_STORE, useClass: AdvisorStaffScopeStoreRepository },
  { provide: ADVISOR_REQUEST_THROTTLE, useClass: AdvisorRequestThrottleService },
  { provide: ORGANIZATION_STORE, useClass: OrganizationStoreRepository },
  { provide: REPORTING_ENTITY_STORE, useClass: ReportingEntityStoreRepository },
  { provide: CLOCK, useValue: () => new Date() },
  {
    provide: GrantAdvisorAccess,
    inject: [ADVISOR_RELATIONSHIP_STORE, RELATIONSHIP_ANNOUNCEMENTS, REPORTING_ENTITY_STORE, ORGANIZATION_STORE, CLOCK],
    useFactory: (
      store: AdvisorRelationshipStore,
      announcements: RelationshipAnnouncements,
      entities: ReportingEntityStore,
      organizations: OrganizationStore,
      now: Clock,
    ) => new GrantAdvisorAccess(store, announcements, entities, organizations, now),
  },
  {
    provide: ChangeAdvisorGrant,
    inject: [ADVISOR_RELATIONSHIP_STORE, RELATIONSHIP_ANNOUNCEMENTS, REPORTING_ENTITY_STORE, ORGANIZATION_STORE, CLOCK],
    useFactory: (
      store: AdvisorRelationshipStore,
      announcements: RelationshipAnnouncements,
      entities: ReportingEntityStore,
      organizations: OrganizationStore,
      now: Clock,
    ) => new ChangeAdvisorGrant(store, announcements, entities, organizations, now),
  },
  {
    provide: ListClientAccess,
    inject: [ADVISOR_RELATIONSHIP_STORE, REPORTING_ENTITY_STORE, FIRM_WORK, FIRM_READS, CLOCK],
    useFactory: (
      relationships: AdvisorRelationshipStore,
      entities: ReportingEntityStore,
      firmWork: FirmWork,
      firmReads: FirmReads,
      now: Clock,
    ) => new ListClientAccess(relationships, entities, firmWork, firmReads, now),
  },
  {
    provide: GenerateAccessCode,
    inject: [ORGANIZATION_STORE, ACCESS_CODE_STORE, ACCESS_CODE_LIFETIME, CLOCK],
    useFactory: (
      organizations: OrganizationStore,
      codes: AccessCodeStore,
      lifetime: AccessCodeLifetime,
      now: Clock,
    ) => new GenerateAccessCode(organizations, codes, lifetime, now, mintAccessCode),
  },
  {
    provide: DeclineAdvisorRequest,
    inject: [ADVISOR_RELATIONSHIP_STORE, RELATIONSHIP_ANNOUNCEMENTS],
    useFactory: (store: AdvisorRelationshipStore, announcements: RelationshipAnnouncements) =>
      new DeclineAdvisorRequest(store, announcements),
  },
  {
    provide: RevokeAdvisorAccess,
    inject: [ADVISOR_RELATIONSHIP_STORE, RELATIONSHIP_ANNOUNCEMENTS],
    useFactory: (store: AdvisorRelationshipStore, announcements: RelationshipAnnouncements) =>
      new RevokeAdvisorAccess(store, announcements),
  },
  {
    provide: EndEngagement,
    inject: [ADVISOR_RELATIONSHIP_STORE, RELATIONSHIP_ANNOUNCEMENTS],
    useFactory: (store: AdvisorRelationshipStore, announcements: RelationshipAnnouncements) =>
      new EndEngagement(store, announcements),
  },
  {
    provide: RequestAdvisorAccess,
    inject: [
      ORGANIZATION_STORE,
      ADVISOR_CLIENT_DIRECTORY,
      ADVISOR_REQUEST_STORE,
      ADVISOR_REQUEST_THROTTLE,
      ENTITLEMENT_PORT,
      ACCESS_CODE_STORE,
      RELATIONSHIP_ANNOUNCEMENTS,
      CLOCK,
    ],
    useFactory: (
      organizations: OrganizationStore,
      directory: AdvisorClientDirectory,
      store: AdvisorRequestStore,
      throttle: AdvisorRequestThrottle,
      entitlements: EntitlementPort,
      codes: AccessCodeStore,
      announcements: RelationshipAnnouncements,
      now: Clock,
    ) => new RequestAdvisorAccess(organizations, directory, store, throttle, entitlements, codes, announcements, now),
  },
  {
    provide: ListFirmClients,
    inject: [ORGANIZATION_STORE, ADVISOR_RELATIONSHIP_STORE],
    useFactory: (organizations: OrganizationStore, relationships: AdvisorRelationshipStore) =>
      new ListFirmClients(organizations, relationships),
  },
  {
    provide: ListStaffScopes,
    inject: [ORGANIZATION_STORE, ADVISOR_STAFF_SCOPE_STORE],
    useFactory: (organizations: OrganizationStore, scopes: AdvisorStaffScopeStore) =>
      new ListStaffScopes(organizations, scopes),
  },
  {
    provide: ReadStaffScope,
    inject: [ORGANIZATION_STORE, ADVISOR_STAFF_SCOPE_STORE],
    useFactory: (organizations: OrganizationStore, scopes: AdvisorStaffScopeStore) =>
      new ReadStaffScope(organizations, scopes),
  },
  {
    provide: SetStaffScope,
    inject: [ORGANIZATION_STORE, ADVISOR_STAFF_SCOPE_STORE, ADVISOR_RELATIONSHIP_STORE],
    useFactory: (
      organizations: OrganizationStore,
      scopes: AdvisorStaffScopeStore,
      relationships: AdvisorRelationshipStore,
    ) => new SetStaffScope(organizations, scopes, relationships),
  },
  {
    provide: ReadRoster,
    inject: [
      ORGANIZATION_STORE,
      ADVISOR_RELATIONSHIP_STORE,
      ADVISOR_REQUEST_STORE,
      ENTITLEMENT_PORT,
      ORGANIZATION_PLANS,
      CLIENT_WORK,
      CLIENT_READS,
      CLOCK,
    ],
    useFactory: (
      organizations: OrganizationStore,
      relationships: AdvisorRelationshipStore,
      requests: AdvisorRequestStore,
      entitlements: EntitlementPort,
      plans: OrganizationPlans,
      clientWork: ClientWork,
      clientReads: ClientReads,
      now: Clock,
    ) => new ReadRoster(organizations, relationships, requests, entitlements, plans, clientWork, clientReads, now),
  },
  {
    provide: ReadBoard,
    inject: [ORGANIZATION_STORE, ADVISOR_RELATIONSHIP_STORE, CLIENT_WORK, CLIENT_READS, CLOCK],
    useFactory: (
      organizations: OrganizationStore,
      relationships: AdvisorRelationshipStore,
      clientWork: ClientWork,
      clientReads: ClientReads,
      now: Clock,
    ) => new ReadBoard(organizations, relationships, clientWork, clientReads, now),
  },
  {
    provide: ExportBoard,
    inject: [ReadBoard, BOARD_WORKBOOK_WRITER],
    useFactory: (board: ReadBoard, writer: BoardWorkbookWriter) => new ExportBoard(board, writer),
  },
];

const workerProviders: Provider[] = [
  { provide: RELATIONSHIP_EXPIRY_DIRECTORY, useClass: RelationshipExpiryDirectoryRepository },
  { provide: RELATIONSHIP_NOTICE_PARTIES, useClass: RelationshipNoticePartiesRepository },
  { provide: TENANT_WORK, useClass: WorkerTenantWork },
  {
    provide: ExpireRelationships,
    inject: [RELATIONSHIP_EXPIRY_DIRECTORY, NOTIFICATION_CADENCES],
    useFactory: (directory: RelationshipExpiryDirectory, cadences: NotificationCadences) =>
      new ExpireRelationships(directory, cadences),
  },
  {
    provide: NotifyRelationshipChange,
    inject: [TENANT_WORK, RELATIONSHIP_NOTICE_PARTIES, NOTIFICATION_PORT],
    useFactory: (tenantWork: TenantWork, parties: RelationshipNoticeParties, notifications: NotificationPort) =>
      new NotifyRelationshipChange(tenantWork, parties, notifications),
  },
  RelationshipExpiryHandler,
  RelationshipChangedHandler,
];

@Module({
  imports: mode === APP_MODE.WORKER ? [NotificationModule] : [BoardWorkbookModule],
  controllers:
    mode === APP_MODE.WORKER
      ? []
      : [AdvisorAccessController, AdvisorClientsController, AdvisorStaffController, AdvisorWorkspaceController],
  providers: mode === APP_MODE.WORKER ? workerProviders : httpProviders,
})
export class AdvisorModule {}
