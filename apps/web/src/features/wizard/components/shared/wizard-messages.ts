/**
 * S-07's namespace, declared once (task 134): the step's section, the read-only banner, the bar, the route's
 * `generateMetadata` and the loading state read it. The fields region's three sub-namespaces are
 * `fields/shared/step-messages.ts`, on the same test one level down. This `shared/` admits what more than one of
 * `components/`' regions reads, and nothing else.
 */
export const WIZARD_MESSAGES = 'organization.wizard' as const;

/**
 * A finding's *what now* for a reader who cannot write, one leaf per read-only cause (task 272; `READER_ACTION_KEY`):
 * read by the fields region, S-08's panel and S-11's export warning, so declared here beside the namespace it extends.
 */
export const READER_ACTION_MESSAGES = `${WIZARD_MESSAGES}.readerAction` as const;
