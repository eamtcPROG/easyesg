import { Module, type Provider } from '@nestjs/common';
import { CLOCK, type Clock } from '@api/contracts/clock.port';
import { AdminReadOnly } from '@api/infrastructure/persistence/admin-readonly';
import { ContentConsoleStoreRepository } from '@api/infrastructure/persistence/platform/content-console-store.repository';
import { HelpReadingStoreRepository } from '@api/infrastructure/persistence/platform/help-reading-store.repository';
import { HelpSearchStoreRepository } from '@api/infrastructure/persistence/platform/help-search-store.repository';
import { HelpVoteStoreRepository } from '@api/infrastructure/persistence/platform/help-vote-store.repository';
import { SavedHelpArticleStoreRepository } from '@api/infrastructure/persistence/platform/saved-help-article-store.repository';
import {
  CONTENT_CONSOLE_STORE,
  type ContentConsoleStore,
} from './interfaces/content-console-store.interface';
import { HELP_READING_STORE } from './interfaces/help-reading-store.interface';
import { HELP_SEARCH_STORE, type HelpSearchStore } from './interfaces/help-search-store.interface';
import { HELP_VOTE_STORE } from './interfaces/help-vote-store.interface';
import { ContentConsoleService } from './services/content-console.service';
import { HelpSearchPurgeHandler } from './consumers/help-search-purge.handler';
import { ChooseHelpSearchChip } from './use-cases/choose-help-search-chip.use-case';
import { DiscardContentDraft } from './use-cases/discard-content-draft.use-case';
import { ListHelpSearches } from './use-cases/list-help-searches.use-case';
import { PurgeHelpSearches } from './use-cases/purge-help-searches.use-case';
import { RemoveHelpSearchChip } from './use-cases/remove-help-search-chip.use-case';
import { ListContentConsole } from './use-cases/list-content-console.use-case';
import { PreviewContentPublication } from './use-cases/preview-content-publication.use-case';
import { PublishContentSet } from './use-cases/publish-content-set.use-case';
import { PublishLocaleRegistration } from './use-cases/publish-locale-registration.use-case';
import { RevertContentItem } from './use-cases/revert-content-item.use-case';
import { SaveContentDraft } from './use-cases/save-content-draft.use-case';
import { SubmitContentDraft } from './use-cases/submit-content-draft.use-case';
import configuration, { APP_MODE } from '@api/config/configuration';
import { ObjectStorageModule } from '@api/infrastructure/adapters/object-storage/object-storage.module';
import { LocalizationModule } from '../localization/localization.module';
import { ContentController } from './controllers/content.controller';
import { SavedHelpArticlesController } from './controllers/saved-help-articles.controller';
import { ContentTranslationWatch } from './services/content-translation-watch.service';
import { ContentService } from './services/content.service';
import { HelpDownloads } from './services/help-downloads.service';
import { HelpReadings } from './services/help-readings.service';
import { HelpSearchConsoleService } from './services/help-search-console.service';
import { HelpSearches } from './services/help-searches.service';
import { HelpVotes } from './services/help-votes.service';
import { SavedHelpArticles } from './services/saved-help-articles.service';
import { SAVED_HELP_ARTICLE_STORE } from './interfaces/saved-help-article-store.interface';
import { PublishedContentReader } from './services/published-content-reader.service';

/**
 * `platform/content` — FR-61's read side and FR-64's runtime fallback, UC-180, UC-181 (task 76; OQ-44;
 * `architecture.md` §6.7, §17.5, §12.5.6's task-76 row).
 *
 * **A module of its own** (OQ-44, 24 Aug 2026): not `platform/configuration`, which owns the store's mechanism and
 * knows nothing of any artefact's meaning, and not `platform/localization`, which resolves committed catalogues — help
 * content is store rows published without a release, read by a caller with no session. Publishing is the store's;
 * A-03's editor is `platform/admin`'s (67.5). FR-64's queue is `platform/localization`'s (§6.6): this module reports into
 * it and tells it what is translated. Each kind's publication rule is its reader's (`configuration-kind-rules.ts`).
 *
 * **Request tier only, but for one job.** Nothing on the worker reads FR-61 content; since task 232 the worker purges
 * S-32's searches past their twelve months, the module's one worker half (`searchWorkerProviders`).
 */
const { mode } = configuration();

/**
 * A-03's editor (task 67.5; §12.5.6's task-67.5 row) — the use cases over `CONTENT_CONSOLE_STORE`, and the service the
 * admin realm's controller calls, which is why it is exported. `AdminReadOnly` is provided here for the preview's
 * organization count; it is the same door A-02 reads through, stateless, every acquisition logged.
 */
const store = (factory: (store: ContentConsoleStore) => unknown) => ({ inject: [CONTENT_CONSOLE_STORE], useFactory: factory });
const consoleProviders: Provider[] = [
  AdminReadOnly,
  { provide: CONTENT_CONSOLE_STORE, useClass: ContentConsoleStoreRepository },
  { provide: CLOCK, useValue: (() => new Date()) as Clock },
  { provide: ListContentConsole, ...store((s) => new ListContentConsole(s)) },
  { provide: SaveContentDraft, ...store((s) => new SaveContentDraft(s)) },
  { provide: SubmitContentDraft, ...store((s) => new SubmitContentDraft(s)) },
  { provide: DiscardContentDraft, ...store((s) => new DiscardContentDraft(s)) },
  { provide: PreviewContentPublication, ...store((s) => new PreviewContentPublication(s)) },
  {
    provide: PublishContentSet,
    inject: [CONTENT_CONSOLE_STORE, CLOCK],
    useFactory: (s: ContentConsoleStore, now: Clock) => new PublishContentSet(s, now),
  },
  { provide: RevertContentItem, ...store((s) => new RevertContentItem(s)) },
  { provide: PublishLocaleRegistration, ...store((s) => new PublishLocaleRegistration(s)) },
  ContentConsoleService,
];

/**
 * S-33's readings and S-32's *Asked most this month* (task 230; §12.5.6's task-230 row) — gathered in the process and
 * written on their own timer, like the translation queue — and S-33's votes (task 231), written in their own request.
 * The clock is the console's `CLOCK` below.
 */
const readingProviders: Provider[] = [
  { provide: HELP_READING_STORE, useClass: HelpReadingStoreRepository },
  HelpReadings,
  { provide: HELP_VOTE_STORE, useClass: HelpVoteStoreRepository },
  HelpVotes,
  // Task 235: the articles a person saved — the account's, read and written on the request tier alone.
  { provide: SAVED_HELP_ARTICLE_STORE, useClass: SavedHelpArticleStoreRepository },
  SavedHelpArticles,
];

/**
 * S-32's searches and A-23's chips (task 232; §12.5.6's task-232 row) — recorded and read on the request tier, the chips
 * chosen through `HelpSearchConsoleService`, which the admin realm's controller calls; purged on the worker.
 */
const searchStore: Provider = { provide: HELP_SEARCH_STORE, useClass: HelpSearchStoreRepository };
const searchUseCase = (factory: (store: HelpSearchStore) => unknown) => ({
  inject: [HELP_SEARCH_STORE],
  useFactory: factory,
});
const searchProviders: Provider[] = [
  searchStore,
  HelpSearches,
  { provide: ListHelpSearches, ...searchUseCase((s) => new ListHelpSearches(s)) },
  { provide: ChooseHelpSearchChip, ...searchUseCase((s) => new ChooseHelpSearchChip(s)) },
  { provide: RemoveHelpSearchChip, ...searchUseCase((s) => new RemoveHelpSearchChip(s)) },
  HelpSearchConsoleService,
];
const searchWorkerProviders: Provider[] = [
  searchStore,
  { provide: PurgeHelpSearches, ...searchUseCase((s) => new PurgeHelpSearches(s)) },
  HelpSearchPurgeHandler,
];

@Module({
  // Object storage for the downloads' files (task 234), read back on the request tier as the export's re-download is.
  imports: [LocalizationModule, ObjectStorageModule],
  controllers: mode === APP_MODE.WORKER ? [] : [ContentController, SavedHelpArticlesController],
  providers:
    mode === APP_MODE.WORKER
      ? searchWorkerProviders
      : [
          PublishedContentReader,
          ContentService,
          HelpDownloads,
          ContentTranslationWatch,
          ...readingProviders,
          ...searchProviders,
          ...consoleProviders,
        ],
  exports: mode === APP_MODE.WORKER ? [] : [ContentConsoleService, HelpSearchConsoleService],
})
export class ContentModule {}
