import type { QueryCacheNotifyEvent, QueryClient } from '@tanstack/react-query';
import type { AnyRouteMatch } from '@tanstack/react-router';
import type { OpeningReads } from './opening-read';

/** The router's word for a route this navigation brings on screen, and the cache's for a part starting to read. */
const ENTERED = 'enter' satisfies AnyRouteMatch['cause'];
const OBSERVER_ADDED = 'observerAdded' satisfies QueryCacheNotifyEvent['type'];

/** What a matched route tells an opening — the members of the router's own match that it reads. */
export interface OpeningMatch {
  readonly routeId: string;
  readonly cause: AnyRouteMatch['cause'];
  readonly search: object;
  readonly params: Record<string, string>;
  readonly staticData: { readonly reads?: OpeningReads };
}

/** A query's identity in the cache, which is all this file asks of one. */
interface CachedRead {
  readonly queryHash: string;
}

/**
 * Starts a screen's code and its reads as its address opens, rather than after the session probe has answered
 * (task 277.1; `architecture.md` §12.5.6's task-277 row (2), (3)).
 *
 * **The router cannot do this for us.** It starts a route's chunk and its `loader` only once every guard above it has
 * resolved, so a loader here would still wait for the probe; `_realm`'s guard calls `open` first and waits second.
 *
 * **It also keeps one opening to one read.** A read started early can answer before the screen's code arrives, and the
 * screen then mounts over an answer the console's zero `staleTime` calls old — which asked the api twice, and wrote two
 * lines in the access log for one opening. So the answer is drawn as it is, once: `readsOnMount` says no for a read
 * started by this opening and not drawn yet, and yes for everything else. The answer is never older than the press that
 * opened the address, which is the rule `staleTime: 0` exists for.
 */
export function createScreenOpening() {
  let undrawn = new Set<string>();
  let stopListening: (() => void) | undefined;

  return {
    /** The query client's `refetchOnMount`. Asked more than once per mount, so it only answers and never forgets. */
    readsOnMount: ({ queryHash }: CachedRead): boolean => !undrawn.has(queryHash),

    open: ({
      queryClient,
      matches,
      startChunk,
    }: {
      readonly queryClient: QueryClient;
      readonly matches: readonly OpeningMatch[];
      readonly startChunk: (routeId: string) => void;
    }): void => {
      // A screen that stays mounted asks for what its new address needs the moment its search changes.
      const entered = matches.filter(({ cause }) => cause === ENTERED);
      entered.forEach(({ routeId }) => startChunk(routeId));
      const reads = entered.flatMap(({ search, params, staticData }) => staticData.reads?.({ search: { ...search }, params }) ?? []);

      const started = new Set(reads.map(({ hash }) => hash));
      undrawn = started;
      stopListening?.();
      stopListening = queryClient.getQueryCache().subscribe((event) => {
        if (event.type !== OBSERVER_ADDED) return;
        // Drawn, once every part of this screen that mounts with it has asked: parts sharing a read mount together.
        queueMicrotask(() => started.delete(event.query.queryHash));
      });
      reads.forEach(({ start }) => start(queryClient));
    },
  };
}
