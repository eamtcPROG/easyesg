'use client';

import type { Locale } from '@easyesg/i18n';
import { useEffect, useRef } from 'react';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { recordSearchAction } from '../../actions/actions';

/**
 * S-32's search, recorded once its results have loaded in a browser (task 232; `architecture.md` §12.5.6's task-232 row
 * (2)) — `ArticleReading`'s shape. **An effect is the whole point**: a prefetched chip renders the page on the server and
 * mounts nothing, and a crawler runs no script, so neither is recorded. Every load counts, a reload included — nothing is
 * kept in the browser.
 *
 * Draws nothing. The ref keeps one search to one record per mount — development's strict mode runs an effect twice —
 * while a chip or a new search, which keep this island mounted with new words, records that one.
 */
export function SearchRecording({
  words,
  locale,
  matched,
}: {
  /** What the address searched for. */
  readonly words: string;
  /** The help's language the search was made in. */
  readonly locale: Locale;
  /** How many articles the page kept. */
  readonly matched: number;
}) {
  const recorded = useRef<string | null>(null);

  useEffect(() => {
    const search = `${locale} ${matched} ${words}`;
    if (recorded.current === search) return;
    recorded.current = search;
    void answerOrUnreachable(recordSearchAction({ words, locale, matched }));
  }, [words, locale, matched]);

  return null;
}
