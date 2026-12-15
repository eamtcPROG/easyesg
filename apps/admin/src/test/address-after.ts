import type { Mock } from 'vitest';
import type { SearchChange } from '~/shared/search-change';

/**
 * The search a screen would be at once everything it asked of its address was done — each change applied in turn to the
 * one it was drawn at, as the router applies them. A screen hands its route changes rather than addresses
 * (`search-change.ts`), so a spec about the address asks this rather than what the function was called with.
 */
export const addressAfter = <TSearch>(input: {
  readonly from: TSearch;
  readonly asked: Mock<SearchChange<TSearch>>;
}): TSearch => input.asked.mock.calls.reduce((search, [change]) => change(search), input.from);
