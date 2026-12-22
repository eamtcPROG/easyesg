import type { DisclosureModuleSummary, ReportScope } from '@easyesg/contracts';
import { isLocale, type Locale } from '@easyesg/i18n';
import type { DocumentPage, DocumentPageGroup } from '@easyesg/ui';
import { moduleGroups, modulesInScope, type ModuleGroup } from '@/features/wizard/tools/module-state';

/**
 * S-10's rules, pure (task 43.2) — which language the preview is in, where the document is, and which pages it has.
 */

/** The frame's name, which the page list opens each page in. */
export const PREVIEW_FRAME = 'report-document';

/**
 * The language the document is in: the one the address asks for where it names a language the platform publishes in,
 * else the account's export default (182/34), else the reader's own.
 */
export function previewLanguage(input: {
  readonly asked: string | readonly string[] | undefined;
  readonly exportDefault: Locale | null;
  readonly reader: Locale;
}): Locale {
  const asked = typeof input.asked === 'string' ? input.asked : undefined;
  if (asked !== undefined && isLocale(asked)) return asked;
  return input.exportDefault ?? input.reader;
}

/**
 * The document, through the session pass-through (AD-9): the api's rendering in one language (`architecture.md`
 * §12.5.6's task-43 row (1)). Same-origin, so the frame carries the session and the access token stays on the server.
 */
export const documentAddress = (input: { readonly reportId: string; readonly locale: Locale }): string =>
  `/api/v1/reports/${input.reportId}/preview?locale=${input.locale}`;

/** The pages the document forces that are not a module's, in the document's own order around the modules. */
export const PREVIEW_PAGE = {
  COVER: 'cover',
  CONTENTS: 'contents',
  OMISSIONS: 'omissions',
  PROVENANCE: 'provenance',
} as const;

export type PreviewPage = (typeof PREVIEW_PAGE)[keyof typeof PREVIEW_PAGE];

const PREVIEW_PAGES: readonly string[] = Object.values(PREVIEW_PAGE);

/** Whether a page of the list is one of the document's own rather than a module's. */
export const isPreviewPage = (id: string): id is PreviewPage => PREVIEW_PAGES.includes(id);

/** The groups that hold the document's own pages, before the modules and after them. */
const OWN_GROUP = { FRONT: 'front', BACK: 'back' } as const;

/**
 * The document's pages, in the order it prints them — the cover, the contents, the omissions and findings, one per
 * module the report's scope asks, the provenance (UX-117) — each by its anchor in the document. The modules are
 * `modulesInScope`'s, the wizard's one list, which is the list the document prints a page for, and they stand under
 * their module's name as the wizard's rail groups them (task 291); the provenance stands apart at the end.
 */
export function documentPages(input: {
  readonly modules: readonly DisclosureModuleSummary[];
  readonly scope: ReportScope;
  readonly pageName: (page: PreviewPage) => string;
  readonly groupName: (group: ModuleGroup) => string;
  readonly moduleName: (module: string) => string;
}): readonly DocumentPageGroup[] {
  const page = (id: PreviewPage): DocumentPage => ({ id, label: input.pageName(id) });
  const inScope = modulesInScope({ modules: input.modules, scope: input.scope });
  return [
    { id: OWN_GROUP.FRONT, pages: [page(PREVIEW_PAGE.COVER), page(PREVIEW_PAGE.CONTENTS), page(PREVIEW_PAGE.OMISSIONS)] },
    ...moduleGroups(inScope).map(({ group, modules }) => ({
      id: group,
      caption: input.groupName(group),
      pages: modules.map(({ module }) => ({ id: module, label: input.moduleName(module), reference: module })),
    })),
    { id: OWN_GROUP.BACK, apart: true, pages: [page(PREVIEW_PAGE.PROVENANCE)] },
  ];
}
