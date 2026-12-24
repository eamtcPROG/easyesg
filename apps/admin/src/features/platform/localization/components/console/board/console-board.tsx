import type { ContentConsole } from '@easyesg/contracts';
import type { SearchChange } from '~/shared/search-change';
import { CONTENT_VIEW, contentViewOf, type ContentConsoleSearch } from '../../../tools/content-console-search';
import { ContentItems } from '../items/content-items';
import { LocaleRegistration } from '../locales/locale-registration';
import { ContentPage } from '../page/content-page';
import { FallbackQueue } from '../queue/fallback-queue';

/**
 * A-03's open view, ready (tasks 67.5, 294; `design_spec.md` §5.2 A-03): the items with what opens over them, FR-64's
 * queue, or the locale registration. **The registration is drawn only for an operator whose roles may publish** (task
 * 67.13) — presentation; the api judges every write.
 */
export function ConsoleBoard({
  view,
  search,
  canPublish,
  onSearchChange,
}: {
  readonly view: ContentConsole;
  readonly search: ContentConsoleSearch;
  readonly canPublish: boolean;
  readonly onSearchChange: SearchChange<ContentConsoleSearch>;
}) {
  switch (contentViewOf({ search, canPublish })) {
    case CONTENT_VIEW.ITEMS:
      return <ContentItems view={view} search={search} canPublish={canPublish} onSearchChange={onSearchChange} />;
    case CONTENT_VIEW.FALLBACK:
      return (
        <ContentPage search={search} canPublish={canPublish}>
          <FallbackQueue entries={view.fallbacks} />
        </ContentPage>
      );
    case CONTENT_VIEW.LOCALES:
      return (
        <ContentPage search={search} canPublish={canPublish}>
          <LocaleRegistration
            key={view.registration.revision}
            revision={view.registration.revision}
            codes={view.registration.codes}
          />
        </ContentPage>
      );
  }
}
