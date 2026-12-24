import type { ContentConsole, ContentItem } from '@easyesg/contracts';
import { useCallback, useState } from 'react';
import { useTranslations } from 'use-intl';
import type { SearchChange } from '~/shared/search-change';
import {
  CONTENT_PANEL,
  itemAddress,
  itemRefOf,
  sameItem,
  type ContentConsoleSearch,
} from '../../../tools/content-console-search';
import { ContentEditor } from '../editor/content-editor';
import { ContentList } from '../list/content-list';
import { ContentPage } from '../page/content-page';
import { PublishDialog } from '../publish/publish-dialog';
import { ContentStarts } from './content-starts';

/**
 * A-03's first view (tasks 67.5, 294): the items, with what starts a new one and the publication above the tabs — and,
 * over them, the open item's editor or the publication dialogue, each at its address (UX-4).
 */
export function ContentItems({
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
  const t = useTranslations('platform.content');
  // The publication's result, announced on the board once the dialogue closes — this screen's one notice.
  const [published, setPublished] = useState(false);

  const open = itemRefOf(search.item);
  const item = open === null ? null : (view.items.find((candidate) => sameItem({ item: open, candidate })) ?? null);
  const close = () => onSearchChange(() => ({}));
  // Stable, because the list is memoized on it — and `reactCompiler` is off (AD-9).
  const openItem = useCallback(
    (entry: ContentItem) => onSearchChange(() => ({ item: itemAddress(entry) })),
    [onSearchChange],
  );

  return (
    <ContentPage
      search={search}
      canPublish={canPublish}
      starts={
        <ContentStarts
          canPublish={canPublish}
          onCreate={(kind) => onSearchChange(() => ({ create: kind }))}
          onPublish={() => {
            setPublished(false);
            onSearchChange(() => ({ panel: CONTENT_PANEL.PUBLISH }));
          }}
        />
      }
    >
      {published ? (
        <p role="status" className="t-body">
          {t('published')}
        </p>
      ) : null}

      <ContentList items={view.items} onOpen={openItem} />

      {open !== null || search.create !== undefined ? (
        <ContentEditor
          // Keyed by the item, so another item starts from its own draft — and a new item keeps its editor, and the
          // first save's announcement, as its address arrives.
          key={search.create === undefined ? search.item : 'new'}
          item={item}
          createKind={open === null ? (search.create ?? null) : null}
          canPublish={canPublish}
          onCreated={(created) => onSearchChange(({ create }) => ({ create, item: itemAddress(created) }))}
          onClose={close}
        />
      ) : null}
      {search.panel === CONTENT_PANEL.PUBLISH && canPublish ? (
        <PublishDialog
          items={view.items}
          onPublished={() => {
            setPublished(true);
            close();
          }}
          onClose={close}
        />
      ) : null}
    </ContentPage>
  );
}
