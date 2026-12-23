import { ORGANIZATION_TYPE, type OrganizationType } from '@easyesg/contracts';
import { ROUTES, type RoutePath } from '@/lib/routes';

/**
 * §4.2's workspace sections, declared once (task 108).
 *
 * **Extracted from `workspace-navigation.tsx` when the compact drawer became the second reader.**
 * The band and the drawer are one tier at two frames — `EasyESG Workspace.dc.html` draws the same
 * destinations inline at 834 and 1440 and as a panel at 390 — so a second copy of the list would
 * be two navigations that could disagree about where the product's sections are.
 *
 * `key` is the catalogue key as well as the React key; `href` is a `ROUTES` member. The label is
 * not here because it is localized, and resolving it is the caller's (UX-79).
 *
 * **`administration` marks what an editor or a viewer may not open** (task 173, project owner,
 * 28 Sep 2026; `design_spec.md` §4.2's amendment of that date). It is `actors.md`'s own line for the
 * Reporting Contributor — *"no access to organization settings, the user list, or billing/plan
 * screens"* — and the api enforces it with `@RequiresRole(ORGANIZATION_ADMINISTRATOR)` on the
 * controllers behind S-15 and S-16. **This copy decides only what the tier draws**: a section it marks
 * is shown locked, and the screen still answers its own address from the api's refusal. The two move
 * together — a guard loosened in the api and left marked here leaves a section locked that would open,
 * which is the assumption §4.2's amendment records.
 *
 * **In `shared/` because the band, the drawer and the account rail are all drawn from it.**
 */
export const WORKSPACE_SECTIONS = [
  // S-05, added with task 104 — §4.2 opens the tier with *Home*, and every Workspace artboard draws
  // it first at every width, carrying the current-item underline on the home screen itself. It was
  // absent for four tasks because §4.2's table listed five entries where the prototype draws six,
  // and the table is what 26.4 … 32.2.2 read. The amendment records which of the two governs.
  { key: 'home', href: ROUTES.HOME, administration: false },
  // S-06, added with task 32.2.2 — it could not ship earlier: the Index's only exit is the wizard
  // (§4.4 has no report record screen), and `reports/[reportId]` was a redirector returning nothing
  // until tasks 35.1 … 36.2 made S-07 real. That is this tier's own rule — the set holds the
  // sections that render — applied to the screen rather than to the link.
  { key: 'reports', href: ROUTES.REPORTS, administration: false },
  // S-13, added with task 30.4.2. §4.2 calls this section *Entities & periods*; periods are task
  // 31's, so the label names what the section actually holds and gains its other half then.
  //
  // **It precedes *Organization*, corrected by task 104.** Both §4.2 and the artboards order the
  // tier entity-then-organization, and this sat the other way round from task 30.3 — surviving
  // because nothing asserted the order, which `workspace-navigation.spec.tsx` now does.
  //
  // **Not administration**, although §4.4 names OA its actor: its reads are open to every member and
  // only its writes are the administrator's, so an editor opens it and meets no edit affordances.
  { key: 'entities', href: ROUTES.ENTITIES, administration: false },
  // S-15, added with task 30.3 — §4.2's *Organization*, and before *Users & access* because the
  // reading order is the object and then its people.
  { key: 'organization', href: ROUTES.ORGANIZATION, administration: true },
  // S-16, task 26.4 — the first screen in this group, and the reason this tier was built at all.
  { key: 'users', href: ROUTES.ORGANIZATION_USERS, administration: true },
] as const;

/**
 * An advisory firm's tier (task 116.5; `architecture.md` §12.5.6's task-116 row (8)): its clients and their board, then
 * the organization and its people. **A firm holds no reports**, so S-05's overview of periods, *Reports* and *Entities*
 * are not offered — an address among them still answers from the api, which refuses a firm an entity or a period.
 *
 * *Clients* is the roster S-40 and *Client board* S-42 (task 118). **Both are administration**: each is the
 * Administrator's alone (182/144; FR-193 AC-5, FR-200 AC-8), so a staff member sees them locked, as an editor sees
 * *Organization* — and reaches a client through the switcher, within their scope. The address still answers from the
 * api's refusal, which each screen draws as its permission state naming the Administrator.
 */
export const FIRM_SECTIONS = [
  { key: 'clients', href: ROUTES.CLIENTS, administration: true },
  { key: 'board', href: ROUTES.CLIENT_BOARD, administration: true },
  { key: 'organization', href: ROUTES.ORGANIZATION, administration: true },
  { key: 'users', href: ROUTES.ORGANIZATION_USERS, administration: true },
] as const;

/**
 * A monitoring organization's tier (task 245.3; `architecture.md` §12.5.6's task-245 row (9)): its clients, then the
 * organization and its people. **It holds no reports either** (row (6)), so S-05's overview, *Reports* and *Entities*
 * are not offered. *Clients* is S-44, and **not administration**: an officer reads the roster too, limited to the clients
 * assigned to them (FR-216; row (12)) — only adding and ending are the Administrator's, which S-44 draws by itself.
 * *Requests* is S-46 since task 247.2, after *Clients* (§12.5.6's task-247 row (4)), and not administration either: an
 * officer asks within their assigned clients (row (d)). *Progress* is S-47 and *Figures* S-48 since task 250, after
 * *Requests* (§12.5.6's task-250 row (1)), every member's as the requests are, an officer's cut by the api.
 */
export const MONITOR_SECTIONS = [
  { key: 'clients', href: ROUTES.MONITOR_CLIENTS, administration: false },
  { key: 'requests', href: ROUTES.MONITOR_REQUESTS, administration: false },
  { key: 'progress', href: ROUTES.MONITOR_PROGRESS, administration: false },
  { key: 'figures', href: ROUTES.MONITOR_FIGURES, administration: false },
  { key: 'organization', href: ROUTES.ORGANIZATION, administration: true },
  { key: 'users', href: ROUTES.ORGANIZATION_USERS, administration: true },
] as const;

/**
 * A monitor's officer inside a client (task 248.2; `architecture.md` §12.5.6's task-248 row (f); FR-225): the reports
 * the client names to the monitor and nothing else — S-06 lists them, the api cutting the list to the named ones, and
 * S-07, S-09, S-11 and S-12 read them. *Home*, *Entities*, *Organization* and *Users & access* are not offered: none is
 * a read the entry admits, and each address still answers from the api's refusal.
 */
export const MONITORED_CLIENT_SECTIONS = [{ key: 'reports', href: ROUTES.REPORTS, administration: false }] as const;

export type WorkspaceSectionKey =
  | (typeof WORKSPACE_SECTIONS)[number]['key']
  | (typeof FIRM_SECTIONS)[number]['key']
  | (typeof MONITOR_SECTIONS)[number]['key'];

/** Each type's tier; an organization whose type is unknown — none resolved — draws a company's, as before task 116.5. */
const SECTIONS_BY_TYPE: Readonly<
  Record<OrganizationType, readonly { key: WorkspaceSectionKey; href: RoutePath; administration: boolean }[]>
> = {
  [ORGANIZATION_TYPE.DIRECT_SME]: WORKSPACE_SECTIONS,
  [ORGANIZATION_TYPE.ADVISOR]: FIRM_SECTIONS,
  [ORGANIZATION_TYPE.MONITOR]: MONITOR_SECTIONS,
};

/** A section as one reader's tier draws it: open, or locked because their role may not open it. */
export interface WorkspaceSection {
  readonly key: WorkspaceSectionKey;
  readonly href: RoutePath;
  readonly locked: boolean;
}

/**
 * The sections as a reader draws them, given whether their membership administers the organization
 * (task 173), and the organization's type — a company, an advisory firm (task 116.5) or a monitoring organization (task
 * 245.3). **Computed on the server, where the
 * membership is read**, and handed to the three
 * surfaces as data — the band, the compact drawer and the account rail — so none of them holds a
 * belief about a role. `mayAdminister` answers `false` for no membership at all, so a reader whose
 * organization is unresolved sees the administration sections locked: the safe direction.
 */
export const workspaceSectionsFor = (reader: {
  /** Whether the membership administers the organization — `mayAdminister`'s answer. */
  readonly administers: boolean;
  /** The active membership's organization type, or null where none is resolved (tasks 116.5, 245.3). */
  readonly organizationType: OrganizationType | null;
  /** Whether the session reads the organization through a monitor — `readsThroughMonitor`'s answer (task 248.2). */
  readonly throughMonitor: boolean;
}): readonly WorkspaceSection[] =>
  (reader.throughMonitor
    ? MONITORED_CLIENT_SECTIONS
    : SECTIONS_BY_TYPE[reader.organizationType ?? ORGANIZATION_TYPE.DIRECT_SME]
  ).map(({ key, href, administration }) => ({
    key,
    href,
    locked: administration && !reader.administers,
  }));

/** The address is the section's, or lies beneath it — by whole segments, so `/entitiesx` is not `/entities`. */
const liesWithin = (pathname: string, href: string): boolean =>
  pathname === href || pathname.startsWith(`${href}/`);

/**
 * The section an address belongs to, or null outside the tier (project owner, 28 Sep 2026).
 *
 * **The longest section address the path lies within**, not an exact match: a section's records and forms are
 * addresses beneath it — `/entities/new`, an entity, its periods — and the reader on them is still in *Entities*.
 * The longest wins because one section lies beneath another: `/organization/users` is *Users & access*, not
 * *Organization*. A locked section can be the answer; drawing it as never current is the renderer's rule.
 */
export const currentSectionKey = (
  sections: readonly Pick<WorkspaceSection, 'key' | 'href'>[],
  pathname: string,
): WorkspaceSectionKey | null => {
  let current: Pick<WorkspaceSection, 'key' | 'href'> | null = null;
  for (const section of sections) {
    if (liesWithin(pathname, section.href) && (current === null || section.href.length > current.href.length)) {
      current = section;
    }
  }
  return current?.key ?? null;
};
