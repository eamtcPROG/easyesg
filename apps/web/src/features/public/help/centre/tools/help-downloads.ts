import type { Locale } from '@easyesg/i18n';

/**
 * Where the browser saves a download (task 234; `architecture.md` §12.5.6's task-234 row (3)): the api's own path under
 * this origin's `/api/v1/`, which `app/api/v1/content/help/downloads/[key]/file` forwards with no session — so the
 * address mirrors the contract's, as the pass-through's do.
 */
export const helpDownloadHref = (input: { readonly key: string; readonly locale: Locale }): string =>
  `/api/v1/content/help/downloads/${encodeURIComponent(input.key)}/file?locale=${input.locale}`;
