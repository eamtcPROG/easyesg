import type { ListWindow } from '@api/contracts/types/list-query';
import { DEFAULT_ON_PAGE } from '../constants/pagination.constants';
import type { RequestListDto } from './request-list.dto';

/**
 * The window a fixed-order list route reads (task 54.2): `page` and `onpage` as `ListQueryInterceptor` parsed them.
 * `take` is never undefined here — those routes refuse `onpage=-1` (an unbounded interceptor) — and falls back to the
 * default page rather than asking the store for everything if a route is ever wired otherwise.
 */
export const listWindowOf = (list: RequestListDto): ListWindow => ({
  skip: list.skip,
  take: list.take ?? DEFAULT_ON_PAGE,
});

/** How many pages `total` rows fill at `take` a page — at least one, so an empty list is one empty page. */
export const pageCountOf = (input: { readonly total: number; readonly take: number }): number =>
  Math.max(1, Math.ceil(input.total / input.take));
