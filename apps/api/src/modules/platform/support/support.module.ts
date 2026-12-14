import { Module, type Provider } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import configuration, { APP_MODE, type AppConfig } from '@api/config/configuration';
import { CLOCK, type Clock } from '@api/contracts/clock.port';
import { MALWARE_SCANNER, type MalwareScanner } from '@api/contracts/malware-scanner.port';
import { METERING_STREAM, type MeteringStream } from '@api/contracts/metering.port';
import {
  OBJECT_READER,
  OBJECT_REMOVAL,
  OBJECT_STORAGE,
  type ObjectReader,
  type ObjectRemoval,
  type ObjectStorage,
} from '@api/contracts/object-storage.port';
import { REPORT_CONTEXTS, type ReportContexts } from '@api/contracts/report-context.port';
import { TAXONOMY_REGISTRY, type TaxonomyRegistry } from '@api/contracts/taxonomy-registry.port';
import { CalculatorModule } from '@api/modules/core/calculator/calculator.module';
import { MeteringModule } from '@api/modules/platform/metering/metering.module';
import { TaxonomyModule } from '@api/modules/platform/taxonomy/taxonomy.module';
import { SUPPORT_ACCESS_GRANTS, type SupportAccessGrants } from '@api/contracts/support-access-grants.port';
import { SUPPORT_TICKETS } from '@api/contracts/support-tickets.port';
import { HmacAttachmentLinks } from '@api/infrastructure/adapters/attachment-link/hmac-attachment-links';
import { MalwareScannerModule } from '@api/infrastructure/adapters/malware-scanner/malware-scanner.module';
import { ObjectStorageModule } from '@api/infrastructure/adapters/object-storage/object-storage.module';
import { AdminReadOnly } from '@api/infrastructure/persistence/admin-readonly';
import { DataSubjectRequestStoreRepository } from '@api/infrastructure/persistence/platform/data-subject-request-store.repository';
import { MemberDataRepository } from '@api/infrastructure/persistence/platform/member-data.repository';
import { RequesterHoldingsRepository } from '@api/infrastructure/persistence/platform/requester-holdings.repository';
import { SupportAccessGrantsRepository } from '@api/infrastructure/persistence/platform/support-access-grants.repository';
import { SupportRequestStoreRepository } from '@api/infrastructure/persistence/platform/support-request-store.repository';
import { NotificationModule } from '@api/modules/platform/notification/notification.module';
import { ForgetErasedJobsHandler } from './consumers/forget-erased-jobs.handler';
import { ScanSupportAttachmentsHandler } from './consumers/scan-support-attachments.handler';
import { SupportRequestCopyHandler } from './consumers/support-request-copy.handler';
import { SupportRequestEmailHandler } from './consumers/support-request-email.handler';
import { SupportRequestPurgeHandler } from './consumers/support-request-purge.handler';
import { PlatformStatusController } from './controllers/platform-status.controller';
import { SupportAttachmentsController } from './controllers/support-attachments.controller';
import { AccountSupportRequestsController } from './controllers/account-support-requests.controller';
import { SupportChannelController } from './controllers/support-channel.controller';
import { SupportRequestsController } from './controllers/support-requests.controller';
import { ATTACHMENT_LINKS, type AttachmentLinks } from './interfaces/attachment-links.interface';
import {
  DATA_SUBJECT_REQUEST_STORE,
  type DataSubjectRequestStore,
} from './interfaces/data-subject-request-store.interface';
import { MEMBER_DATA, type MemberDataReader } from './interfaces/member-data.interface';
import { REQUESTER_HOLDINGS, type RequesterHoldingsReader } from './interfaces/requester-holdings.interface';
import { SUPPORT_CHANNEL_READER, type SupportChannelReader } from './interfaces/support-channel-reader.interface';
import { SUPPORT_REQUEST_STORE, type SupportRequestStore } from './interfaces/support-request-store.interface';
import { AccountSupportRequestsService } from './services/account-support-requests.service';
import { DataSubjectRequestConsoleService } from './services/data-subject-request-console.service';
import { MedianReplyService } from './services/median-reply.service';
import { PlatformStatusService } from './services/platform-status.service';
import { SupportAttachmentService } from './services/support-attachment.service';
import { SupportChannelService } from './services/support-channel.service';
import { SupportRequestConsoleService } from './services/support-request-console.service';
import { SupportRequestService } from './services/support-request.service';
import { SupportTicketsService } from './services/support-tickets.service';
import { EraseRequester } from './use-cases/erase-requester.use-case';
import { ExportMemberData } from './use-cases/export-member-data.use-case';
import { ListAccountSupportRequests } from './use-cases/list-account-support-requests.use-case';
import { ListConsoleSupportRequests } from './use-cases/list-console-support-requests.use-case';
import { ListDataSubjectRequests } from './use-cases/list-data-subject-requests.use-case';
import { MarkSupportRequest } from './use-cases/mark-support-request.use-case';
import { PreviewRequesterErasure } from './use-cases/preview-requester-erasure.use-case';
import { PurgeSupportRequests } from './use-cases/purge-support-requests.use-case';
import { RecordDataSubjectRequest } from './use-cases/record-data-subject-request.use-case';
import { ReadMedianReply } from './use-cases/read-median-reply.use-case';
import { ReadSupportAttachment } from './use-cases/read-support-attachment.use-case';
import { ScanSupportAttachments } from './use-cases/scan-support-attachments.use-case';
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
 *
 * **A member's files** (task 237; §12.5.6's task-237 row): the request tier stores them and serves support's link to
 * one, the worker scans them, signs the links in support's mail and deletes them with the purge — so both modes hold
 * object storage and the link's key, and the worker alone the scanner.
 *
 * **A request's status** (task 239; §12.5.6's task-239 row): the request tier lists a member's earlier requests, serves
 * the median reply time with the channel, and lends A-22's list and mark to the admin realm through
 * `SupportRequestConsoleService`, as `platform/content` lends A-23's.
 *
 * **The record of a data-subject request** (task 196; §12.5.6's task-196 row): here because such a request arrives by this
 * module's channel and the record reads its ticket. The request tier writes and lists it for the admin realm through
 * `DataSubjectRequestConsoleService`; the worker cuts it at six years with the other append-only stores, so this
 * module's worker half holds nothing of it.
 *
 * **And the erasure one may ask for** (task 197; §12.5.6's task-197 row): the request tier reads what is held through the
 * logged cross-tenant role — `AdminReadOnly`, provided here as `platform/content` provides it — and has the database
 * erase the ticket's sender; the worker forgets the queue's jobs that carried a mail to them.
 *
 * **Or the copy one may ask for** (task 198; §12.5.6's task-198 row): the request tier reads the sender's own data through
 * that same role and answers it as a file, kept nowhere, with the request's record.
 */
const { mode } = configuration();

const shared: Provider[] = [
  { provide: CLOCK, useValue: (() => new Date()) as Clock },
  { provide: SUPPORT_REQUEST_STORE, useClass: SupportRequestStoreRepository },
  SupportChannelService,
  { provide: SUPPORT_CHANNEL_READER, useExisting: SupportChannelService },
  {
    provide: ATTACHMENT_LINKS,
    inject: [ConfigService],
    useFactory: (config: ConfigService<AppConfig, true>) => {
      const key = config.get('support', { infer: true }).attachmentSigningKey;
      // Refused at boot, as every signing key is: a link no key can sign is a mail support cannot open.
      if (key === undefined || key === '') throw new Error('Support’s links to a request’s files require ATTACHMENT_SIGNING_KEY.');
      return new HmacAttachmentLinks(key);
    },
  },
];

const httpProviders: Provider[] = [
  ...shared,
  // Task 233: S-32's *Platform status*, read with no session — the request tier's alone, since the worker reports nothing.
  PlatformStatusService,
  SupportRequestService,
  SupportAttachmentService,
  SupportTicketsService,
  { provide: SUPPORT_TICKETS, useExisting: SupportTicketsService },
  // Task 238: the grant a member gives with a request is the log's row, written here on the request's own transaction —
  // provided by this module because `platform/support-access` imports this one, and the reverse would be a cycle.
  { provide: SUPPORT_ACCESS_GRANTS, useClass: SupportAccessGrantsRepository },
  {
    provide: SubmitSupportRequest,
    inject: [
      SUPPORT_REQUEST_STORE,
      SUPPORT_CHANNEL_READER,
      CLOCK,
      TAXONOMY_REGISTRY,
      METERING_STREAM,
      REPORT_CONTEXTS,
      OBJECT_STORAGE,
      OBJECT_REMOVAL,
      SUPPORT_ACCESS_GRANTS,
    ],
    useFactory: (
      store: SupportRequestStore,
      channel: SupportChannelReader,
      now: Clock,
      taxonomy: TaxonomyRegistry,
      metering: MeteringStream,
      reports: ReportContexts,
      storage: ObjectStorage,
      removal: ObjectRemoval,
      grants: SupportAccessGrants,
    ) =>
      new SubmitSupportRequest(
        store,
        channel,
        now,
        taxonomy,
        metering,
        reports,
        { put: (input) => storage.put(input), remove: (input) => removal.remove(input) },
        randomUUID,
        grants,
      ),
  },
  // Task 239: a request's status — a member's earlier requests, A-22's list and mark, and S-34's median reply time.
  AccountSupportRequestsService,
  SupportRequestConsoleService,
  MedianReplyService,
  {
    provide: ListAccountSupportRequests,
    inject: [SUPPORT_REQUEST_STORE],
    useFactory: (store: SupportRequestStore) => new ListAccountSupportRequests(store),
  },
  {
    provide: ListConsoleSupportRequests,
    inject: [SUPPORT_REQUEST_STORE],
    useFactory: (store: SupportRequestStore) => new ListConsoleSupportRequests(store),
  },
  {
    provide: MarkSupportRequest,
    inject: [SUPPORT_REQUEST_STORE],
    useFactory: (store: SupportRequestStore) => new MarkSupportRequest(store),
  },
  {
    provide: ReadMedianReply,
    inject: [SUPPORT_REQUEST_STORE],
    useFactory: (store: SupportRequestStore) => new ReadMedianReply(store),
  },
  // Task 196: A-22's second view, the record of data-subject requests.
  DataSubjectRequestConsoleService,
  { provide: DATA_SUBJECT_REQUEST_STORE, useClass: DataSubjectRequestStoreRepository },
  {
    provide: ListDataSubjectRequests,
    inject: [DATA_SUBJECT_REQUEST_STORE],
    useFactory: (store: DataSubjectRequestStore) => new ListDataSubjectRequests(store),
  },
  {
    provide: RecordDataSubjectRequest,
    inject: [DATA_SUBJECT_REQUEST_STORE, CLOCK],
    useFactory: (store: DataSubjectRequestStore, now: Clock) => new RecordDataSubjectRequest(store, now),
  },
  // Task 197: the erasure a data-subject request may ask for.
  AdminReadOnly,
  { provide: REQUESTER_HOLDINGS, useClass: RequesterHoldingsRepository },
  {
    provide: PreviewRequesterErasure,
    inject: [REQUESTER_HOLDINGS, DATA_SUBJECT_REQUEST_STORE],
    useFactory: (holdings: RequesterHoldingsReader, store: DataSubjectRequestStore) =>
      new PreviewRequesterErasure(holdings, store),
  },
  {
    provide: EraseRequester,
    inject: [REQUESTER_HOLDINGS, DATA_SUBJECT_REQUEST_STORE, CLOCK],
    useFactory: (holdings: RequesterHoldingsReader, store: DataSubjectRequestStore, now: Clock) =>
      new EraseRequester(holdings, store, now),
  },
  // Task 198: the file a portability request is answered with.
  { provide: MEMBER_DATA, useClass: MemberDataRepository },
  {
    provide: ExportMemberData,
    inject: [MEMBER_DATA, DATA_SUBJECT_REQUEST_STORE, CLOCK],
    useFactory: (members: MemberDataReader, store: DataSubjectRequestStore, now: Clock) =>
      new ExportMemberData(members, store, now),
  },
  {
    provide: ReadSupportAttachment,
    inject: [ATTACHMENT_LINKS, CLOCK, SUPPORT_REQUEST_STORE, OBJECT_READER],
    useFactory: (links: AttachmentLinks, now: Clock, store: SupportRequestStore, files: ObjectReader) =>
      new ReadSupportAttachment(links, now, store, files),
  },
];

const workerProviders: Provider[] = [
  ...shared,
  SupportRequestEmailHandler,
  SupportRequestCopyHandler,
  SupportRequestPurgeHandler,
  ScanSupportAttachmentsHandler,
  ForgetErasedJobsHandler,
  {
    provide: PurgeSupportRequests,
    inject: [SUPPORT_REQUEST_STORE, OBJECT_REMOVAL],
    useFactory: (store: SupportRequestStore, files: ObjectRemoval) => new PurgeSupportRequests(store, files),
  },
  {
    provide: ScanSupportAttachments,
    inject: [SUPPORT_REQUEST_STORE, OBJECT_READER, OBJECT_REMOVAL, MALWARE_SCANNER],
    useFactory: (store: SupportRequestStore, reader: ObjectReader, removal: ObjectRemoval, scanner: MalwareScanner) =>
      new ScanSupportAttachments(
        store,
        { get: (input) => reader.get(input), remove: (input) => removal.remove(input) },
        scanner,
      ),
  },
];

@Module({
  // The request tier checks a named module against the registered taxonomy and meters a member's request (task 69.5),
  // and reads the report a member names through `CalculatorModule`'s `REPORT_CONTEXTS` (task 236).
  imports:
    mode === APP_MODE.WORKER
      ? [NotificationModule, ObjectStorageModule, MalwareScannerModule]
      : [TaxonomyModule, MeteringModule, CalculatorModule, ObjectStorageModule],
  controllers:
    mode === APP_MODE.WORKER
      ? []
      : [
          SupportChannelController,
          SupportRequestsController,
          AccountSupportRequestsController,
          SupportAttachmentsController,
          PlatformStatusController,
        ],
  providers: mode === APP_MODE.WORKER ? workerProviders : httpProviders,
  // A-22's two services, for the admin realm's controllers (tasks 239, 196).
  exports:
    mode === APP_MODE.WORKER ? [] : [SUPPORT_TICKETS, SupportRequestConsoleService, DataSubjectRequestConsoleService],
})
export class SupportModule {}
