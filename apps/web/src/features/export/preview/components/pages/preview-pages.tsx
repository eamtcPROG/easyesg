'use client';

import { DocumentPages, type DocumentPageGroup } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { omissionCount, type OmissionCount } from '../../tools/omission-count';
import { PREVIEW_FRAME, PREVIEW_PAGE, isPreviewPage } from '../../tools/preview';
import { PREVIEW_MESSAGES } from '../shared/preview-messages';
import { PREVIEW_PAGE_ICON } from './preview-page-icon';
import { useCurrentPage } from './use-current-page';
import { useFramedDocument } from './use-framed-document';

/**
 * S-10's page list as the reader uses it (task 291): the pages the section resolved, with what only the loaded document
 * can say — which of them is on screen, and how much its *Omissions and findings* page holds. **A Client Component for
 * those two alone**: the list is links into the frame that work before it is interactive, and it gains no words of its
 * own but the count's.
 *
 * **Only *Omissions and findings* carries a count** (the project owner, 22 Dec 2026): it is the page a reader is asked to
 * act on before exporting. None is drawn until the document has loaded, nor where it states nothing omitted and nothing
 * unresolved.
 *
 * **The marked page is kept in the list's own view**: a report of both modules lists more pages than a laptop's height
 * holds, and a mark scrolled out of sight tells nobody where they are.
 */
export function PreviewPages({
  document,
  groups,
}: {
  /** The document's address. */
  readonly document: string;
  readonly groups: readonly DocumentPageGroup[];
}) {
  const t = useTranslations(PREVIEW_MESSAGES);
  const framed = useFramedDocument();
  const { current, open } = useCurrentPage(framed);
  const list = useRef<HTMLElement>(null);
  const count = omissionCount(framed?.getElementById(PREVIEW_PAGE.OMISSIONS) ?? null);

  useEffect(() => {
    list.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [current]);

  const counted = ({ omitted, unresolved }: OmissionCount) => {
    const number = omitted + (unresolved ?? 0);
    if (number === 0) return undefined;
    return {
      number,
      name: unresolved === null ? t('omissions.notChecked', { omitted }) : t('omissions.found', { omitted, unresolved }),
    };
  };

  return (
    <DocumentPages
      ref={list}
      label={t('pages')}
      document={document}
      frame={PREVIEW_FRAME}
      current={current}
      onOpen={open}
      groups={groups.map((group) => ({
        ...group,
        pages: group.pages.map((page) => {
          if (!isPreviewPage(page.id)) return page;
          const Icon = PREVIEW_PAGE_ICON[page.id];
          return {
            ...page,
            icon: <Icon />,
            count: page.id === PREVIEW_PAGE.OMISSIONS && count !== null ? counted(count) : undefined,
          };
        }),
      }))}
    />
  );
}
