import { Module, type Provider } from '@nestjs/common';
import configuration, { APP_MODE } from '@api/config/configuration';
import { CLOCK, type Clock } from '@api/contracts/clock.port';
import { METERING_STREAM, type MeteringStream } from '@api/contracts/metering.port';
import { REPORT_CONTEXTS, type ReportContexts } from '@api/contracts/report-context.port';
import { TAXONOMY_REGISTRY, type TaxonomyRegistry } from '@api/contracts/taxonomy-registry.port';
import { CalculatorModule } from '@api/modules/core/calculator/calculator.module';
import { MeteringModule } from '@api/modules/platform/metering/metering.module';
import { TaxonomyModule } from '@api/modules/platform/taxonomy/taxonomy.module';
import { SUPPORT_TICKETS } from '@api/contracts/support-tickets.port';
import { SupportRequestStoreRepository } from '@api/infrastructure/persistence/platform/support-request-store.repository';
import { NotificationModule } from '@api/modules/platform/notification/notification.module';
import { SupportRequestCopyHandler } from './consumers/support-request-copy.handler';
import { SupportRequestEmailHandler } from './consumers/support-request-email.handler';
import { SupportRequestPurgeHandler } from './consumers/support-request-purge.handler';
import { PlatformStatusController } from './controllers/platform-status.controller';
import { SupportChannelController } from './controllers/support-channel.controller';
import { SupportRequestsController } from './controllers/support-requests.controller';
import { SUPPORT_CHANNEL_READER, type SupportChannelReader } from './interfaces/support-channel-reader.interface';
import { SUPPORT_REQUEST_STORE, type SupportRequestStore } from './interfaces/support-request-store.interface';
import { PlatformStatusService } from './services/platform-status.service';
import { SupportChannelService } from './services/support-channel.service';
import { SupportRequestService } from './services/support-request.service';
import { SupportTicketsService } from './services/support-tickets.service';
import { PurgeSupportRequests } from './use-cases/purge-support-requests.use-case';
import { SubmitSupportRequest } from './use-cases/submit-support-request.use-case';

/**
 * `platform/support` — FR-212, UC-182, the 37th module (task 77; `architecture.md` §6.7, §17.5, §12.5.6's task-77 row).
 *
 * **A reader's request to support**: recorded on the request tier with its reference and its outbox row, mailed to the
 * `support_channel` address on the worker, purged nightly after 24 months. `platform/support-access` asks whether a
 * reference is on record through `SUPPORT_TICKETS`, which this module provides on the request tier — the tier the
 * console's request runs on — so neither module imports the other.
 *
 * **Both modes, each its half**: the worker mails and purges, and holds the store and the channel for it; the request
 * tier records and answers, and since task 227 names the channel to the help centre with no session, and since task 233
 * the platform's status an operator publishes on A-24 (§12.5.6's task-233 row (2)). `NotificationModule` gives the worker `NOTIFICATION_DELIVERY`, the one mail path (AD-11).
 */
const { mode } = configuration();

const shared: Provider[] = [
  { provide: CLOCK, useValue: (() => new Date()) as Clock },
  { provide: SUPPORT_REQUEST_STORE, useClass: SupportRequestStoreRepository },
  SupportChannelService,
  { provide: SUPPORT_CHANNEL_READER, useExisting: SupportChannelService },
];

const httpProviders: Provider[] = [
  ...shared,
  // Task 233: S-32's *Platform status*, read with no session — the request tier's alone, since the worker reports nothing.
  PlatformStatusService,
  SupportRequestService,
  SupportTicketsService,
  { provide: SUPPORT_TICKETS, useExisting: SupportTicketsService },
  {
    provide: SubmitSupportRequest,
    inject: [SUPPORT_REQUEST_STORE, SUPPORT_CHANNEL_READER, CLOCK, TAXONOMY_REGISTRY, METERING_STREAM, REPORT_CONTEXTS],
    useFactory: (
      store: SupportRequestStore,
      channel: SupportChannelReader,
      now: Clock,
      taxonomy: TaxonomyRegistry,
      metering: MeteringStream,
      reports: ReportContexts,
    ) => new SubmitSupportRequest(store, channel, now, taxonomy, metering, reports),
  },
];

const workerProviders: Provider[] = [
  ...shared,
  SupportRequestEmailHandler,
  SupportRequestCopyHandler,
  SupportRequestPurgeHandler,
  {
    provide: PurgeSupportRequests,
    inject: [SUPPORT_REQUEST_STORE],
    useFactory: (store: SupportRequestStore) => new PurgeSupportRequests(store),
  },
];

@Module({
  // The request tier checks a named module against the registered taxonomy and meters a member's request (task 69.5),
  // and reads the report a member names through `CalculatorModule`'s `REPORT_CONTEXTS` (task 236).
  imports: mode === APP_MODE.WORKER ? [NotificationModule] : [TaxonomyModule, MeteringModule, CalculatorModule],
  controllers: mode === APP_MODE.WORKER ? [] : [SupportChannelController, SupportRequestsController, PlatformStatusController],
  providers: mode === APP_MODE.WORKER ? workerProviders : httpProviders,
  exports: mode === APP_MODE.WORKER ? [] : [SUPPORT_TICKETS],
})
export class SupportModule {}
