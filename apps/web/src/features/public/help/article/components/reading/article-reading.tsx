'use client';

import { useEffect, useRef } from 'react';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { countReadingAction } from '../../actions/actions';

/**
 * S-33's reading, posted once the article has loaded in a browser (task 230; `architecture.md` §12.5.6's task-230 row
 * (2)). **An effect is the whole point**: a prefetch renders the article on the server and mounts nothing, and a crawler
 * runs no script, so neither counts. Every load counts, a reload included — nothing is kept in the browser.
 *
 * Draws nothing. The ref keeps one article to one reading per mount — development's strict mode runs an effect twice —
 * while *Read next* to another article, which keeps this island mounted under a new key, counts that one.
 */
export function ArticleReading({ articleKey }: { readonly articleKey: string }) {
  const counted = useRef<string | null>(null);

  useEffect(() => {
    if (counted.current === articleKey) return;
    counted.current = articleKey;
    void answerOrUnreachable(countReadingAction({ articleKey }));
  }, [articleKey]);

  return null;
}
