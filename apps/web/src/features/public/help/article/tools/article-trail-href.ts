import { type RoutePath, withQuery } from '@/lib/routes';

/**
 * A trail step's address on S-33's bar (task 227) — the path with what every link carries, the help's language where
 * one is chosen, as the one string the Breadcrumb takes. The record is encoded by `URLSearchParams`, and an empty one
 * leaves the bare path through `withQuery`, so the help centre's step carries no stray `?`.
 */
export const articleTrailHref = (path: RoutePath, query: Readonly<Record<string, string>>): string =>
  withQuery(path, new URLSearchParams(query).toString());
