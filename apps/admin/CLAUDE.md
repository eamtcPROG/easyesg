# apps/admin — working notes

Scoped to this package. The root `CLAUDE.md` still governs — the doc set and its precedence, the
open-question protocol, version pinning, SOLID and clean-architecture rules, the closed-vocabulary
rule, the timestamp and user-facing-text conventions, and **"A rule is applied where it holds, not
where it was found"**. Sibling notes for the tenant app
live in `apps/web/CLAUDE.md`; where a rule there is about `Callout`, `ApiOutcome`, catalogue copy or
`packages/ui`, it is a rule here too.

`docs/architecture.md` is authoritative for every decision below, and `docs/design_spec.md` §5.2 and
§12 for the console's screens.

**Written 29 Aug 2026** because two reviews scoped to `apps/web` left the console behind — the root `CLAUDE.md`'s "A rule is applied where it holds, not where it was found" records both cases.

## Current state

**Every signed-in screen stands on one page frame since task 294** (`design_spec.md` §5.2): `realm/components/chrome/` gives `<main>` its
ground and insets, and `shared/screen-page.tsx` is what stands inside — the title, the one act at its end, the views' tabs, the
sections. **A screen of several views is `shared/screen-tabs.tsx` over `?view=`**, each view its own section that reads for itself, the
first at the screen's own address; A-03 … A-08 and A-22 are. A section is a `shared/screen-card.tsx`, a list the api answers whole a
`shared/whole-list.tsx`. **A table must fit the 736 px the navigation leaves at 1024 px** — `e2e/admin/page-frame.spec.ts` opens every
address of the route tree there, each table with rows in it (task 298) — so a moment is `COLUMN_SIZE.SNUG` through `wholeDate`, and a name or an address, which have no known length, is
`UnboundedText` or `EmailAddress`. **The bar is the tenant band's green and the navigation light**; no part draws a realm chip.

**A-01, the chrome, A-02 … A-08, A-17, A-18, A-19, A-20, A-21, A-22, A-23 and A-24.** **A-22 since task 239** (`features/platform/support-requests/`): the requests readers sent to support, newest first, narrowed to a status and paged in the address, each row offering the two statuses it does not stand at — a mark acting at once, reaching the sender's S-34 and A-08's log — under `support_requests.manage`, which the support role holds. **Since task 196 it holds two lists**, `?view=data` in the address for the second: what was done for each data-subject request, recorded from a request's ⋯ once carried out and corrected by a new record, under `data_subject_requests.manage`, the same role's — one form for both, `components/shared/data-request-dialog.tsx`, which returns focus to the page rather than to its opener once a record is written, that control being gone. **A calendar day from the wire is printed through `i18n/legal-day.ts`**, noon of it in the console's zone, which A-05's periods read too since task 295. **Since task 197 a request's ⋯ also erases its sender's account data**, `components/requests/erasure/`: the plan the api answers, then a consequence dialogue over it, under the same permission. **Since task 198 it also exports that data**, `components/requests/export/`: what the file holds and leaves out, then the file itself, saved from the write's answer by `tools/save-member-export.ts` — a mutation and never a query, so no person's data is cached in the page. What an operator confirms before either, for a request sent signed out, is `components/requests/shared/unconfirmed-request.tsx`. `tools/requester-erasure-read.ts` judges which of the plan's standings a screen is in, and the board holds one `RowDialog` value for every row dialogue, so two can never be open. **Each read of the plan is a logged acquisition**, so it is read when the dialogue opens, after a refusal and on a retry, never on focus, and nothing is kept once it closes. **A-24 since task 233** (`features/platform/admin/platform-status/`): the platform's status S-32 reports — the state, a message per language and one maintenance window typed in Chișinău time and sent as instants through `@easyesg/i18n`'s wall-clock rule, whatever the browser's zone — one form keyed by the revision it opened on, A-21's shape, under `platform_status.publish`, which the operations role holds. **A-23 since task 232** (`features/platform/help-searches/`): what readers of the help centre searched for over thirty days, one help language at a time in the address, the frequent and the unanswered, and the searches S-32 shows as *Others searched for* — written in a dialogue from the recorded words and removed, live at once, under `content.publish`; read under `content.edit`, so a content role's navigation holds it beside A-03. **A-06 since task 69** (`features/platform/metering/`): FR-83's four figures, the module funnel and the top rule firings, each with its confidence mark, the period and segment in the address, and the CSV a link to the api's export, under `metrics.read`. **Since task 67 the platform half is whole**: console roles shown and changed on A-08 and on an invitation, the navigation and each role's home following the permissions the session answers (67.13); a locked member released on A-02's record (67.12); **A-03** in `features/platform/localization/` — content drafted per locale, sent to review and published as a set with each locale's sign-off, FR-64's queue, and the locales offered (67.5); **A-04** in `features/platform/taxonomy/` — versions and candidates, the adoption schedule, a pair's mapping and its EFRAG label diff, the exposure read on request, and migration runs, started through their blast radius and followed on `/taxonomy/runs/{id}`, which polls while the worker moves the run, and for a minute after a retry or a revert pressed there until the run shows it done (67.6, 67.7, 264); **A-05** in `features/platform/configuration/` — the factor sets, thresholds and validation rules, each edited in its table since task 295 and no JSON typed: a set opens as what is in force or its shared draft, a changed row says so and keeps its old value beneath, and the foot counts the changes beside *Salvați ciorna*, *Publicați* and the ways back there are: undo while something is unsaved, else the draft given up, the revision before, or both. **Since task 296 a publication and a reversion are confirmed over how many organizations and open reports they reach** (`components/shared/set/change-confirmation.tsx`): the press asks for the count (`queries/use-rules-reach.ts`), a refusal then is the act's own and closes the question, a threshold's number is asked after once a second, and one that has not come in a minute is said to be unknown and never holds the change up. **What is confirmed is what was counted**: the question holds the content it will send. **A set is read into rows that hold text, and written from them** (`tools/{factors,thresholds,validation}/`): a number stays as typed until it is saved, so a draft may be half written and a publication names each row that is not. **A row stands in the group it is in force under**, or it would move while its answer is changed. **A control beneath a number field takes no focus from it** (`@easyesg/ui`'s `keepFocus`): leaving the field draws its sentence, and *Publicați* moved from under the press. Route files cover the eighteen scaffolded screens
(`A-01` … `A-18`), A-19, A-20, A-21, A-22, A-23 and A-24. **A-21, the platform operator, since task 75**, in
`features/platform/admin/legal-controller/` — the four facts the legal documents state about who runs the platform, one
form keyed by the revision it opened on, its IDNO judged at the field by `@easyesg/validation`'s rule, a save on S-30 within
seconds and on A-08's log. **A-02's organization register is live since task 67.3** —
`features/platform/admin/organization-register/`, reading `GET /admin/organizations` through
`AdminRealmGuard` — its record listing the organization's people since task 167, each phone shown one person at
a time and logged, and its entities with their IDNOs since task 175 — and **A-08's accounts and system audit log since
task 67.4**, in
`features/platform/admin/admin-accounts/`, with **A-20**, the invitation acceptance, in
`realm/components/invitation/`. **A-19, the operator's own credentials, since task 151**, in
`realm/components/credentials/` — both privilege levels, from the account menu — with A-01's
**recovery sign-in** as that screen's third step, landing on A-19. **A-07, support access, since task 67.9**, in
`features/platform/support-access/` — the request form A-02's record opens, what is in progress with each running
grant's countdown, the organization's reports read under a grant, and the log. Two things to know before touching
it: **every read of the log is itself a logged acquisition**, so it polls only while a request waits or a grant runs
(`logIsMoving`); and **every read under a grant writes an access row**, so those queries never refetch on their own
and are not kept once their view unmounts — their key root is separate so invalidating the log cannot reach them. **A-18, identity providers, since task 67.11**, in
`features/platform/admin/identity-providers/` — the two providers FR-2 names, and the chosen one's record: its state
and who a disable reaches, whether the server holds its secret and where that is set (never the secret), its enable
or disable, and its connection form. **The form is keyed by the revision it opened on**, so a save — or a colleague's,
which the api refuses this one over — remounts it with the values in force. **A-17, notification categories, since
task 67.10**, in `features/platform/notification/` — each category's channels and classification, and since task 51.2 the
repeat interval or lead times of the two categories that keep one (`category.cadence` says which), published through
UX-123's preview, disclosure and confirmation and reverted from the result in one step, with its words in every language
read-only. **A revert is previewed exactly as a publication is**, against the behaviour the read says it restores, and a
control code fixes is drawn fixed with its reason rather than offered. Its category names are
`features/platform/shared/notification-category-label.ts`, which A-08's log reads too. Every other screen behind the realm
still returns `null`. What is live, from task 23: `src/realm/` — the API client, the session
query and the two-step sign-in screen — plus `_realm`'s closed-by-default guard, and a third
Playwright project driving the journey **cross-origin against the built bundle**. **From task 67.1,
the console chrome** on every screen behind the guard: `GlobalBar` in the console's tone naming the
operator's realm, `ConsoleNav` — which renders nothing until a screen behind the realm ships — and
`AccountMenu` holding sign-out. Each privilege level lands on its own home, A-02 or A-10, at
sign-in and at `/`.

`src/features/` holds fifteen domain folders split `platform/` and `billing/`, plus `platform/shared/` (A-17's category names, read by A-08's log too). There is no `features/core/`
and that absence **is** D-5: a Platform Administrator has no standing access to any organization's
report data, so there is no module here for it to live in. The only path is A-07's time-boxed grant.

## This is not `apps/web`

Same design system, same contracts package, same closed vocabularies — different everything else.
The differences that change what you write:

| | `apps/web` | here |
| --- | --- | --- |
| Runtime | Next.js, server tier | **Vite SPA, no server tier** — nothing in `vite.config.ts` may grow one |
| Router | file routes + `proxy.ts` | TanStack Router, `beforeLoad` guards, generated `route-tree.gen.ts` |
| Data | Server Actions through a server seam | **TanStack Query everywhere**, straight to the API, cross-origin |
| Styling | CSS modules | **Tailwind** (`src/app/styles/globals.css`), over the same tier 1/2/3 tokens — and the typefaces in `typefaces.css` beside it, since a relative `url()` reached through `globals.css` ships no file (task 285) |
| i18n | `next-intl` | **`use-intl`** — the same core at the same pin, so one ICU dialect |
| Locales | RO / EN / RU | **Romanian only** (architecture.md OQ-42, closed 19 Aug 2026) |
| Path alias | `@/` | **`~/`** |
| Session | sealed cookie this app writes | sealed cookie **the API writes**; this app never holds a token |

**`~`, not `@`, and it is not a preference.** `tsconfig.boundaries.json` maps `@/*` to
`apps/web/src`, and a TS `paths` key holds one meaning — sharing it would resolve admin's
`~/lib/env` to web's `lib/env` (both exist) and fire the cross-app boundary rules on the wrong file.

**The boundary rules resolve `~/*`** (`tsconfig.boundaries.json`, since task 135) — without the mapping an import written through `~/` resolves to nothing and the four rules below cannot see it. `admin-realm-is-a-leaf`'s proof
fixture violates *through* the alias, so a dropped mapping fails `boundaries:prove` rather than
switching the four rules off.

**Romanian-only is a decision about catalogues, not permission to write a sentence in a `.tsx`.**
Every string a person reads is still a message key in `src/messages/ro/`, a file per screen since task 277.2; the JSXText lint rule
enforces it here exactly as it does in the tenant app. `LOCALES` is still exported for A-03, where an
operator authors all three locales — reading the registry while rendering one of its members is
deliberate.

## Commands

Run lint and boundary checks from the **repo root**; they are workspace-wide.

| From | Command | Notes |
| --- | --- | --- |
| root | `pnpm lint` | One flat config at the root; this package has no `lint` script |
| root | `pnpm boundaries` / `boundaries:prove` | Seven rules govern this app — see below |
| here | `pnpm typecheck` | `tsc --noEmit` |
| here | `pnpm build` | `vite build`. **Needs the environment it is built for** — see the env trap |
| here | `pnpm start:dev` / `start:prod` | Port 3200 both ways; `start:prod` previews `dist/` |
| here | `pnpm test` | Vitest, `--passWithNoTests` |
| root | `pnpm e2e:web` | Includes the `admin` Playwright project, which runs against `vite preview`. **Stops your dev server on 3200 first** (task 102). Its specs run in the second pass, one at a time, after the web's two at a time (task 268, `e2e/runs-alone.ts`): an operator's every act is a publication every tenant reads |

## Where things live

```
src/
├─ app/         entry/ (main.tsx) · providers/ (composition root, the router's two fallbacks) · opening/ (a screen's
│  │            code and reads started beside the session probe, task 277.1) · routes/ · styles/ — and the generated route-tree.gen.ts, the one file the router places beside them
│  └─ routes/   _focus (A-01, A-20) · _realm (everything behind the guard) — both pathless
├─ realm/       api/ (the one API client) · components/ (sign-in/ A-01's screen · invitation/ A-20's ·
│               credentials/ A-19's · chrome/ the realm layout's chrome · shared/ the sign-in card, the
│               refusal callouts — a read's, which stands, and a submit's, which expires — the password
│               requirements and the ended-session exit) · queries/ (the session, the invitation,
│               A-19's credentials) · tools/ (the three reducers, each role's home, the navigation's
│               sections, the two arrival notices, the realm reads' arms, A-19's read and code standing,
│               the email shape, the words both refusal callouts draw, the same-app redirect path).
│               A LEAF (see below)
├─ features/    15 folders, platform/ and billing/, mirroring apps/api's contexts — one index.ts each until
│               built; platform/admin/ holds organization-register/ (A-02, task 67.3), admin-accounts/
│               (A-08, task 67.4) and identity-providers/ (A-18, task 67.11); platform/notification/ is A-17
│               (task 67.10), and platform/shared/ its category names, which A-08's log reads too
├─ shared/      what BOTH contexts need — the page frame's parts, index-view.tsx, the Index archetype's chrome and page-size offer
│               bound once; row-actions.tsx, a row's labelled button and ⋯ menu; filter-bar.tsx, the
│               symmetric filter row (task 170); search-change.ts, how a screen asks for another address
│               (task 278.4). A LEAF
├─ i18n/        use-intl wiring, the console locale, formats, the expansion harness, `ScreenWords` (task 277.2), a calendar day's print (task 295), global.d.ts
├─ lib/         env (build-time only) and vite-env.d.ts beside it. The three page sizes a paged list
│               offers, and how an address's `onpage` is read (task 170), moved to `@easyesg/ui` in
│               task 203.1, when the tenant lists took the same choice
├─ messages/    ro/ — one catalogue, by decision, in a file per screen: console.json (the chrome's and the realm's, the
│               only one in the first load), names.json (the sets several screens read), and one per `platform` namespace
└─ test/        the setup file, folder-shape.spec.ts and file-shape.spec.ts — the folder skill's failing state and,
                since task 299, that of one component a file and a `shared/`'s admission test — and, since task 277.2,
                screen-words.spec.ts and whole-catalogue.ts, every screen's words at once, for specs alone; since task
                278.4 list-redraws.spec.tsx, and address-after.ts, the address a spec's screen asked for
```

Not drawn in the tree: `platform/admin/legal-controller/` (A-21, task 75) and `platform/support-access/` (A-07, task 67.9) under `features/`, and `restated-tokens.spec.ts` under `test/`, which holds the token values `index.html` restates (tasks 82, 152) to `packages/ui`'s `tokens.css`.

**Four boundary rules, all enforced and all proved:**

- `admin-realm-is-a-leaf` — `realm/` must not import `features/**`. It is what every feature
  depends on; a reference back makes whatever it reached for a transitive dependency of both
  bounded contexts at once. The mirror of `contracts-is-a-leaf` in `apps/api`.
- `admin-shared-is-a-leaf` — same reasoning, and the sharper case: `shared/` importing a feature
  becomes a laundered path from billing to platform that the next two rules cannot see.
- `admin-platform-not-to-billing` and `admin-billing-not-to-platform` — DR-1/AD-1's context
  separation, in the front end. With `BILLING_ENABLED=false` the platform screens must still work.

The other three of the seven are cross-app — `admin-not-to-api-src`, `admin-not-to-web` and `web-not-to-admin` — in `.dependency-cruiser.cjs` and proved in `tools/prove-boundaries.sh` like these.

## The traps

- **There is no server tier, and that is why AD-12 exists.** The session is a sealed httpOnly cookie
  **the API sets and rotates**; browser JavaScript never holds a token, and there is no
  `Authorization` header anywhere in this app. `credentials: 'include'` on every request is what
  carries it. If you find yourself wanting a token in `localStorage`, the answer is that the design
  already refused that question.

- **Development is cross-origin on purpose — do not add `server.proxy`.** Production is
  `admin.<host>` calling `api.<host>`; a dev proxy would make development same-origin and hide the
  CSRF/`SameSite` question until staging. The API's CORS is pinned to `ADMIN_ORIGIN` with
  credentials, and it proves `Origin` on realm writes. A local run needs the API configured for
  *this* origin, which is why the Playwright project sets `ADMIN_ORIGIN` explicitly.

- **`VITE_*` is inlined at build time, so the bundle is an artefact of one environment.** A build
  made against staging **cannot be promoted** to production; the API base URL is baked in. And no
  secret may ever be read through `lib/env.ts` — the bundle is public the moment it is built, and
  the IP allowlist in front of `admin.<host>` restricts who fetches it, not what it contains.

- **The guard is `beforeLoad` and closed by default.** Every route under `_realm` resolves the
  session probe before rendering, and an unauthenticated arrival is redirected to A-01 with
  `?redirect=` carrying the destination. Adding a route outside `_realm` is adding an
  unauthenticated surface — there are three, and all are deliberate: `_focus/sign-in`, `index`, and since
  task 67.4 `_focus/invitation.$token` (A-20), whose visitor holds no session and cannot — the link's
  token is the capability, and the api judges it on every call, spending a per-IP window on each
  link that does not resolve.

  **And since task 113 the gate runs the other way on A-01**, which UX-136 requires of any screen
  whose completion issues a session: an operator holding a live one is redirected to `?redirect=` or
  their console home rather than served the form, or submitting it re-runs the handshake and rotates
  the cookie underneath a session that was working.
  The gate is the *probe* — OQ-17 puts the cookie on the api's origin, httpOnly, so there is no local
  fact to read — and it is affordable because `index` and `_realm` resolve the same 60-second entry,
  so only a bookmark straight to `/sign-in` costs
  a bare 401. And **a probe that cannot answer renders the form**: `_realm` is closed by default and a
  thrown probe keeps it closed, this screen is open by default and a thrown probe keeps it open, which
  is one rule read in each direction. The boundary that refuses an attacker is the api's cookie; this
  gate spares an operator a mistake, so failing open costs nothing and failing closed would put the
  console's only way in behind the api being reachable.

- **A read that learns the session ended must say so, and `<SessionEnded />` is how** (task 113).
  `realm/components/shared/session-ended.tsx` is the `SIGNED_OUT` arm for every section that draws
  one — it writes `null` into `adminSessionQuery` and *then* navigates to A-01, in one effect so the
  order is the file's rather than React's child-first effect order. A bare `<Navigate to="/sign-in">`
  leaves the console believing it is signed in for the rest of that entry's minute, which with A-01's
  gate above is an endless bounce between the screen and the form.

  **The redirect is validated where it is consumed, not where it is set.** `_realm`'s guard puts
  `location.href` in the search param; `realm/tools/safe-realm-path.ts` is what refuses anything
  that is not a same-app path — leading `/`, but not `//` and not `/\`, the two forms a browser
  reads as an origin, and no tab, newline or carriage return anywhere, which the URL parser deletes
  before reading. An open redirect on the console's sign-in is worth more to an
  attacker than on any tenant screen. It has three consumers (the completed sign-in, A-01's gate, A-19's `?from=`) and lives in `tools/` with a spec (task 203.5).

- **A record opens in a dialogue, a row carries its actions, and a paged list offers a size** (task
  170; `design_spec.md` §5.2's preamble, the owner's four decisions of 24 Sep 2026). The list keeps the
  full width and the record — or a form creating one — is `@easyesg/ui`'s `Dialog`, mounted while the
  address names it; the row's last column is `shared/row-actions.tsx`, given `items` only where some row of the table has a ⋯; a filter is
  `shared/filter-bar.tsx`; and `IndexView` requires `onPageSizeChange`, so a paged list cannot ship
  without the size choice. **Below `wide` the console adapts** (UX-77 as amended): the navigation is
  `ConsoleNav`'s icon strip down to `medium` and `ConsoleDrawer` in the bar below it (25 Oct 2026), and a screen
  reflows with Tailwind's `sm:`/`lg:` prefixes rather than hiding anything. At `wide` the operator may fold the
  sidebar to its strip, and the console remembers it in that browser (`use-sidebar-collapsed.ts`) — in `localStorage`,
  which the tenant site's cookie policy lists, so **a browser store added or moved here is a change to that policy**:
  `apps/web/src/lib/cookie-inventory.spec.ts` reads this app's source and fails until the inventory says so (OQ-27,
  amended 26 Oct 2026). **Padding on `Panel` does nothing** — its module CSS is unlayered and beats every
  Tailwind utility — so a panel takes its own padding or none.

- **A screen's code and its reads start beside the session probe, not after it** (task 277.1; `architecture.md`
  §12.5.6's task-277 row (2), (3)). The router starts a route's chunk and its `loader` only when every guard above has
  answered, so **a `loader` here waits for the probe and is the wrong place**. `_realm`'s `beforeLoad` calls
  `openScreen(matches)` first: `app/opening/` starts the chunks and each route's `staticData.reads`, then keeps the
  answer from being asked for again when the screen mounts over it. **A route that ships a screen declares its
  `reads`** — the query the screen itself draws, wrapped in `openingRead` — or is named in `opening-reads.spec.ts` as
  reading nothing. Declare only what every opening of the address makes: never a record its search opens, never a read
  that needs another's answer — and what the address itself settles is no such read: A-04 starts its pair's two reads
  when the address names the pair (task 278.3). Several of these are in the access log, so one opening must stay one request, which
  `e2e/admin/screen-opening.spec.ts` counts on the built console for each address. **A sign-in goes through
  `holdSession`**, which drops what was read before it: a visitor's refused reads would otherwise be the first thing
  the operator is shown.

- **A read the api records takes `RECORDED_READ`** (`realm/queries/recorded-read.ts`; task 278.1, project owner;
  §12.5.6's task-278 row (1)): the client's defaults read everything on screen again when the tab is returned to, and a
  read through the cross-tenant role leaves a row in `audit.support_access_log` each time, saying somebody looked when
  nobody asked. So a query whose endpoint goes through the api's `AdminReadOnly` spreads it, last, and its screen shows a
  colleague's change at the next opening, page, filter or write. A poll a query sets for itself is unaffected: A-07 still
  polls while something waits, a run while it moves. **`e2e/admin/recorded-reads.spec.ts` counts the log's rows**, not
  which reads are recorded. **A new screen joins no list since task 298**: `e2e/admin/support/console-addresses.ts` reads
  the route tree and each screen's tabs. What it does owe is a row in `filled-lists.ts` for a table a fresh stack leaves
  empty, or a line in `page-frame.spec.ts`'s `NO_TABLE` saying why it draws none.

- **A write is busy until the read that brings its next revision lands, and for no other** (A-17's and A-18's rule; on
  A-04 and in A-08's role editor since task 278.2, row (2)): await that one query's key, `void` the rest of what the
  write changed, and name each — never a scope that holds every read of the screen. A write that leaves for another page
  waits for none.
  `taxonomy-console-section.spec.tsx` holds every read after a write and frees one.

- **Each route gives its screen's words, and they load with the screen** (task 277.2; row (5)): a module-level
  `const WORDS = { … }` of `~/messages/ro/*.json`, handed to `<ScreenWords platform={WORDS}>` around the section. **An
  import of one of those files anywhere the first load reaches puts that screen's words back in it** — the chrome, a
  provider, a `realm/` component — so a set the chrome or several screens need lives in `console.json` or `names.json`.
  `src/test/screen-words.spec.ts` walks each route's imports and refuses a file its screen never names and a word no
  file it gives holds. That second one is the dangerous one: a missing word draws as an empty string here, never as its
  key. A spec takes the whole catalogue from `~/test/whole-catalogue`, which nothing outside specs may import.

- **This chrome has no organization selector, and must not grow one.** D-5 gives a Platform
  Administrator no standing access to organization data. A selector here would be that standing
  access arriving as a convenience.

- **The console nav is presentation, never the boundary** (task 67.1). It shows an operator their
  own realm's section, and only destinations whose screen renders — `realm/tools/console-sections.ts`
  holds both rules and the destination table, which holds A-02, A-03, A-23, A-04, A-05, A-06, A-08, A-07, A-18, A-17, A-21 and A-24 for a Platform Administrator, each shown only to an operator whose roles hold its permission (task 67.13). A hidden link refuses nothing:
  `AdminRealmGuard` (task 67.3) is what stops a Billing Operator reaching A-02 by typing its
  address. **A screen that ships adds its destination in the same change**, with its label under
  `realm.chrome.destinations` — the table's type will not accept a key the catalogue lacks. **A-19 is
  the one screen that does not**, by decision (project owner, 14 Sep 2026, task 151): it is the
  operator's own and belongs to neither realm's section, so it is the account menu's first item.

- **`defaultPreload: 'intent'` is safe here and is not in the tenant app.** Every admin route is
  already behind the realm guard; preloading a tenant route can warm data the viewer may lose
  rights to. Do not copy the setting in the other direction. **It warms a screen's code and never its data** (project
  owner, task 277): a queue is read when it is opened, and a hover must not write to the access log.

- **A library default is user-facing text nobody wrote.** Unset, TanStack Router renders its own
  hardcoded English "Not Found" — which the JSXText ban structurally cannot catch, because the
  literal is in `node_modules`. `app/providers/`'s two fallbacks exist for that; the same applies to any
  library you introduce that renders words.

- **The token cascade is `packages/ui`'s and this app defines none.** §12 is "same tokens, same
  primitives, deliberately different composition". A second token file here is what UX-127 calls a
  defect. Tailwind loads first, tokens after, so the token layer wins a collision.

  **Compact density is `packages/ui`'s, and since task 67.2 it has steps.** `[data-density="compact"]`
  is declared on `<html>`, and `tokens.css` redefines space steps 4 through 8 under that selector
  (architecture.md OQ-44).

- **Nothing pushes here — and the platform does push, which is why this is worth saying.** Every
  queue, migration run and exception list polls; `refetchInterval` is the shape of every screen in
  `features/`. AD-15's socket accelerates two tenant surfaces and **the console is not accelerated**
  by that decision's own scope: the upgrade admits only the tenant origin and its ticket is a
  tenant session's (NFR-65). `providers.tsx` says so; accelerating a console screen is an amendment
  to AD-15. `staleTime: 0` is deliberate — an admin read is
  operator-driven and cross-tenant, so a stale queue is a wrong decision rather than a slow one — on focus too, except
  for a read the api records (`RECORDED_READ`, above).
  Retry is capped at 2 against §12.5.6's rate budget.

- **The folder rules bind this app, and it meets them since task 135** (the `one-kind-per-folder`
  skill; the owner scoped it to *web and admin* in task 132). The current shape: `realm/` is `api/ · components/ · queries/ · tools/`, `app/` is `entry/ · providers/ · routes/ · styles/`, and the `src/` root holds only folders. The unbuilt feature scaffolds keep one `index.ts` — four of those barrels
  are what `prove-boundaries.sh`'s admin fixtures import, so they go only when a fixture is
  repointed. A built feature here takes the tenant app's three kinds with the wire half named for
  how data arrives: `components/` renders, `tools/` is pure, **`queries/`** holds the TanStack Query
  definitions where `apps/web` has `actions/`.

  **It has a failing state**: `src/test/folder-shape.spec.ts` walks every directory under `src/`
  and names the offender. **Two exemptions, both the router's and each listed rather than
  patterned**: `app/routes/`, which is TanStack's file tree (`_realm.tsx` beside `_realm/` *is* how
  it spells a pathless layout) and is not entered, and `route-tree.gen.ts`, the one file the router
  generates beside `app/`'s folders. **The root is not exempt**: nothing places `main.tsx` there but
  `index.html`, which this project wrote. Proven to bite by a stray file at the root, in `realm/` and
  in `app/`, and by a folder added to a scaffold — and not to fire on a file inside `app/routes/`. **What a file holds has
  one too since task 299**: `src/test/file-shape.spec.ts` refuses a file that declares two components, and a file under a
  `shared/` whose docblock names neither that folder nor the admission test.

- **A list is `memo()`, and what it is handed must hold still** (task 278.4; §12.5.6's task-278 row (4)), since no compiler
  is doing it for you: `reactCompiler` is off across the repo with a recorded reason (AD-9). Opening a record is a change
  of address, so the whole screen renders, and a list redraws every row unless each of its props is the object it was.
  Three habits keep them so: the route passes `useSearchChange(Route.useNavigate())`, whose one function takes **a change
  of the address, never an address** — `onSearchChange((current) => withEntry(current, id))` — so no callback closes over
  the search; the section `useMemo`s what it reads out of the answer; and a list takes the values it draws, never a view
  that also holds the open record. **One inline callback undoes it silently**, which `src/test/list-redraws.spec.tsx`
  fails on: a new list screen joins its table. Elsewhere nothing is memoized by habit. Every component here is a Client Component (about 140 `.tsx` files outside `app/routes/`) with **no server tier to absorb a render**, which is where the `vercel-react-best-practices` skill's `rerender-` and `client-` categories land; its `server-` and `async-` categories are the tenant app's half — see the root `CLAUDE.md`'s "Project skills".

## Before you call it done

The root `CLAUDE.md`'s "Closing a task" says which gates a close runs. Everything in `apps/web/CLAUDE.md`'s "Before you call it
done" applies here too — load `vercel-react-best-practices` and read the diff against it, load
`vercel-composition-patterns` when a component API grows, load `one-idea-per-file` and
`one-kind-per-folder` whenever a file is added, split or moved under `src/`, re-read these traps against what you
wrote, check the screen against its `A-nn` row in `design_spec.md` §5.2 and its artboard in
`design/screens/EasyESG Admin Console Screens.dc.html`, and say what you did not apply and why.

Two checks this app needs that the tenant app does not:

- **Romanian is formal — UX-135, "every surface, without exception".** *Dumneavoastră*, no
  exceptions, and this console is where that rule was found violated wholesale. A new string in
  `messages/ro/` is the moment to check.
- **The e2e project runs against the built bundle, cross-origin.** `pnpm e2e:web` includes it. A
  change that works under `start:dev` and not under `vite preview` is a build-time/runtime
  difference, and this app has one class of those: `VITE_*` inlining. **That
  inlining is why the suite shares this app's dev port** (task 102): a suite on other ports would
  need a second console built for them, and the suite should test the build that ships. So
  `pree2e:web` stops your dev server first, and you start it again when the run is done.
