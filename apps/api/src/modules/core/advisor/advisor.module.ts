import { Module, type Provider } from '@nestjs/common';
import configuration, { APP_MODE } from '@api/config/configuration';
import { CLOCK, type Clock } from '@api/contracts/clock.port';
import { ENTITLEMENT_PORT, type EntitlementPort } from '@api/contracts/entitlement.port';
import { AdvisorClientDirectoryRepository } from '@api/infrastructure/persistence/core/advisor-client-directory.repository';
import { AdvisorRelationshipStoreRepository } from '@api/infrastructure/persistence/core/advisor-relationship-store.repository';
import { AdvisorRequestStoreRepository } from '@api/infrastructure/persistence/core/advisor-request-store.repository';
import { AdvisorStaffScopeStoreRepository } from '@api/infrastructure/persistence/core/advisor-staff-scope-store.repository';
import { OrganizationStoreRepository } from '@api/infrastructure/persistence/core/organization-store.repository';
import { RelationshipExpiryDirectoryRepository } from '@api/infrastructure/persistence/core/relationship-expiry-directory.repository';
import { ReportingEntityStoreRepository } from '@api/infrastructure/persistence/core/reporting-entity-store.repository';
import {
  REPORTING_ENTITY_STORE,
  type ReportingEntityStore,
} from '@api/modules/core/entity/interfaces/reporting-entity-store.interface';
import {
  ORGANIZATION_STORE,
  type OrganizationStore,
} from '@api/modules/core/organization/interfaces/organization-store.interface';
import { RelationshipExpiryHandler } from './consumers/relationship-expiry.handler';
import { AdvisorAccessController } from './controllers/advisor-access.controller';
import { AdvisorClientsController } from './controllers/advisor-clients.controller';
import { AdvisorStaffController } from './controllers/advisor-staff.controller';
import { ADVISOR_CLIENT_DIRECTORY, type AdvisorClientDirectory } from './interfaces/advisor-client-directory.interface';
import {
  ADVISOR_RELATIONSHIP_STORE,
  type AdvisorRelationshipStore,
} from './interfaces/advisor-relationship-store.interface';
import { ADVISOR_REQUEST_STORE, type AdvisorRequestStore } from './interfaces/advisor-request-store.interface';
import { ADVISOR_REQUEST_THROTTLE, type AdvisorRequestThrottle } from './interfaces/advisor-request-throttle.interface';
import { ADVISOR_STAFF_SCOPE_STORE, type AdvisorStaffScopeStore } from './interfaces/advisor-staff-scope-store.interface';
import {
  RELATIONSHIP_EXPIRY_DIRECTORY,
  type RelationshipExpiryDirectory,
} from './interfaces/relationship-expiry-directory.interface';
import { AdvisorAccessService } from './services/advisor-access.service';
import { AdvisorFirmService } from './services/advisor-firm.service';
import { AdvisorRequestThrottleService } from './services/advisor-request-throttle.service';
import { DeclineAdvisorRequest } from './use-cases/decline-advisor-request.use-case';
import { EndEngagement } from './use-cases/end-engagement.use-case';
import { ExpireRelationships } from './use-cases/expire-relationships.use-case';
import { GrantAdvisorAccess } from './use-cases/grant-advisor-access.use-case';
import { ListFirmClients } from './use-cases/list-firm-clients.use-case';
import { ListStaffScopes } from './use-cases/list-staff-scopes.use-case';
import { ReadStaffScope } from './use-cases/read-staff-scope.use-case';
import { RequestAdvisorAccess } from './use-cases/request-advisor-access.use-case';
import { RevokeAdvisorAccess } from './use-cases/revoke-advisor-access.use-case';
import { SetStaffScope } from './use-cases/set-staff-scope.use-case';

/**
 * `core/advisor` — FR-190 … FR-197, FR-203 (task 116)
 *
 * The advisor firm's relationship to its clients on FR-14's typed edge: the request, the client's grant, decline and
 * revocation, the firm's ending, the staff's client scopes, and the night's expiry. Entry into a client is 117's, the
 * roster and board 118's, the client's screens 119's.
 *
 * Boundary: `modules/core/**` and `modules/billing/**` may not import each other. The client quota is asked through
 * `ENTITLEMENT_PORT`, which is global.
 *
 * **It re-provides the organization's and the entity's stores**, `PeriodModule`'s pattern for the same reason:
 * stateless adapters over the request transaction, and importing their modules would bring routes this one never calls.
 *
 * **Providers are split by entrypoint**: the request tier holds the routes; the worker holds the expiry job alone.
 */
const { mode } = configuration();

const httpProviders: Provider[] = [
  AdvisorAccessService,
  AdvisorFirmService,
  { provide: ADVISOR_RELATIONSHIP_STORE, useClass: AdvisorRelationshipStoreRepository },
  { provide: ADVISOR_REQUEST_STORE, useClass: AdvisorRequestStoreRepository },
  { provide: ADVISOR_CLIENT_DIRECTORY, useClass: AdvisorClientDirectoryRepository },
  { provide: ADVISOR_STAFF_SCOPE_STORE, useClass: AdvisorStaffScopeStoreRepository },
  { provide: ADVISOR_REQUEST_THROTTLE, useClass: AdvisorRequestThrottleService },
  { provide: ORGANIZATION_STORE, useClass: OrganizationStoreRepository },
  { provide: REPORTING_ENTITY_STORE, useClass: ReportingEntityStoreRepository },
  { provide: CLOCK, useValue: () => new Date() },
  {
    provide: GrantAdvisorAccess,
    inject: [ADVISOR_RELATIONSHIP_STORE, REPORTING_ENTITY_STORE, ORGANIZATION_STORE, CLOCK],
    useFactory: (
      store: AdvisorRelationshipStore,
      entities: ReportingEntityStore,
      organizations: OrganizationStore,
      now: Clock,
    ) => new GrantAdvisorAccess(store, entities, organizations, now),
  },
  {
    provide: DeclineAdvisorRequest,
    inject: [ADVISOR_RELATIONSHIP_STORE],
    useFactory: (store: AdvisorRelationshipStore) => new DeclineAdvisorRequest(store),
  },
  {
    provide: RevokeAdvisorAccess,
    inject: [ADVISOR_RELATIONSHIP_STORE],
    useFactory: (store: AdvisorRelationshipStore) => new RevokeAdvisorAccess(store),
  },
  {
    provide: EndEngagement,
    inject: [ADVISOR_RELATIONSHIP_STORE],
    useFactory: (store: AdvisorRelationshipStore) => new EndEngagement(store),
  },
  {
    provide: RequestAdvisorAccess,
    inject: [
      ORGANIZATION_STORE,
      ADVISOR_CLIENT_DIRECTORY,
      ADVISOR_REQUEST_STORE,
      ADVISOR_REQUEST_THROTTLE,
      ENTITLEMENT_PORT,
      CLOCK,
    ],
    useFactory: (
      organizations: OrganizationStore,
      directory: AdvisorClientDirectory,
      store: AdvisorRequestStore,
      throttle: AdvisorRequestThrottle,
      entitlements: EntitlementPort,
      now: Clock,
    ) => new RequestAdvisorAccess(organizations, directory, store, throttle, entitlements, now),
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
];

const workerProviders: Provider[] = [
  { provide: RELATIONSHIP_EXPIRY_DIRECTORY, useClass: RelationshipExpiryDirectoryRepository },
  {
    provide: ExpireRelationships,
    inject: [RELATIONSHIP_EXPIRY_DIRECTORY],
    useFactory: (directory: RelationshipExpiryDirectory) => new ExpireRelationships(directory),
  },
  RelationshipExpiryHandler,
];

@Module({
  controllers:
    mode === APP_MODE.WORKER ? [] : [AdvisorAccessController, AdvisorClientsController, AdvisorStaffController],
  providers: mode === APP_MODE.WORKER ? workerProviders : httpProviders,
})
export class AdvisorModule {}
