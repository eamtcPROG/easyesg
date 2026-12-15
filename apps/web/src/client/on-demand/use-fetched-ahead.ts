'use client';

import { useEffect } from 'react';
import type { OnDemandPart } from './on-demand-part';

/** Where the browser has no idle callback: a moment after hydration. */
const SOON = 1_000;

/**
 * Fetches a part the reader has not asked for, when the browser is first idle (task 276.1; `architecture.md` §12.5.6's
 * task-276 row (3)) — for the one kind of part that is wanted exactly when it may no longer be had: the dialogue that
 * opens over a page left long enough for its session to end, and for a release to replace the files it was built with.
 */
export function useFetchedAhead<T>(part: OnDemandPart<T>): void {
  useEffect(() => {
    if (typeof requestIdleCallback === 'function') {
      const idle = requestIdleCallback(() => part.fetchAhead());
      return () => cancelIdleCallback(idle);
    }
    const timer = setTimeout(() => part.fetchAhead(), SOON);
    return () => clearTimeout(timer);
  }, [part]);
}
