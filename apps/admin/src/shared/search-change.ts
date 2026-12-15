import { useCallback } from 'react';

/**
 * How a screen changes its address: **by what to change in the search it has**, never by the next search whole (task
 * 278.4; `architecture.md` §12.5.6's task-278 row (4)). A callback that must hold the current search to write the next
 * one is a new callback at every change of address, and every list handed one redraws with it; a change needs nothing
 * from the render it was made in.
 */
export type SearchChange<TSearch> = (change: (search: TSearch) => TSearch) => void;

/**
 * A route's `SearchChange`, the same function for as long as the route is on screen. The router hands the change the
 * search its own `validateSearch` read, as of the last navigation — so two changes made in one render both count.
 *
 * **The reader stays where they are** (`resetScroll: false`): every change a screen makes to its own address is a record
 * opened, a page turned or a filter set on the list they are looking at.
 *
 * **In `shared/` on that folder's admission test**: every console screen with an address takes it, whichever context it
 * belongs to, and it imports nothing from `features/`.
 */
export function useSearchChange<TSearch>(
  navigate: (options: { readonly search: (search: TSearch) => TSearch; readonly resetScroll: false }) => Promise<void>,
): SearchChange<TSearch> {
  return useCallback((change) => void navigate({ search: change, resetScroll: false }), [navigate]);
}
