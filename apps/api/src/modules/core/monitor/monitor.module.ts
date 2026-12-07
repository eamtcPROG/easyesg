import { Module, type Provider } from '@nestjs/common';
import configuration, { APP_MODE } from '@api/config/configuration';
import { CLOCK, type Clock } from '@api/contracts/clock.port';
import { AdvisorClientDirectoryRepository } from '@api/infrastructure/persistence/core/advisor-client-directory.repository';
import { MonitorInvitationsRepository } from '@api/infrastructure/persistence/core/monitor-invitations.repository';
import { MonitorRelationshipStoreRepository } from '@api/infrastructure/persistence/core/monitor-relationship-store.repository';
import { MonitorRequestStoreRepository } from '@api/infrastructure/persistence/core/monitor-request-store.repository';
import { OfficerLimitStoreRepository } from '@api/infrastructure/persistence/core/officer-limit-store.repository';
import { OrganizationStoreRepository } from '@api/infrastructure/persistence/core/organization-store.repository';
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
import { MONITOR_INVITATIONS, type MonitorInvitations } from './interfaces/monitor-invitations.interface';
import {
  MONITOR_RELATIONSHIP_STORE,
  type MonitorRelationshipStore,
} from './interfaces/monitor-relationship-store.interface';
import { MONITOR_REQUEST_LIMITS, type MonitorRequestLimits } from './interfaces/monitor-request-limits.interface';
import { MONITOR_REQUEST_STORE, type MonitorRequestStore } from './interfaces/monitor-request-store.interface';
import { OFFICER_LIMIT_STORE, type OfficerLimitStore } from './interfaces/officer-limit-store.interface';
import { MonitorRequestLimitsService } from './services/monitor-request-limits.service';
import { MonitorService } from './services/monitor.service';
import { EndMonitorRelationship } from './use-cases/end-monitor-relationship.use-case';
import { ListOfficerLimits } from './use-cases/list-officer-limits.use-case';
import { ReadMonitorRoster } from './use-cases/read-monitor-roster.use-case';
import { RequestMonitorAccess } from './use-cases/request-monitor-access.use-case';
import { SetOfficerLimit } from './use-cases/set-officer-limit.use-case';

/**
 * The monitoring organization's side (task 245; FR-213 … FR-217; `architecture.md` §12.5.6's task-245 row): its
 * clients and its officers' limits on the request tier, and on the worker the invitation to register. The client's half
 * — the grant, decline and revocation — is task 246's.
 *
 * **Whom an address names is the advisor's directory**, registered here rather than exported from there: one adapter,
 * read by two contexts' requests, with nothing of either's in it.
 */
const { mode } = configuration();

const httpProviders: Provider[] = [
  MonitorService,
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
  controllers: mode === APP_MODE.WORKER ? [] : [MonitorClientsController, MonitorOfficersController],
  providers: mode === APP_MODE.WORKER ? [ClientInvitationHandler] : httpProviders,
})
export class MonitorModule {}
