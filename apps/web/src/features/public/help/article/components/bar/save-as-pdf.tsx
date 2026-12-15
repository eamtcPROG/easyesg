'use client';

import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { useHydrated } from '@/client/hydration/use-hydrated';
import { ARTICLE_ID } from '../shared/article-anchors';
import { HELP_ARTICLE_MESSAGES } from '../shared/help-article-messages';

/**
 * S-33's *Save as PDF* (task 229; artboard 03; `architecture.md` §12.5.6's task-229 row (4)) — **the browser's print**,
 * over the article's print stylesheet, so no file is made on the server and the reader chooses *Save as PDF* in the
 * dialogue the browser opens. Before any print, this one or the browser's own, every disclosed section is opened, so a
 * printed article holds what a reader could open (UX-17), and those it opened are closed again after.
 *
 * Disabled until hydrated, as a credential form's submit is (task 153): before then the press has no handler.
 */
export function SaveAsPdf() {
  const t = useTranslations(HELP_ARTICLE_MESSAGES);
  const hydrated = useHydrated();

  useEffect(() => {
    const opened: HTMLDetailsElement[] = [];
    const openAll = () => {
      for (const details of document.querySelectorAll<HTMLDetailsElement>(`#${ARTICLE_ID} details:not([open])`)) {
        details.open = true;
        opened.push(details);
      }
    };
    const closeOpened = () => {
      for (const details of opened.splice(0)) details.open = false;
    };
    window.addEventListener('beforeprint', openAll);
    window.addEventListener('afterprint', closeOpened);
    return () => {
      window.removeEventListener('beforeprint', openAll);
      window.removeEventListener('afterprint', closeOpened);
    };
  }, []);

  return (
    <Button variant={BUTTON_VARIANT.SUBTLE} type="button" disabled={!hydrated} onClick={() => window.print()}>
      {t('savePdf')}
    </Button>
  );
}
