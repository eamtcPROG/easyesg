/**
 * Which page of a record the address asks for (tasks 238, 246, 289): *Support access*'s grants, and the openings on
 * *Monitoring* and on one organization's page. Each has an address of its own, so each reads the one `?page=`.
 *
 * Anything unreadable is the first page, `readAccessView`'s rule: a hand-edited query shows the list, not an error.
 */
export const RECORD_PAGE_PARAM = 'page';

export const readRecordPage = (params: Readonly<Record<string, string | string[] | undefined>>): number => {
  const value = params[RECORD_PAGE_PARAM];
  const page = Number.parseInt((Array.isArray(value) ? value[0] : value) ?? '', 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
};

/** The query for a page, none for the first: a record's first page and its bare address are one address. */
export const recordPageQuery = (page: number): string =>
  page <= 1 ? '' : new URLSearchParams({ [RECORD_PAGE_PARAM]: String(page) }).toString();
