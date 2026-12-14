import { hashKey, type FetchQueryOptions, type QueryClient, type QueryKey } from '@tanstack/react-query';

/**
 * One read a screen makes on every opening of its address (task 277.1; `architecture.md` §12.5.6's task-277 row (2)),
 * in the form the realm's guard starts it: its cache key's hash and the start. `openingRead` takes a screen's own query,
 * so what is started and what the screen then draws are one key; the wrapper exists because a list of queries with
 * different keys and answers has no common type of its own.
 */
export interface OpeningRead {
  readonly hash: string;
  readonly start: (queryClient: QueryClient) => void;
}

export const openingRead = <TData, TKey extends QueryKey>(
  query: FetchQueryOptions<TData, Error, TData, TKey>,
): OpeningRead => ({
  hash: hashKey(query.queryKey),
  // Never awaited: the screen draws its own loading and failure arms over the same query.
  start: (queryClient) => void queryClient.prefetchQuery(query),
});

/** What an address opens with: its search as the router validated it, and its path's parameters. */
export interface OpenedAddress {
  readonly search: Record<string, unknown>;
  readonly params: Record<string, string>;
}

export type OpeningReads = (address: OpenedAddress) => readonly OpeningRead[];

declare module '@tanstack/react-router' {
  interface StaticDataRouteOption {
    /**
     * The reads this screen makes on every opening, whatever else its address selects — started by `_realm`'s guard
     * beside the session probe. A read that needs another's answer is not one of them.
     */
    readonly reads?: OpeningReads;
  }
}
