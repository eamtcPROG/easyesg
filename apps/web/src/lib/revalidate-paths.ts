/**
 * The route patterns Server Actions hand to `revalidatePath`, declared once.
 *
 * **Separate from `routes.ts`, and they are not the same vocabulary.** That file holds the addresses
 * this app *navigates* to — locale-free, handed to `@/i18n/navigation`'s `Link`. These are Next's
 * own internal route patterns: they carry the `[locale]` segment and the route **groups**
 * (`(app)`, `(workspace)`) that never appear in a URL at all. Putting them in `routes.ts` would
 * invite one to be passed to a `Link`, which would 404.
 *
 * **They live here rather than in the actions that use them because a `'use server'` module may
 * export only async functions.** Task 32.3 moved `PERIODS_PATH` from the periods' actions
 * so report creation's could revalidate the same family — and exporting a `const` from
 * a file carrying that directive fails the **build** with *"Only async functions are allowed to be
 * exported in a 'use server' file"*, while `typecheck`, `lint` and 286 unit tests all pass. That is
 * the constraint this module exists to keep out of the actions, and it is why a shared constant
 * cannot simply be exported from wherever it was first written.
 *
 * A copy per action was the alternative and is what the sharing replaced: two literals sit below
 * `sonarjs/no-duplicate-string`'s threshold of three, so nothing mechanical would see a route move
 * leave one of them behind.
 */

/**
 * The authenticated shell, whose global tier names the active organization on every screen below it
 * (task 30.1). Revalidated as a `layout` rather than a `page`, so every segment under it is
 * refetched rather than only the one the caller happens to be on.
 *
 * **Moved here 11 Sep 2026 (task 123)** when `features/organization/actions.ts` split per screen:
 * founding an organization and editing its profile are two screens now, they both go stale in the
 * same band, and a `'use server'` module may export only async functions — which is the whole
 * reason this file exists.
 */
export const APP_LAYOUT_PATH = '/[locale]/(app)';

/** S-05, home — its second-factor prompt goes once *not now* is answered (task 190). */
export const HOME_PATH = '/[locale]/(app)/(workspace)/home';

/** S-40, the advisory firm's roster (task 118.1): a request, an ending and a withdrawal each change an entry. */
export const CLIENTS_PATH = '/[locale]/(app)/(workspace)/clients';

/** S-44, the monitoring organization's roster (task 245.3): an added client and an ending each change an entry. */
export const MONITOR_CLIENTS_PATH = '/[locale]/(app)/(workspace)/monitor/clients';

/** S-46, the monitoring organization's report requests (task 247.2): an ask, a change and a withdrawal each change it. */
export const MONITOR_REQUESTS_PATH = '/[locale]/(app)/(workspace)/monitor/requests';

/** S-47, the monitoring organization's progress board (task 251.2): a reminder sent changes when each row was reminded. */
export const MONITOR_PROGRESS_PATH = '/[locale]/(app)/(workspace)/monitor/progress';

/**
 * S-16 — its four views and the two pages beneath them, under one segment (task 289). Revalidated as a `layout`, so an
 * answer given over one tab also changes the counts the tabs carry and the page the relationship then has.
 */
export const ACCESS_LAYOUT_PATH = '/[locale]/(app)/(workspace)/organization/users';

/** S-06's index. Creating a report changes what it shows. */
export const REPORTS_PATH = '/[locale]/(app)/(workspace)/reports';

/** S-14's list and record — one family, so one call covers both. Creating a report changes whether
 *  a period is still free, which the periods screens show. */
export const PERIODS_PATH = '/[locale]/(app)/(workspace)/entities/[entityId]/periods';

/** S-26 — a mark or a dismissal changes what the centre lists and counts (task 50.2.1). */
export const NOTIFICATIONS_PATH = '/[locale]/(app)/(workspace)/notifications';

/** S-11 (task 47.3): a request, a mark and its withdrawal each change what the screen draws. */
export const REPORT_EXPORT_PATH = '/[locale]/(app)/(wizard)/reports/[reportId]/export';

/**
 * The help centre's two reading screens, S-32 and S-33, under their one layout — saving or unsaving an article changes
 * S-33's toggle and S-32's *Saved* (task 235).
 */
export const HELP_LAYOUT_PATH = '/[locale]/(help)';

/** S-13's list and record: an entity's own writes, and a first report that brought what its record lacked (task 314). */
export const ENTITIES_PATH = '/[locale]/(app)/(workspace)/entities';
