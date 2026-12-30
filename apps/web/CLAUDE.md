# apps/web — working notes

Scoped to this package. The root `CLAUDE.md` still governs — the doc set and its precedence, the
open-question protocol, version pinning, SOLID and clean-architecture rules, the timestamp and
user-facing-text conventions. This file carries only what you need in your hands while editing
**here**: the shape that exists on disk, and the traps that shape has.

`docs/architecture.md` is authoritative for every decision below, and `docs/design_spec.md` for
every screen. Cite them; do not re-derive them.

## Current state

Identity, organization, periods, reports, entities, the wizard with its validation, the calculator, the notification centre and
the profile are live, and preview and export since tasks 43 and 47, and S-12's change history since task 84, and S-29 the marketing home since task 74, and the help centre since task 77; checkout and billing are the
nine addresses `AddressNotice` answers for — every one of them signed in, so the state's signed-out way back is drawn for no address today. What exists: 62 page routes across twelve route groups,
12 layouts, a not-found boundary, 11 route handlers, the next-intl wiring, 22 feature folders (19 built),
5 boundary rules with fixtures, `features/identity/` on `@easyesg/ui`'s FocusShell with self-hosted
fonts in `globals.css`, and `e2e/web/` at the repo root driving every journey in a real
browser (`pnpm e2e:web`).

**Live screens** (tasks 20 … 36; 97 … 131 for the chrome and the refactors): S-01 register and sign-in with its factor
step and provider buttons, S-02 verify, reset and set-password — confirming signs in the browser that registered, whose waiting page goes on by itself, since task 308 —, S-03 the invitation landing, S-04 create organization — since task 116.5 asking the type, a company or an advisory firm, the firm founded with no reporting entity, and since task 245.3 a monitoring organization third, landing on S-44 —,
S-05 home — drawn as `EasyESG Workspace.dc.html`'s artboards since task 255: the board and its rail, the attention card with an administrator's invitations, the resume card's module strip, the table, and since task 312 a company with nothing yet met by one card that starts its first report —, S-06 reports — a filed row naming the day it was filed, counting its files and downloading the latest since task 216 —, S-07 the wizard shell with autosave and the B1–B11 disclosure forms — a carried value confirmed unchanged since task 191, a computed figure rounded to the places its field is served and a share shown as a percentage since task 211, a text counted against the 32,767 characters one EFRAG template cell holds and refused at the field past it since task 259, a report on an archived entity read-only with the archive named as its cause since task 214, and since task 95 a conditional field's note naming the B1 answer that brought it and a hidden answer's notice where it stood, and since task 78 the report's scope changed on the report itself — *Add C1 – C9* beneath a Basic report's list, *Remove the Comprehensive Module* in the bar's ⋯ behind its consequence dialogue — with B1's basis for preparation shown as the scope rather than asked —, and since task 79.1 C1, the first Comprehensive form, opening with the day the module was added until it holds an answer, and C2 since 79.2, and since 79.3 C3 — each emission asked at its base and target year beside B3's figure, shown read-only, with the change sought and the change so far worked out from the answers the wizard holds — and since 79.4 … 79.9 C4 … C9, the Comprehensive Module complete: C5's and C9's ratios worked out from counts beneath the fields, and C8's benchmark exclusion from four yes/no questions drawn as the boolean cards are (`YesNoInputControl`), every step in the standard's presentation order since task 79.6, and since task 80.1 a follow-on asked after its yes appearing beneath it as the answer is stored — the step read again when an answer that governs another field on it changes (`use-follow-on-reread.ts`) — with its note naming the module its answer is in, and C3's transition plan by sector — S-39 the creation flow, asking the scope since task 78, S-13 entities — an activity of the classifier's earlier revision shown with what it became and replaced there, the list marking a company that holds one, since task 297 —, S-14
periods, S-15 organization profile, S-16 users and access, since task 289 four views under one row of tabs — *People*, *Advisors*, *Monitoring*, *Support access*, each an address, a firm or a monitor seeing the first and the last alone — and a page per running grant, a firm's and a monitoring organization's, beneath its tab (`organization/access/`: `frame/` draws the tabs, an old `?panel=…` address leads on through `tools/moved-panel.ts`, and the poll is one on every view); *People* with, since task 50.3, its reminder panel — and since task 116.6, for an advisory firm, a *Clients* column and a row action choosing each colleague's clients (`?panel=clients&person=<account>`), its reminder withdrawn and since task 119, for a company, the *Advisors* view — each firm waiting, active or declined, its review starting from no entity ticked and the single-use access code, generated on a press inside its dialogue and shown once (`organization/access/components/advisor/`, `?panel=review|code`), and a firm's page with an active grant's entities, last day and the firm's people able to enter, its change and its revocation (`?panel=change|revoke`) —, S-41 the advisory firm's request for a client since task 116.7 — by the administrator's address or, since task 119.5, the client's access code — reached since task 118.1 from S-40, its Back bar and *cancel* leading back there, and since task 293 one white card, S-45's too (`shared/request-page.tsx`, `request-card.tsx`, `sending-steps.tsx`), the client counter beside *send request* —, S-40 the client roster since task 118.1 — the firm's *Clients* entry and Home, every client in its six states with the entities a grant opens, its expiry and an active entry's plan, one control on each row since task 293: *enter* through the switcher, its joined menu ending the engagement; the withdrawal of a request; or *ask again*, back to S-41, on a closed entry whose client has no live one (`askableAgain`) (`features/advisor/`, split per screen into `roster/`, `board/` and `request/`; a firm's workspace sections are `FIRM_SECTIONS`, and S-05's overview is not drawn for it) —, S-42 the client board since task 118.3 — each open period of each granted entity, the soonest deadline first, a client whose read failed named with its own retry and a client with nothing opened named with no rows, and since 118.4 *Export to Excel*, fetched through the pass-through so a refusal is said rather than saved (`client/client-board/`), its completion since task 293 a thin bar beside the percentage, S-47's own (`shared/completion-percent.tsx`) —, S-44 the monitor's client roster since task 245.3 — the monitor's *Clients* entry and Home (`MONITOR_SECTIONS`), S-40's Index skeleton over `lib/relationship-roster.ts`, which both rosters read, a waiting request saying it is not registered and where it was invited, the ⋯'s end, withdrawal or — since task 293, by S-40's rule — *ask again*, to S-45 with the name filled in (`?again=<entry>`), and *add a client* for the Administrator alone, an officer's roster cut to their clients by the api (`features/monitor/roster/`) —, S-46 the monitor's report requests since task 247.2 — the monitor's *Requests* section, S-44's Index skeleton over every open request with its client, year, scope, due date and whether a report was named, never which; *ask for a report* over the granted clients, and each row's change and withdrawal, in dialogues the address names (`?panel=ask|change|withdraw&request=<id>`, `features/monitor/requests/`) —, S-47 the portfolio progress board since task 250.1 — the monitor's *Progress* section, each open request's client, year, scope and due date, its state as one of five words and beside it the completion its named report shares *from a draft* or *from a filed report*, the counts of each state above the list, tiles in their states' colours since task 293, the state facet and the search applied in the browser over the api's whole board, *Open the report* through the switcher, disabled with its reason where no report is named (`features/monitor/progress/`), and since task 251.2 *Send a reminder*, every member's — the api cutting an officer's board to their clients — — a dialogue the address names (`?panel=remind`) ticking among the rows the api marks `remindable`, with an optional note of 500 characters, each reminded row saying when beneath its state —, S-48 the combined figures since task 250.2 — the monitor's *Figures* section, a row per named request of the year the filter holds, a sortable column per figure in its unit, the columns chosen in a dialogue and held in the address with the year, the source, the search and the order (`?columns=`, `?sort=`/`?dir=`), the totals per column and unit a view of their own since task 293, *Totals* (`?view=totals`), and every figure rounded once to the places the api serves (`tools/figure-text.ts`) (`features/monitor/figures/`) — and since task 250.3 *Export to Excel* on both, fetched through the pass-through by `client/workbook-download/`'s `saveWorkbook`, one press for these two and S-42 (`shared/use-workbook-export.ts`, its button in the toolbar and its notice above the list) —, S-07's notice naming each organization following the report since task 247.2, read on its own boundary with no fallback —, S-45 adding a client since 245.3 — the company's easyESG name and an administrator's address, the answer saying whether the request reached the company or the company was invited (`features/monitor/add/`) —, S-16's *Clients* column for a monitor's officers since 245.3 — *all clients* until limited, the dialogue's first choice (`officer-clients-form.tsx`, `monitorRegion` in `tools/firm-staff.ts`) —, S-16's *Monitoring* view for a company since task 246.2 — each monitor waiting, active or declined, and an active one's page with its open report requests — each with its year, scope and due date, *awaiting your answer* or the report named, named, renamed or no longer shared from the request's own control (`?panel=monitor-name|monitor-unname&request=<id>`, task 247.2), the choices the api's reports of that year at the scope or wider —, last day and officers able to open it, its review granting read-only with an optional last day or declining with a reason, its revocation, and the record of openings paged by `?openings=`, that organization's on its page and the whole at the view's foot (`organization/access/components/monitor/`, `?panel=monitor-review` over the view, `monitor-revoke` over the page) —, and since task 118.2 the switcher listing a client entered through a firm with *Through* the firm in place of a role, S-09 since task 39.1 —
invoice lines by source and site, each a card since task 291 under *What goes back to B3*, the monthly form, every line through the wizard's queue — and since 39.2 what they
come to, each line's derivation at its own address, *use these figures in B3* and UX-44's notice, and since 39.3 UC-34's
acts — a line's tonnes replaced with a reason on S-09, and on S-07's B3 a scope replaced, explained or put back — with,
since 39.4, the person who made each replacement named beside it, and since 204.2 its spreadsheet import — an `.xlsx` or `.csv` read in the browser by `client/spreadsheet/`, its columns and values matched, the rows it cannot read reported, each readable row queued as a typed line, S-07's fields with their verdicts where they are answered, live, since task 42.1, S-08 since 42.2 — the validation panel beside the step at `wide` and a sheet below it, *Check my report*, and the run's roll-up on S-07's list, S-05 and S-06 — with each finding an address that lands focus in its field since 42.3 — a finding on the entity's IDNO, which no step holds, at S-13's record since task 210 — S-26 notification centre
with, since task 37.3, its category filter, and since task 289 its notices under their days,
S-10 since task 43.2 — the report as its document, the api's rendering framed with no script in the account's export
language until another is chosen, its pages opened in the frame, and since task 291 the one on screen marked and the omissions counted beside their page, reached from S-07's *Review the report* — S-11 since task
47 — the export dialogue's two decisions with the caveat beside a language whose labels carry no EFRAG standing, the
warning listing a report's unresolved findings and the export that acknowledges them, the file watched until it is ready
through the pass-through, the history with its download per file, and the filed mark made and withdrawn, reached from
S-07's and S-10's *Export* — S-12 since task 84 — a field's, an entity's or the organization's change history in a
non-modal panel at the window's end, every entry worded by the api, opened from S-07's field footer, S-13's side column
and S-15's attribution line for an editor or the administrator (`features/history/`'s `HistoryScope` decides) — S-27 profile,
languages and notification preferences, the categories a grid of channels since task 289, S-28 credentials, two-step verification set up in three steps since then — both since 24 Sep 2026 under the account
layout's rail, as their artboards draw them, rather than the workspace band, and on a phone under a menu of the two (`shared/account-compact-menu.tsx`) — S-35 organization unavailable, S-36
complete your account, S-37 choose organization — since task 267 saying why a firm's person was taken out of a client, and since task 248.2 why a monitor's officer was —, S-38 unsubscribe from an email, S-49 the review of a migrated report since task 67.20 — the move, the fields it touches by label, and the Organization Administrator's two decisions, the put-back behind its consequence dialogue, opened from a breaking run's notice and from S-06's status cell —, S-43 accept the terms since task 195 —
the documents owed with their standing and the acceptance S-01's register step carries too, a required checkbox; S-29 the marketing home since task 74.3, redrawn by task 305 — eight bands, edge to edge, under a bar of its own (`features/public/marketing/components/frame/`, the public band staying over the legal set and a visitor's help centre): drawn scenes with the leaf and trees, the opening's drawn apart for a phone (task 306), *Try a question* answered on the spot, the eleven topics by plain names of the page's own, the steps and the topics each a carousel on a phone of which only the steps play (`shared/marketing-carousel.tsx`), light in both schemes, never saying *VSME*, and no pricing section until task 222 — **the one page the build prerenders**, per locale, revalidated hourly (task 74.4), its canonical beside its alternates in the `Link` header (task 74.5); S-30 the legal set since task 75 — the cookie policy, and the terms and the
privacy notice naming the platform operator A-21 keeps, each with its standing — approved by counsel, and no longer marked provisional, since task 226 — its contents docked beside the text at `wide` and kept in view; S-32, S-33 and S-34 the help
centre since task 77 — the library by topic, narrowed on the server by a GET form's topic and words, an article in the reader's language
with each part of one that fell back to Romanian marked in its own, its body read from the store's Markdown subset by
`tools/article-markdown.ts` with no library, and the request to support with its reference on screen, a member named from the account
rather than asked — under the chrome the session calls for, `(help)`'s layout choosing between the public frame and the global tier, with
help the first action in every chrome (UX-109) — and since task 227 drawn as `EasyESG Help Centre.dc.html`'s four artboards: S-32's opening — the
visitor's in the band's pine, a member greeted by name under the workspace tier (`(help)/(centre)`) — its search, the topic cards,
the visitor's first-report questions and the right-hand column; S-33's trail bar, contents marking the section in view, the short
answer above the sections and *Read next*; S-34's form as a card with the topic as six choices and support's mailbox at its foot, and since task 228 support's promise — its office hours on S-32's two cards, and S-34's *When you will hear back* with the reply to expect if sent now, worded by `help/shared/support-words.ts`; since task 229 an article naming its place — *Applies to*'s modules by the exported report's names, its fields as the api labels them and its taxonomy version — its reading time and *Updated* day on S-33's meta line, *Read next* and S-32's rows, a disclosed row's one line, its Markdown's table, quotation and warning, and *Save as PDF*, the browser's print over a stylesheet that prints the article alone with every disclosed section opened; since task 230 S-33's reading, posted by a client island's effect through a Server Action once the page has loaded, so a prefetch counts nothing, and a member's *Asked most this month* beneath the topic cards, ranked rows over the api's thirty days; since task 231 *Did this answer your question?* at the article card's foot, a client island whose press locks both answers, the month's line from the twentieth vote and *Write to support* after a no; since task 232 a search recorded once its results load, by a client island as the reading is, a member's *Others searched for* — the searches an operator chose on A-23 — beneath the search, and *Nothing here answered it?* in both readers' right-hand column, a form `action` sending what the reader types with nothing naming them; since task 233 a member's *Platform status* after *Ask a person* — what an operator published on A-24, its window in Chișinău time, read on the server in the interface's language and left out where it cannot be read; since task 234 *Take away with you* after it and a visitor's *Free to download* after *Ask us directly* — the three files in the help's language, each row a link that saves one through `app/api/v1/content/help/downloads/[key]/file`, the one route handler that forwards with no session; since task 235 the bands' *Help centre* carrying the screen it was pressed on as `from` (`lib/help-origin.ts`), which every link, the search and the language choices inside the help carry on, a member's *Because you have a draft open* — the report the origin names or the open one changed last, its module as S-07 names it and three of the module's articles, with *Back to* it — and *Saved* above the topic cards, and on S-33 *Apply this to your report*, opening the first of the article's fields the draft leaves unanswered at its address (`lib/field-href.ts`, moved out of the wizard with `lib/module-names.ts`), with *Save this article for later*, a form posting to a Server Action; since task 236 S-34 asking a member for a report and its section, starting from the one the help was opened from, setting out under *Sent with your message* everything that travels — the role, the report's versions, the interface's language and the browser, which the route reads from the User-Agent and summarises — matching the library *While you write* in the browser, and keeping the question in `localStorage` per account as it is written and by *Save as draft* until it is sent (`client/support-draft/`, the cookie policy's 1.1), with every *Write to support* inside the help carrying the origin; since task 237 a member's *Attach a file* beneath the question — up to five files, 20 MB together, each judged by its bytes at the control as the api judges it (`tools/weigh-file.ts`), a refused one named in an alert — sent from the browser as multipart through the pass-through rather than by the Server Action, with the confirmation saying the files are checked before support opens them, and support's link to a clean file, `/mail/attachment/{token}`, a Route Handler outside the proxy's matcher beside the one-click unsubscribe, forwarding to the api with no session; since task 239 S-34's *When you will hear back* leading with the median working time to support's first answer over the last 30 days, served beside the channel and drawn from five answered requests, and a signed-in reader's *Your earlier requests* beneath it — each request's first line, its status word with its colour and when support last changed it, today's and yesterday's by the time — with *Your earlier requests (n)* at the bar's end leading to it;
the help's language chosen apart from the interface's (`content` in the address) on S-32 and S-33, and *Help centre* marked
current in both bands; S-31 the cookie choice since task 223 — a banner on a first visit to any screen, fixed at the foot of the
viewport with its height reserved beneath the page, *Cookie settings* in every footer and on the cookie policy, each
answer recorded by the api and kept in a cookie the page's own script reads, mounted once by the locale layout as a
client island **beside the page, never around it**, so the home stays prerendered and a streaming page hydrates
untouched (`features/public/cookie-choice/`); §4.2's global tier with, since task
83.2, the organization switcher, and the workspace tier with its drawer, and since task 67.9 UX-124's support-access
banner across every signed-in screen, and since task 50.2.1 the band's notification bell with the unread count, polled
every minute, and its row in the compact drawer, the bell opening the panel of the latest notices since 50.2.2. **Drawn as the design review
drew them since task 288** (`design_spec.md` §4.6, §4.2): S-05, S-06, S-39, S-13, S-14, S-15, UX-124's card and bar, and the account menu, with its
*Appearance* kept on the account; **and since task 289** S-16, S-26, S-27 and S-28; **and since task 290** S-07's step — a card per question under one line counting the answered, with *Show only what's left*, its foot a quiet row, the energy and waste totals worked out and never typed, a stored code never shown — with S-08 beside it, in view as the step scrolls, and the reader's own group of modules alone unfolded; **and since task 292** each of B1's sites as one card, found by its address and placed on a map, and a subsidiary's registered address found by the same search. **S-39 is one page since task 312** (`architecture.md` §12.5.6's task-312 row): the company stated where there is one, the year chosen from the last five and the next and opened with its report in one request, its dates changed and its due date given in place, the versions it would pin read as the year is chosen (`client/period-versions/`) — so nobody opens a period on S-14 to start a report, and S-14's return to S-39 is gone. **Since task 314 it asks an administrator for what the chosen company's record lacks** — the IDNO, the legal form and the activities, none required — and sends it in the same request (`creation/tools/company-details.ts`). **Each list of S-07 with an *Add* has a *Remove* since task 313** (B1's sites and subsidiaries, B4, B7, B8 and B5's sites with B1's), and S-07, S-08 and S-09 number a row by its place. **Not live:** those nine addresses alone.

`docs/archived_tasks.md` says what each closed task shipped and `docs/task.md` what each remaining one must. What follows is what a reader needs in hand for each live slice, grouped by
the seam it sits on rather than by the task that built it.

### The seam to the API

**Transport decision (task 20):** unauthenticated identity calls travel by **Server Action** —
the Next server tier calls the public API as the ordinary client AD-9 says it is.
`src/server/api/api-client.ts` is the full client seam: `api.get / getList / post / postList / put / patch / delete` — `postList` since task 247, a write answered by a list,
each returning one `ApiOutcome<T>` (envelope unwrapped — `messages[]` included, because
`WARNING` is how AD-5's `allow_with_warning` reaches a caller — problem+json as received,
a 204 or an empty 202 as Ok-with-no-value — a 202 carrying the envelope is read, since task 47.4's export request answers
its record (`answersNoBody`, in `@easyesg/contracts`, shared with the console) — network/timeout/gateway failures as `unreachable`). List queries
are built by `src/lib/pagination.ts`, the typed inverse of the API's `ListQueryInterceptor` —
its grammar has no escaping, so the builder throws on a value containing `|` or `,` rather than
letting it parse as extra groups. **Note `API_BASE_URL` already carries `/api/v1`**, so client
paths are version-relative (`/auth/register`). Byte streams (export re-download, FR-53) are
deliberately NOT this client's job — they pass through `src/app/api/[...path]` byte-for-byte,
live since task 22 (see "The session tier" below).

Two rules hold around that seam (post-close review, 20 Aug 2026 — iftamaster's
`GeneralAxiosRepository` is the reference shape):

- **Ambient request context is assembled at the seam, never at call sites.** the seam (`send` in `api-client.ts`) resolves the locale itself and puts it on `Accept-Language`; an action repeating
  `await getLocale()` is the violation. Since task 22 the access token is the second piece:
  read from the sealed session cookie inside the seam, attached as the bearer whenever a
  session exists — and **never rotated there** (see the session trap below) — `detachedApi`, which withholds both, has two callers, each running before a request scope exists: `proxy.ts`'s refresh exchange, and since task 252 the offered locales (`server/data/locale-offer.ts`), a public read the proxy routes by.
- **A response body is validated, never cast.** `readResultObject` / `readResultList` / `readProblemDocument` — `@easyesg/contracts`'s `outcome.ts` since task 23, read by `api-client.ts` — check the members they return, the way
  `VerificationEmailHandler.readEvent` does on the worker. A blind `as` reads a missing `object`
  as `undefined` and a screen renders that as *empty* — a silent wrong answer, not an error. An
  unusable body becomes `unreachable` (same fact and same remedy as no answer, and the copy
  already exists in three locales); a problem document is *repaired* instead, because RFC 9457
  makes every member optional and dropping it would replace "the address is taken" with "try
  again later". The thrown reason is developer-facing and names the shape, **never the body** —
  it may carry personal data (NFR-30).

- **One outcome shape end to end, its discriminators a closed vocabulary.**
  `API_OUTCOME` (`as const`, derived union — the root `CLAUDE.md`'s closed-vocabulary rule) and `ApiOutcome<T>` live in `@easyesg/contracts` since task 23, the console being the second reader, and `src/lib/api-outcome.ts` re-exports them so the app's imports keep one home; the outcome travels unchanged from the api client through the action to the component; the action only projects the
  value with `mapOutcome`, which owns the failure passthrough. A scattered `'problem'` literal
  or a hand-written `if (!result.ok) …` translation block is the defect this replaced. Specs
  may still pin the literals — they are the RSC wire values, and must break if a constant's
  value is renamed.

**The outcome-to-notice translation itself lives in `src/lib/notice.ts`** — `successNotice`,
`failureNotice` and `noticeFromOutcome`, pure and copy-free. It exists because three screens had
grown their own copy of the same per-member RFC 9457 fallback and two had already drifted. Reach
for it whenever a screen holds an outcome in state; render `problem.title ?? …` inline only where
the "what now" is a **node** that navigates, which `Notice.action: string | null` deliberately
cannot hold.

**A refusal's "what now" comes from the API, not from the screen** (same review, extended 27 Aug
2026). `Callout`'s `action` is required by §11.5 — feedback ships with three parts — so every screen
was passing *something*, and four passed a catalogue sentence that duplicated a clause already
inside `problem.detail`: `identity.sign_in.credential_invalid` ends *"Verificați datele introduse și
încercați din nou"*, and `signIn.problemAction` said the same thing again underneath it. On a
throttle refusal the duplicate became a contradiction — the API's "wait a few minutes" above the
screen's "try again now".

**`action={null}` is now how a screen says the next step is already in the message.** The slot stays
required so it cannot be forgotten; `null` is a visible decision where a fixed sentence was one
nobody had taken. Pass a node only where this screen owns a remedy the detail cannot express —
in practice one that **navigates**, like the lockout's reset link. `confirm-email` and
`accept-invitation` are the correct shape and were left alone: they use `problemAction` as the
*label of a link*, which is the legitimate case, not the defect.

**These rules bind `apps/admin` too** — a rule here about `Callout`, `ApiOutcome` or catalogue copy is a rule about the console; the root `CLAUDE.md`'s "A rule is applied where it holds, not where it was found" carries the general form.

**Read a provider through the contract's enum, never as a `string`.** `providerLabel` and
`providerGlyph` take `SocialProvider`, so an unnamed provider is a compile error at their `Record`
rather than a raw slug rendered into a sentence. `features/credentials/tools/credentials.ts` **re-exports**
`LinkedProvider` and `TotpState` from `@easyesg/contracts` rather than restating them: the
a restated copy had widened `provider` to `string` and let a raw slug through — the drift that package exists to prevent.

### The session tier

**The session tier** (task 22). S-01 sign-in and S-02 reset/set-password reach the API
through Server Actions like registration does; sign-in seals the whole AD-12 session — both
tokens, expiries, the identity block — into ONE httpOnly `easyesg_session` cookie
(`Secure; SameSite=Lax; Path=/`, AES-256-GCM under `SESSION_SECRET` — OQ-33, closed
21 Aug 2026, architecture.md §12.5.6) and writes `NEXT_LOCALE` from the profile preference
(OQ-32). `src/server/session/session-codec.ts` is the pure seal/unseal; `src/server/session/session.ts` is the
request-scoped tier (read, establish, destroy, single-flighted refresh);
`src/app/api/[...path]` is the real pass-through — same-origin proof on writes, 401 without a
session, rotate-if-expiring, then forward with the bearer and stream both bodies untouched.

**§4.3's post-sign-in branch** (task 25.4). `features/identity/shared/tools/post-sign-in.ts` holds the
rule — none → S-04, one → S-05, several → S-37 until one is chosen and S-05 after (task 83.3,
`design_spec.md` S-37; `shared/organization-choice-gate.tsx` answers the same state on any workspace or
wizard address, reading the proxy's `REQUESTED_PATH_HEADER` to carry it) — and
`server/session/post-sign-in.ts` the seam that reads `/memberships` and applies it. Both sign-in flows exit
through it; a provider session is the same session (UC-05). Three things to know before touching
it: **`?return=` is honoured where the destination can actually render** (task 26.3), because a route inside
`(app)` needs a bound organization, which says nothing about one outside it: S-03's
`/invitation/<token>` renders perfectly for a member of nothing and is the one deep link such a
person must be returned to. `rendersWithoutOrganization` reads `lib/route-access.ts`, which is the
proxy's own list — the gate and the branch must not disagree about which routes need a session;
**`null` memberships and `[]` are different answers** — could not read (S-35) versus belongs to
nothing (S-04) — **and an ended session is neither** (tasks 160, 161): the branch answers sign-in, or
never sees it, because the api client has already redirected; and **the rule carries no `server-only`** deliberately, since importing the
API client there would make every arm untestable outside a browser.

**A session the api has ended is answered once, by the api client** (tasks 160, 161; `architecture.md`
§12.5.6's task-161 row). The sealed cookie outlives a session ended elsewhere — a reset, *sign out other
devices*, a sign-out on another device — until its access token falls due and the proxy's rotation is
refused, so for up to fifteen minutes the proxy lets such a reader through and every request they make is
refused. Three things follow, and each has a failing state:

- **`server/api/api-client.ts` sends the caller to sign in, and nothing else does.** Any request it
  attached the session's bearer to — a read during render or a write from a Server Action — that is
  answered `authentication-required` or `session-expired` redirects to sign-in with the address the proxy
  stamped as `?return=` (`server/session/sign-in-redirect.ts`). **No screen and no data module carries a
  check**, and a new one must not: per-screen checks (task 160) missed two screens that read during render. The predicate is the
  problem *type* (`outcomeEndsSession`, `lib/session-standing.ts`), because a wrong password is a 401 too.
- **§4.3's branch has two readings.** `destinationForHeldSession` — S-35, S-37 — reads what the chrome
  reads, so an ended session redirects them exactly as it redirects the global tier. `observeHeldSession`
  reads through **`observingApi`**, which hands the ending back: UX-136's gate serves the form for it, S-02
  clears the cookie with it, S-03 offers sign-in with it. **Reaching for `observingApi` anywhere else is the
  defect** — it is a read gone back to answering *could not load*. A session in setup is asked through
  `GET /account/setup`, or S-36 and the gate would bounce an ended one between them.
- **The cookie is cleared only where a cookie can be written** — `accountStillSignedIn`
  (`server/session/held-account.ts`), called by S-02's two actions. Elsewhere the next sign-in replaces
  it, and the gate serving the form is what makes it harmless meanwhile.

**An account completing its setup** (task 155; §12.5.6's task-155 row). The sealed session carries
the account's `status`, and three places read it. `proxy.ts` sends an account `awaiting_setup` to
S-36 (`/complete-account`) from every address that needs a session, with `?return=` — **and carries
a rotated successor on that redirect**, because the rotation has already spent the refresh token and
a browser left presenting it reads as theft. §4.3's branch sends one there before reading
memberships the API would refuse it. And S-36's actions **renew** the session when setup completes
(`renewSession`), because a cookie still saying *in setup* would be turned straight back by the
proxy. Two things to know before touching it: **the step comes from the API's read, never from the
cookie** — `setupStepOf` over `GET /account/setup` — so a stale cookie changes where the proxy sends
a reader and never which step they see; and **on S-02's path the password step is served at
`/register/password`**, from a sealed grant cookie (`server/sealed/setup-grant.ts`, the factor
challenge's shape), because that account has no session until the password is set — **inside
`(session-issuing)`**, because completing it issues one, so UX-136's layout turns away a reader who
already holds a session. (Under a segment outside the group a signed-in reader could replace their session.) `route-access.spec.ts` compares that group's first segments with `SESSION_ISSUING_SEGMENTS`, which is why the step lives under `register` rather than a new segment.

**A registration waiting to be confirmed** (task 308; §12.5.6's task-308 row). The api answers a registration with a
grant that `server/sealed/registration-grant.ts` seals beside the address and the way back to an invitation, and
`signInFromRegistration` (`server/session/registration-sign-in.ts`) spends for a session. Two places ask for it: S-02's
confirm action, once the address is confirmed, and `POST /auth/session/registration`, which the waiting page polls
through `client/session/registration-watch.ts`. Three things to know before touching it:

- **The page is never told why.** It is told to wait, to stop, or where to go — so neither the address nor the grant
  leaves the server, and a refusal leaves the reader on the sentence they already had.
- **Every session that begins or ends here drops the grant** (`server/session/session.ts`, `end-held-session.ts`). A
  new way to begin or end one has to, or a page left open signs the previous person in at a shared computer.
- **The confirm action's success is a redirect, and Next rejects the action's promise with it.** `confirm-email.tsx`
  clears the waiting address on that path and rethrows; a `catch` that swallowed it would leave the reader where they are.

**In a browser journey, confirming in the page that registered signs in.** A setup that wants the sign-in form uses
`confirmFromAnotherDevice` (`e2e/web/support/session.ts`), which confirms as any other device would.

**A firm's person taken out of a client** (task 267; §12.5.6's task-267 row). The api client's third redirect, beside
the ended session and the acceptance owed: a request carrying the bearer that is refused `advisor-access-refused` sends
the reader to S-37 with `?refused=<standing>&client=<name>` (`lib/client-refusal.ts` writes and reads both, `server/session/client-refusal-redirect.ts`
sends), and with a reason S-37 renders over S-05 too. **The switch is the exception**: its refusal moves nothing and is
answered where it was asked, so `PUT /session/organization` goes through `switchingApi` — today the switcher, S-37's
choice and `resumeSession` — which hands that one refusal back. A new caller of the switch uses it too. **The api keeps
refusing until the reader chooses** (row (5)), so **nothing S-37 renders may read an organization's data**: the band draws
its organization-scoped parts only where a membership is active, and the support-access banners read only then — a new
read in the `(app)` frame follows the same rule, or S-37 sends itself to S-37. A firm's administrator is offered
*Send a new request* there (row (6)), which chooses the firm and opens S-41 — never a link, S-41 acting for the firm.

**A monitor's officer reading a client** (task 248.2; §12.5.6's task-248 row (e), (f)). The same redirect for
`monitoring-access-refused`, the address carrying `via=monitor` so S-37 words the monitor's standings and offers no new
request — `lib/client-refusal.ts` is the one reader of both kinds, an address without `via` still a firm's. **Inside the
client the role is `monitor`** (`ACTING_ROLE`, never a membership role), and the browser draws only what the api admits
it: `readsThroughMonitor` (`lib/membership.ts`) takes out the bell, the drawer's centre row, the support-access
banners, S-07's following notice and *Review the report*, and `MONITORED_CLIENT_SECTIONS` leaves the tier *Reports*
alone; *Home* and S-06 with one report open S-07; S-07 reads `READ_ONLY_CAUSE.MONITOR`, which outranks the lock and the
archive; S-11 shows its history and download alone. **`mayWrite` names the two writing roles**, so a fourth role reads as
not writing, and the trail and S-06's download ask `mayReadReportRecord`. A new surface in the `(app)` frame that reads
an organization's own data asks `readsThroughMonitor` first, or the officer's session meets a refusal.

**An account owing an acceptance of the terms** (task 195; §12.5.6's task-195 row (2)). **The web learns it from the
api's refusal and from nowhere else** — `legal-acceptance-required`, read by `lib/legal-acceptance-standing.ts` — and the
sealed session carries no such flag, unlike S-36's status: a release moves a version while sessions are held, so a flag
would be stale exactly when it matters. Two places answer it. **The api client sends the reader to S-43**
(`/accept-terms`, with `?return=`) from any request that carried the bearer, as it sends an ended session to sign in
(`server/session/legal-acceptance-redirect.ts`); and **§4.3's branch** reads it from the memberships read it already
makes, through `observingApi`, after setup and before every membership arm. S-43's two reads are the api's exceptions,
so it cannot loop, and `acceptTermsRoute` never wraps S-43 in itself. **The versions sent are the bundle's**
(`@easyesg/i18n`'s `LEGAL_VERSIONS_IN_FORCE`), on S-01 and S-43 alike — what the page displayed is what is recorded.

**Re-authentication over the preserved wizard** (task 92; `architecture.md` §12.5.6's task-92 row). A
session that ends under an open S-07 is re-established in a dialogue over the step, never by a redirect
(UX-38). `features/identity/reauthenticate/` holds the dialogue, its password and code stages, and under
`handlers/` the flow of three Route Handlers — `GET /auth/session` says whether the session is still
held and `DELETE` ends it, `POST /auth/session/password` and `/auth/session/factor` sign in again — with
`client/session/` as the browser's half. Three things to know before touching it: **its requests are Route
Handlers, not Server Actions, and the first reason is measured** — any cookie a Server Action sets or
deletes re-renders the current page (Next's `action-handler.js`), so the factor stage's challenge cookie,
written while no session exists, would re-render S-07 without one and unmount the dialogue it is part of;
the sign-out joins them because a Server Action posts to the page's own address, which the proxy gates
(read, not measured). **A field the dialogue focuses is not one the reader touched**: both stages validate
on submit, since validating on blur put the summary above *sign out and finish later* between its press
and release, and the click never landed; **the session's end is autosave's
state** — `session` beside `connection` in `autosave-state.ts`, ended by a flush answered `401` or by the
rail's and the exit's probe, and nothing flushes until the dialogue resumes it; and **the dialogue is bound
to the page's account** — it signs in the address the page was rendered for, refuses while this browser
holds someone else's session, and restores the organization the page was read under. A reload, a typed
address and the global tier's links still meet the proxy's `?return=`.

**FR-169's one-click unsubscribe** (task 52.2.2). S-38, `/[locale]/unsubscribe/{token}`, is a Focus page in
`(identity)` that **reads on render and switches only on a press** — a mail scanner prefetching the link reaches the
preview and never the switch. Its twin, `POST /mail/unsubscribe/{token}`, is RFC 8058's target, and **the one write
this tier forwards without a same-origin proof**: the caller is a mail provider's server, and the signed token is the
whole proof, naming one account, one category and one channel. It lives under `/mail`, excluded from `proxy.ts`'s
matcher like `/auth`, because the source locale is served unprefixed — S-38's Romanian path and a handler at the same
address would be one route. The flow is `features/identity/unsubscribe/handlers/one-click.ts`.

**The provider flow** (task 24). `/auth/social/{provider}/start|callback` are Route
Handlers OUTSIDE `[locale]` — they are the redirect URIs registered at the providers, so they
cannot vary by language, and they are excluded from `proxy.ts`'s matcher (locale negotiation
would rewrite them; the session gate would bounce the sessionless callback). The flow logic lives
in `features/identity/social/handlers/social-flow.ts`; the in-flight OAuth transaction (state, nonce, PKCE
verifier, intent, return path) rides in its own sealed httpOnly cookie
(`src/server/sealed/social-transaction.ts`, over the codec's generic `sealJson`/`unsealJson`), and a
successful completion calls `establishSession` exactly as password sign-in does. Two traps: **every redirect this flow issues is based on `env.publicOrigin`, never `request.url`** —
the standalone server binds `0.0.0.0`, and a redirect built from the bind address lands the
browser on a host the session cookie was never set on; and the transaction cookie is
`SameSite=Lax` by necessity — the provider callback is a cross-site top-level GET, which `Strict`
would strip the cookie from. S-01's provider buttons (`SocialProviders`, a Server Component
streamed behind the form) and the `?notice=` callout (`SocialNoticeCallout`, closed vocabulary in
`features/identity/social/tools/social.ts`) are the screen surface; FR-8 link/unlink is task 27's, on S-28.

**A pending provider link is bound to the account that began it** (27 Aug 2026, review).
`beginSocialFlow` refuses to start a link without a session, and that proves nothing about the
session five minutes later at the *confirmation* — the re-sealed cookie is path-wide, so a session
that ends in between leaves it standing, `/account/credentials` bounces to sign-in, and whoever
signs in next is offered a confirmation that would attach someone else's Google account to theirs.
`PendingLink` therefore carries `accountId`, the callback refuses when no session remains, and
`readPendingLink` and `completePendingLink` both require it to match. **The two must agree**: a
pending state the reader can see but never complete is worse than none at all.

**S-28 and S-01's staged factor step** (tasks 27.7, 27.8). `features/credentials/` holds
the Record screen over `RecordShell` — extracted to `packages/ui` at this first instance, not
deferred — and `features/identity/sign-in/`'s `tools/factor-state.ts` / `components/factor-form.tsx`, over `features/identity/shared/tools/factor.ts` (shared with the re-authentication dialogue),
hold `/sign-in/factor`. Three things to know before touching either. **The factor challenge lives
in `server/sealed/factor-challenge.ts`'s sealed httpOnly cookie and only `expiresAt` reaches the browser**
— `peekFactorChallenge` reads without clearing because a render cannot write cookies, and
`consumeFactorChallenge`'s caller puts it back on a refusal, since the API's challenge is
deliberately not single-use. **`signInAction` branches on `kind`, never on the presence of
`accessToken`** — probing for a field is writing the discriminator a second time, and without that branch enrolling a factor crashed the next sign-in (build-log, 27 Aug 2026). And **`FACTOR_LAPSED` is a fourth `status` beside `API_OUTCOME`'s three**, declared in
`features/identity/shared/tools/factor.ts` and deliberately not a member of the wire vocabulary: no server can
send it.

### The chrome

**The one-card layout is three parts in `shared/`** (task 287; `design_spec.md` §4.6): `focus-heading.tsx`, the title with a
sentence or the mascot beside it; `focus-card.tsx`, the card with its `head`, its body — where a button placed straight
in it is the card's width — and what stands `beneath`; and `focus-frame.tsx`, the brand, help, language and legal
footer, which the identity layout and the 404 both draw. A new Focus screen composes these and sets no width of its own.

**§4.2's global tier** (task 30.1). `shared/global-tier.tsx` is a Server Component in the
`(app)` layout — so it is on every authenticated screen including the three in no inner group,
S-04, S-35 and S-37, where it renders its designed empty state and names no organization. It hands down
only what the server alone holds — the session's account and the memberships — and **each control in the
band reads its own words**: `shared/account-corner.tsx`, `shared/workspace-drawer.tsx` and the
organization switcher are Client Components calling `useTranslations`, and the locale names come from
`shared/use-locale-names.ts` (task 158 — the rule sits beside the one-provider rule below). `server/data/memberships.ts` is the read, wrapped in
React `cache()` — the band and S-05 read the same collection in one render pass.

Three things to know before touching it:

- **The organization region is the switcher since task 83.2.** `features/organization/switcher/` holds
  it: the band and the compact drawer each draw `OrganizationCorner` over `packages/ui`'s
  `OrganizationSwitcher`, and the flow — unsent answers sent first or asked about (UX-3, UX-37), the
  write, the landing and a refusal below the band — lives once in `OrganizationSwitchProvider` at the
  `(app)` layout, because the drawer closes on a choice and would unmount anything inside it. The
  landing's role check is the api's (`switch-landing.ts` names the read each screen makes), and the
  wizard reports what it holds unsent through `client/unsent-work/`. The band still names only what
  `GET /memberships` marks `active`, which is `AuthGuard`'s own `selectActiveMembership` answer
  projected onto the read. Never derive it here — "the only membership" is right until someone holds two.
- **Sign-out is the layout's, and the controls hand their press to it** (task 93). `SignOutProvider` in
  the `(app)` layout owns the form, the wait and UX-37's question; the menu item and the drawer's button
  are `type="submit"` buttons associated by `form=`, which is what still signs a reader out before
  hydration, and once hydrated each cancels that default and calls `requestSignOut()`. Two reasons, and
  the first is older: the menu's close unmounts the button before a click's default action runs, so an
  implicit submit silently does nothing (`e2e/web/global-tier.spec.ts` holds that); and a sign-out has to
  outlive that close to send what is unsent first, or ask where it cannot (`autosave.spec.ts`'s two
  journeys). A `<form>` may not wrap the item at all — Radix portals the menu, and ARIA does not admit a
  form inside `role="menu"`.
- **`AccountMenu` is `modal={false}`.** A modal Radix root puts `pointer-events: none` on `body`, and
  `SubContent` portals as a sibling of the layer that gets `auto` back — so the language submenu is
  unclickable. It is also the right semantics for chrome hanging off a header.

**A section the reader's role may not open is drawn locked** (task 173; `design_spec.md` §4.2's amendment of
28 Sep 2026). `administration` on `shared/workspace-sections.ts`'s list marks *Organization* and *Users & access*, and
`workspaceSectionsFor(mayAdminister(membership))` is computed **on the server, where the membership is**: the band's
`WorkspaceNavigationSection`, the rail's `AccountRailSection` and `GlobalTier` for the drawer each hand their client
the result, so no Client Component holds a belief about a role. The lock is `packages/ui`'s `LockedNavEntry`, since
this app cannot draw a glyph. **This mark is presentation only and moves with the api's guard** — a screen still
answers its own address from the api's refusal, and UX-3's switch landing still probes rather than reading the mark.

**On a signed-in screen the document does not scroll; a region does** (28 Sep 2026, project owner; `design_spec.md`
§4.2's amendment of that date). The `(app)` layout is one viewport-tall column: the global tier, then `.body`, the
scroll region the wizard and the three organization-free screens scroll in. `(workspace)` and `(account)` fill `.body`
exactly and scroll a region of their own — `.scroll`, holding `<main>` and the footer — beneath the band or beside the
rail. So `window.scrollY` is always 0 there, `window.scrollTo` moves nothing, and a `position: sticky` sticks to the
nearest region rather than the window, which is how the wizard's module list still works. Three things follow. A
test scrolls with the wheel over the screen, as `global-tier.spec.ts` and `credentials.spec.ts` do. An inner region
carries `scroll-padding-block-start` equal to `<main>`'s top inset, because the router's `scrollIntoView()` after a
navigation would otherwise land a page with that inset cut off. And a new flex item between a layout's column and its
region needs `min-block-size: 0`, or it grows to its content and the region never gets a height to scroll within. **And a
scroll region is `position: relative`** (task 287): a visually hidden label or a picker's native `<select>` is
absolutely positioned, so an unpositioned scroller lets it through to the document, which then scrolls into blank space.

**A form's card, its way back and its side column are composed from three parts in `shared/`** (task 288): `page-back-bar.tsx` binds the
Back bar to this app's words and router, `record-card-controls.tsx` draws *unsaved changes*, *Discard* and *Save* in a record card's
foot, and `onward-link.tsx` is the link with a chevron a side column and a table's cell lead on by. `RecordCard`, `RecordAside` and
`RecordFields` are `packages/ui`'s. One more since task 289: `beside-aside.tsx`, a screen's main column with a side card beside it. That task's row of tabs
whose entries are addresses is `packages/ui`'s `ViewTabs` since task 294, when the console became its second reader.

**The signed-in frame draws the account's appearance** (task 288; `architecture.md` §12.5.6's task-288 row (1), (2)).
`features/appearance/`'s provider renders a hidden element carrying `data-appearance`, which the token cascade reads; the choice shows at
once and the session's own value stands once the api has kept it. **Never put it on `<html>`**: the root layout reads no session, and the
prerendered home shares it.

**UX-124's support access** (tasks 67.9, 288) sits beside the global tier in the `(app)` layout, behind a
`<Suspense>` with **no fallback** — its ordinary state is absent, so a skeleton would reserve and then collapse a band
on nearly every render. Access that is running is a bar under the band; a request that waits is a card fixed at the window's end,
folded where the window has no room for it (`awaiting/card/use-room-to-float.ts`) and standing above the cookie banner by the height
that banner reserves (`client/reserved-block/`). `features/support-access/` holds it: `server/data/support-access.ts` reads
`GET /support-access`, whose API decides what each member is shown (pending requests to an Organization Administrator
only, running access to everyone), and three Server Actions answer or end, each revalidating the `(app)` layout. A
failed read draws nothing, and `mayAdminister`, beside `mayWrite`, decides only whether *End access* is offered.

**The notification centre's bell, its count and its panel** (tasks 50.2.1, 50.2.2; §12.5.6's task-50.2 rows (1) … (5)).
The band draws `packages/ui`'s `NotificationBell` at every frame — there because the icon set is, `architecture.md`
§12.1 — as the trigger of `features/notifications/panel/`'s Radix Popover, and the compact drawer draws the same count
on its *Notifications* row as well, which leads to S-26; both only while the session acts for an organization, whose
centre it is. **The bell is outside the global tier's `.wide` switch**, which hides what the drawer carries instead: the
compact bar keeps it beside the drawer's trigger, as all three 390 artboards draw it. Five things to know before touching them:

- **The count is the browser's poll**, `client/notifications/use-unread-count.ts` on OQ-36's minute
  (`client/polling/poll-schedule.ts`), stopped while the tab is hidden — and sooner on a
  `notification.unread_changed` frame since task 149, which invalidates **the count alone**. **The count's poll is
  the open panel's floor** (task 150): a read that answers a different number, the poll's or a frame's, invalidates
  the panel's lists, which have no poll of their own. A frame never invalidates them directly — an open panel would then move only by push — and `e2e/web/accelerated-surfaces.spec.ts` fails if one does. **Its run of failures lives in the query's own
  data**, because TanStack Query resets `fetchFailureCount` at the start of every fetch — with retries off it never
  passes one, and OQ-36's backoff reads the run across polls.
- **Every mark invalidates it**, from S-26 or the panel, so the badge follows the reader's own mark rather than the
  next poll; the keys are `client/notifications/notifications-query-keys.ts`, one scope over the count and the panel's
  views, directive-free because the hook beside it is a client module. **Each key carries the organization the band
  was rendered for**: an organization switch lands client-side, so the `(app)` layout's query client outlives it, and
  a key without the organization drew the one left for up to a minute; `notifications.spec.ts`'s switch journey fails on it. The id partitions the cache and never chooses what is read.
- **Opening a notice is a real link** that sends the read mark as a `keepalive` request beside the navigation
  (`mark-notice-opened.ts`) — a Server Action's answer would be abandoned by the very navigation it rode on.
- **The Notification item is this app's, not the design system's** — only the tenant application has a centre (UX-89
  as amended) — and it is directive-free, in `notifications/shared/`, so S-26's list renders it on the server and the
  panel inside a Client Component. *Today* is worded on the server for S-26, as its days' headings since task 289, and in the browser for the
  panel, whose list is never server-rendered — the clock rule's scope ("The traps", below).
- **The panel's list is read when it opens**, through the pass-through (`client/notifications/read-notices.ts`), each
  view its own key under the one scope a mark invalidates, and **its view is held inside the popover's content**, which
  Radix unmounts on close — so every opening starts on *Unread*, as the artboards draw it.

**Every address answers something (task 103).** §8.1's two address states are `shared/not-yet-available.tsx` —
`error — not yet available`, for the nine routes whose screens have not shipped, over `address-notice.tsx`'s anatomy —
and `shared/address-not-found.tsx` — `error — not found`, for an address that does not exist, since task 287 the mascot
and a button under `focus-frame.tsx`, the identity screens' header and footer. `design_spec.md` §4.5
records them as **patterns, not screens**: UX-7 governs destinations serving a use case, and
these are the answer when none applies, so neither is in §4.4's screen count or has an `S-nn`. Four things to know before touching them:

- **An unread S-33 draws the notice's anatomy too** (15 Dec 2026, UX-99), and S-35 and S-03's unusable invitation draw
  `identity/shared`'s `DeadEnd` (task 287): a screen with no name but what happened has it as its `<h1>`. A screen that
  has a name keeps it above the `Callout`, whose title is a paragraph.
- **Neither renders a landmark.** `(workspace)`'s layout already emits `<main>`; `(public)`'s two
  emit none, so a public caller wraps the notice in `FocusColumn`. Getting this wrong
  duplicates the landmark in one group and drops it in the other, and nothing but an axe scan
  would say so.
- **`[locale]/not-found.tsx` needs the `[...rest]` catch-all to fire at all.** A nested
  not-found boundary reacts only to an explicit `notFound()`; an unmatched path otherwise falls
  past it to Next's unstyled English-only default. The two files are one mechanism.
- **The 404's markup is client-rendered and the not-yet-available pages are not.** Next serves
  an empty shell for a not-found boundary and streams the content in the Flight payload —
  measured against a synchronous probe component, so it is the framework's behaviour and not
  the `await`s in `AddressNotice`. Do not "fix" it by desugaring the component.

Reaching the 404 signed out depends on the segment, which is `proxy.ts`'s rule rather than the
page's: an unknown address under an authenticated segment answers 307 to sign-in with a
`?return=` and never reaches the catch-all, so only `route-access.ts`'s unauthenticated
segments 404 without a session. `e2e/web/address-states.spec.ts` asserts both halves.

### The wizard

**S-07's draft-integrity pattern** (task 35.2). `client/autosave/` is built — `useAutosave`
over `features/wizard/tools/autosave-state.ts`'s reducer, the IndexedDB `PendingWriteStore` with its
memory fallback, and `putDisclosureValues`, the **first browser-originated write** through
`app/api/[...path]`. The step page renders §6.2's anatomy through `features/wizard/components/fields/`
(`StepFields` → `StepField` → `DisclosureControl`, one control per kind), with the indicator in the bar
(`WizardBar`'s `saveState`, since task 179.1), the unsynced banner above the fields, and the exit — the bar's arrow,
`components/bar/exit-link.tsx` — with its consequence dialogue.
Six things to know before touching it:

- **The reducer owns what is unacknowledged; Query owns only the wire.** `FLUSH_SUCCEEDED` is
  dispatched from `onSuccess` with the rows as committed, and nothing leaves `pending` before that
  (NFR-56). A key is acknowledged only if its sequence still equals the one sent — edit a field while
  its previous value is in flight and the newer edit survives. `architecture.md` §12.5.6 records why
  Query's mutation cache could not be the queue.
- **The `QueryClientProvider` is the signed-in frame's** (`client/query/query-provider.tsx`, drawn by
  `shared/app-frame.tsx`; task 50.2.1). It moved up from the `[reportId]` layout when the notification count needed Query
  on every screen; one client serves both. Do not create a second client. **Since task 276.4 the tab keeps that client for
  its account** (`client/account/kept-for-account.ts`), so the two layouts that draw the frame, `(app)` and `(help)`, hand
  one to the other rather than each starting empty — and a remount is no longer a fresh cache: what a query holds is
  drawn first, and read again only as its `staleTime` says.
- **A step change persists and does not fire.** Unmount writes nothing; the queue is in IndexedDB and
  the next step's mount restores and flushes it. The exit control warns (UX-37); the rail does not,
  because a step change abandons nothing. The queue's key carries the **account id** from the sealed
  session — `pending-store.ts` says why a report-scoped key would let the next sign-in drain it.
- **The queue carries a third shape since task 39.1: S-09's invoice lines** (§12.5.6's task-39 row (2)). A line is
  written whole under the id its client chose (`{ lineId, line }`, or `{ lineId, removed: true }`), coalesced on that id,
  and flushed after the values and the derivation inputs, one request per line (`client/autosave/write-lines.ts`); the
  api's answers land in `committedLines` beside `committed`. S-09 is a composition of S-07 — the same provider, bar,
  rail and re-authentication — so the bar's indicator, the exit's warning and the organization switch all count its
  lines. **The durable store recognises each shape it reads back** (`storedQueue`) — reading `elementKey` alone emptied a queue holding a derivation input on reload.
- **A write the api refuses for its own sake is set aside, never sent again** (task 218; §12.5.6's task-218 row). The api
  stores what it admits and names each refusal — in `{ stored, refused }`, or as a problem's `refused` extension where
  nothing was stored — and `client/autosave/refused-items.ts` reads them, validated. The reducer moves each into
  `setAside`, kept in IndexedDB beside the queue under `<scope>/set-aside`, which a change to that field or *Discard my
  change* (`SetAsideBanner`) empties. **A problem without `refused` is about the report** and holds the queue as before.
  `saveStateOf` reads *failed* while anything is set aside, so the indicator never says *saved* over a refused answer,
  and a set-aside write is not *unsynced*: it is not on its way, it survives a reload, and leaving abandons nothing.
- **An act that moves what the api judges an answer by goes after the queue** (task 301; §12.5.6's task-301 row). A change
  of the report's scope sent past an unsent answer had that answer refused, and the step read *failed* for good.
  `useScopeChange` waits for `isSettled` — nothing unsent **and the stored queue read** — sends, and says why where it
  cannot. A new act of that kind takes the same wait; a step change needs none. Since task 313 the wait is
  `useActAfterAnswers` (`components/shared/`), which the scope's change and a row's removal both run through.
- **A list's rows are held by `useListRows`, and removing one is an act of its own** (task 313; §12.5.6's task-313 row).
  The step read serves the rows that stand, or one blank row where none does; `useListRows` lays the added and the
  removed over it, and every foot, title and finding asks it for a row's place, never the row's `ordinal`. An added row
  still empty is dropped in the browser; any other asks first and sends `POST /reports/{id}/rows/removal`, whose answers
  enter the queue's committed ones by `ROW_REMOVED`, which also forgets what was held for the row. **A row is keyed by
  its removals too**, so the blank row left in an emptied one's place is a new row and keeps no draft of it. The queue
  sends an answer for a row that is gone like any other, and it makes the row again, holding that answer alone.
- **Every field's help is the api's** (tasks 91.1, 94): EFRAG's documentation label where it publishes
  one, the platform's own sentence for every other element, with `helpStanding` beside it — so
  `StepField` passes `field.help` and adds nothing of its own. UX-30's statement on the
  omitted-disclosures field is that field's help since task 94, not a notice the screen keeps;
  `architecture.md` §12.5.6's task-94 row says why it stays platform-authored.

**A site's search and its map** (tasks 292, 315, 316; §12.5.6's task-292, task-315 and task-316 rows). `features/location/` holds both, in
words of its own (`organization.location.*`), because a site is not the wizard's alone: `components/search/` is the box an
address is chosen from, `components/map/` the card's map and a phone's picture of it, `components/larger/` the one that
fills a dialogue, `components/drawn/` the part fetched with the library. B1's card (`wizard/components/fields/site/`) hands
them what the five fields hold and turns what comes back into writes; S-13's site row
(`entities/components/sections/sites/placed-site.tsx`) does the same over the record's form, and its registered address takes
the search alone. Eleven things to know before touching them:

- **The five fields are the answer; the search and the map only fill them.** A chosen match and a moved pin go through
  `change`, as a field's own control does (`tools/site-fill.ts`), so nothing is held beside the report, and
  `e2e/web/sites.spec.ts` answers a site with both out of reach.
- **What an address says of a street, a town and a postal code is one rule** (`tools/address-parts.ts`), read by the
  report's writes and by the record's two forms (`entities/tools/address-fill.ts`).
- **On the record nothing is sent until the save**, so a choice is `setValue` with `CHOSEN`: dirty, for the bar and the
  leaving question, and judged, so a refusal it answers goes. The map follows coordinates typed there once the field is
  left, since the form holds every keystroke and half a pair is a place abroad.
- **The card reads the five as they stand now**, unsent or stored (`field/use-held-answer.ts`), because the pin, the
  title and the foot follow them; a field alone reads only itself.
- **`maplibre-gl` is imported by `map/use-drawn-map.ts` alone**, which is fetched when a reader comes near a map
  (`useNearViewport`) and taken down when they are far from it, a browser keeping a handful of drawing contexts — never
  while the larger map is open. `src/test/first-load.spec.ts` names the chain that would bring it back to the step's first
  load. A type-only import is free.
- **What a map answers to is one function of where it is drawn** (`tools/map-use.ts`). On a card `cooperativeGestures`
  leaves the page its wheel and its one finger; the larger map has nothing behind it to scroll; a phone's card is still,
  and its button's own area covers the picture.
- **A press waits a quarter of a second** (`tools/single-press.ts`), because a double press arrives as two presses first.
  A spec that presses the map advances the clock before it reads the pin.
- **The last move is held above the drawing** (`usePinMove`, in `SiteMap`), compared as places and never as text: the
  record pads a point to six decimals, the field strips the zeros, and the two must still be one place.
- **The library's worker is a file of its own**, which `setWorkerUrl(new URL(…, import.meta.url))` makes the build emit and
  serve from this origin. Its tiles travel through `app/api/[...path]` with the session.
- **Its stylesheet and its canvas have opinions.** `.maplibregl-map` sets `position`, so the canvas's own class stands
  under its frame's; and the canvas is a tab stop even with `keyboard: false`, inside what is hidden from assistive
  technology, until it is told not to be.
- **Its labels are set in the page's own type by two names**, `['Onest Medium', 'Onest']`: the library reads the weight
  out of the first and hands the list to the browser as families, where only the second is one.

### Copy

**Romanian addresses the reader formally, everywhere — UX-135** (27 Aug 2026, project owner).
*Dumneavoastră*, no exceptions; Russian was already uniformly *вы* and English has no T-V
distinction. The two registers had met **inside one viewport** (S-01's form and its provider buttons are different namespaces). The e2e specs match on Romanian labels, which is the intended coupling and why a catalogue edit is never
just a catalogue edit here. `design_spec.md` §3.4 carries the rule and the reasoning.

**The message catalogues.** `src/messages/{ro,en,ru}.json` carry the app's namespaces — `chrome`, `forms`, `identity`, `organization`, `supportAccess`, `notifications`, `profile`, `legal`, `help`, `history`, `marketing` — and `server/messages/messages.ts` merges `@easyesg/i18n`'s shared catalogues beside them; all three separately authored, RO the source. Adding a string is a JSON
edit — and adding it to `ro.json` alone fails `src/messages/messages.parity.spec.ts`, which is
what replaces FR-64's runtime queue now that every locale is present at build time
(architecture.md OQ-43). `global.d.ts` derives key types from `ro.json`, so a typo'd key fails
`pnpm typecheck`. Component specs run against the real RO catalogue with
`src/test/setup.ts` registering jest-dom matchers and the explicit `cleanup()` that
`globals: false` withholds.


## Commands

Run lint and boundary checks from the **repo root**; they are workspace-wide.

| From | Command | Notes |
| --- | --- | --- |
| root | `pnpm lint` | One flat config at the root; this package has no `lint` script of its own. Next 16 removed `next lint`, so this is the **only** lint gate — AD-9: without it "every gate in AD-13's table silently turns off" |
| root | `pnpm boundaries` | dependency-cruiser over five roots, `apps/web/src` among them |
| root | `pnpm boundaries:prove` | Asserts each of the 24 rules still **rejects** a real violation. Run after touching `.dependency-cruiser.cjs` |
| here | `pnpm typecheck` | `tsc --noEmit` |
| here | `pnpm build` | Needs **no** environment. Its one prerendered page, the marketing home (task 74.4), reads only the committed catalogues, and `src/lib/env.ts` resolves through getters so a secret is a runtime input rather than a build input |
| here | `pnpm start:dev` / `test` | |

## Where things live

```
src/
├─ proxy.ts        Next 16's middleware. Locale AND session — see below
├─ i18n/           next-intl: routing · navigation · request · formats · page (the per-page ritual)
├─ app/            routes only, thin. No logic, no data access
├─ features/       22 domains, mirroring apps/api/src/modules names where one exists (`credentials` and `profile` are S-28's and S-27's)
│                 └─ a domain serving SEVERAL screens splits per screen — see below
├─ shared/         chrome owned by no single feature (GlobalTier, AccountCorner, SiteFooter), S-37's gate
├─ server/         server-only: session/ · api/ · sealed/ · data/ · messages/
├─ client/         browser-only: account (task 276.4 — one of something kept for the account on this tab: the Query client, the push connection), addresses (task 292 — the address search's request, its body and never its address holding what was typed), map (task 292 — what the platform's map covers, read once a page, and a tile's address), on-demand (task 276.1 — a part of a screen fetched when it is opened, and where it stands meanwhile), history (task 84 — S-12's read through the pass-through and its paged query), applicability (task 95 — which of S-07's applicability notes a reader dismissed, in the tab's `sessionStorage` since Stage 2's close), autosave (live since task 35.2 — hook, IndexedDB queue, the PUT), spreadsheet (task 204.2 — an `.xlsx` or `.csv` read into rows of text, its two readers loaded when the import opens), unsent-work, polling, session (task 92 — the probe and the re-authentication posts), notifications (task 50.2 — the count's poll, the panel's read, the opening mark), push (task 149 — AD-15's socket, its backoff, when it is wanted and `useFrame`), query (the one Query client), support-draft (task 236 — S-34's question kept in `localStorage` until it is sent), support-request (task 237 — S-34's request sent as multipart through the pass-through, its files beside it), selection (task 244 — a store read through per-reader selection), client-board (task 118.4 — S-42's workbook fetched through the pass-through and saved), workbook-download (task 250.3 — any workbook the api writes on request, fetched through the pass-through and saved, its refusal read rather than saved)
└─ lib/            env, pagination, session-cookie, routes, route-access, notice, api-outcome, legal-date, date-range (task 288 — **every range of dates is written by `dateRange`, never by `format.dateTimeRange`**: Node and Chromium put different spaces round the dash, and React discards a page whose two renders differ), locale-path, revalidate-paths, requested-path, unit-words (moved from the wizard in task 250, S-48 its second reader), membership (what a membership lets the app draw, moved from `server/data/memberships.ts` in task 269 so a Client Component handed the membership asks it too)
```

Route groups carry no URL segment, which is the whole reason there are twelve. **The table is the
enumeration, and `docs:check` compares its count to the directories on disk** — a group missing a row
here is a group a new screen is not added to, which for `(session-issuing)` means a screen that
issues a session and is never gated:

| Group | Layout it establishes | Screens |
| --- | --- | --- |
| `(public)` | None of its own since task 305, when its two halves took a chrome each. **The only zone the framework may cache** (§14.2, amended 23 Oct 2026) — by static rendering, never `"use cache"`, which stays banned here too; neither layout forces anything | The two groups below |
| `(public)/(home)` | The marketing home's bar and the footer, light in both schemes (task 305) — no `<main>`, which the page brings. Its page is the one the build prerenders | S-29 |
| `(public)/(documents)` | The public band and the footer, in a column the height of the window (`shared/public-frame.tsx`) — no `<main>`, which `ContentShell` brings | S-30 |
| `(identity)` | Focus archetype — one task, no navigation | S-01, S-02, S-03, S-36, S-38, S-43 |
| `(identity)/(session-issuing)` | None of its own. **UX-136's gate, once for the group** (task 112) — membership of the directory *is* what makes a screen refuse a caller who already holds a session | S-01 sign in and its factor step, S-01 register |
| `(help)` | **The chrome the session calls for** (task 77; `architecture.md` §12.5.6's task-77 row (10)): `shared/app-frame.tsx`'s global tier for a signed-in reader, `shared/public-frame.tsx`'s band and footer for a visitor — S-32's one screen with a session-dependent shell. The layout reads the session only to choose; `features/public/help` reads none. Rendered per request, outside the static zone | S-33, S-34 |
| `(help)/(centre)` | **The workspace tier above S-32** for a signed-in reader acting for an organization (task 227; `architecture.md` §12.5.6's task-227 row (1)), as artboard 01 draws it — `shared/help-workspace-frame.tsx`, the `(workspace)` layout's frame; nothing for a visitor or a reader of no organization. Its own group because S-33 and S-34 draw the trail bar in that place instead | S-32 |
| `(app)` | Global tier | S-04, S-35 and S-37 — the three authenticated screens in no inner group |
| `(app)/(workspace)` | Global tier + workspace tier | S-05, S-06, S-13…S-26 |
| `(app)/(workspace)/organization/users/(views)` | **S-16's title and row of tabs, once for its four views** (task 289). A group because a firm's page and a monitoring organization's lie beneath the same addresses and are drawn without them; the tabs stay on screen while a view is read | S-16's *People*, *Advisors*, *Monitoring*, *Support access* |
| `(app)/(account)` | Global tier + the account rail — the workspace sections, a rule, *Profile* and *Credentials* — which replaces the band (§4.2, amended 24 Sep 2026) | S-27, S-28 |
| `(app)/(wizard)` | Global tier only; module rail replaces the workspace tier. No `<main>`: each screen's shell or frame brings it and the page's `<h1>`, so a state drawn in the shell's place is a `shared/stand-in-screen.tsx`, which brings both (15 Dec 2026; `src/test/stand-in-screens.spec.tsx`, which since task 298 fails on such a state it does not draw) | S-07…S-12 |

`(workspace)` and `(wizard)` are siblings, not parent and child, because **UX-5** says the wizard
*suppresses* the workspace tier. `/reports` and `/reports/:id/:module` therefore sit under
different layout ancestries over one address space. Nesting them would make the rail a
conditional render, which is how it ends up half-suppressed on one screen.

## The traps

- **A spec that renders `NextIntlClientProvider` itself inherits nothing, and the gap is silent.**
  `NextIntlClientProviderServer` fills `formats`, `timeZone` and `now` from `getRequestConfig`
  whenever the prop is `undefined` — which is why no layout in this app passes any of them. A jsdom
  test renders the *client* provider directly, so it gets none of that: `format.dateTime(x,
  'short')` answers next-intl's fallback and logs `IntlError: MISSING_FORMAT`, once per formatted
  value per render. (Found 26 Aug 2026 on `access-board.spec.tsx`, whose table was rendering dates the product never produces.) Pass `formats` from `@/i18n/formats` and `timeZone` explicitly in any spec
  whose subject formats a date, a number or a list. The three identity specs omit both and are fine
  **today** only because none of their components calls a formatter — which is a latent version of
  the same trap, not an exemption from it.

- **A not-found boundary renders on every page beneath it, so it may read nothing per request** (task 74.4). Next hands `not-found.tsx` to its layout as an element, and a Server Component renders an
  element in props eagerly — on every request, 404 or not. `[locale]/not-found.tsx`'s way back read the session cookie,
  which made every page under `[locale]` dynamic with no error and no warning. Its way back is now asked in the browser (`shared/probed-return-link.tsx`). The same goes for
  `error.tsx` and `loading.tsx`: anything a boundary renders is paid for by every page under it.

- **A layout must pin the locale itself, or nothing beneath it is static** (task 74.4). Next renders a layout beside its
  page, not before it, so the root layout's `setRequestLocale` does not reach a group's layout, and a `getTranslations`
  there falls back to reading the request's headers — dynamic again, silently. Both layouts in `(public)` call
  `activateRequestLocale(params)` for exactly this; a new layout in the public zone owes the same line. And a Client
  Component reading `useSearchParams()` on a prerendered page must sit under `<Suspense>`, or the build refuses the page —
  `MarketingHeader` and `PublicHeader` wrap `LocaleChoice` and `PublicDrawer` with their query-less menus as the fallbacks.

- **A `Link` to a static page prefetches it in segments, and Next 16.3's router can leave requests open** (task 74.4).
  Every brand link prefetched the static landing (some 200 KB, its layout segment carrying the catalogue), and on S-36 the router fetched each segment twice and never read the second body, so the page never went network-idle and two axe scans timed out. Both brand links say `prefetch={false}`. A link in chrome to a
  static page nobody is heading for should do the same; a link to a dynamic page is unaffected, its prefetch aborting
  cleanly.

- **The locales offered are the platform's, and the proxy keeps every address inside them** (tasks 252, 274;
  `architecture.md` §12.5.6's rows of those numbers). The proxy redirects a withdrawn locale's address to the source
  locale's and routes next-intl over the offer alone, so a cookie or a browser preference naming a withdrawn locale is
  never negotiated to. **No request waits on `GET /locales` while an answer is held**: `server/data/locale-offer.ts`
  serves the held one whatever its age, with one refresh behind the request once it is five seconds old, keeps it when
  the refresh fails, and gives the read one second rather than the seam's ten. A process that has never had an answer
  offers every built locale. **Only the proxy asks.** It stamps the answer on the request
  (`lib/offered-locales-header.ts`), and `OfferedLocalesScope` reads it there for `(app)`, `(help)` and `(identity)`,
  whose language choices take it from `shared/offered-locales.tsx`'s context: the proxy and the pages are separate
  bundles, so a page that asked for itself would be a second hold and a second request. Anywhere else — the prerendered
  home and the legal pages — the context's default is every built locale, by decision. **A new dynamic group with a
  language choice wraps its chrome in `OfferedLocalesScope`**, or it lists every built locale and the proxy turns a
  withdrawn one back.

- **`proxy.ts` has two jobs and only one file.** Next accepts one proxy module; AD-9 needs the
  session tier there and next-intl needs locale negotiation there. They compose in one exported
  `proxy` function, locale first. The matcher excludes `api` — `src/app/api/[...path]` is the
  token-attaching proxy and a locale rewrite would corrupt the forwarded path — and `health`,
  which must answer identically at every locale, meaning at none.

- **A refresh may only happen where the successor cookie can be written** — Server Actions and
  Route Handlers; cookie writes THROW during Server Component rendering (pinned Next 16 docs).
  This is not an inconvenience but a tripwire: rotation CONSUMES the single-use refresh token
  (task 21), so a refresh whose successor is not persisted leaves the browser holding a
  consumed token, and its next presentation past the 30 s grace reads as theft and revokes the
  session — a random sign-out with no error anywhere. `session.ts` single-flights refreshes
  per token for the same reason. And rotating a `SESSION_SECRET` signs everyone out by design:
  unsealable is indistinguishable from absent, and that is the correct failure.

  **A request that crosses another's renewal is lent an access token, and writes no cookie** (task 281;
  `architecture.md` §12.5.6's task-281 row). The single flight is per bundle — the proxy and the Route Handlers hold
  one each — and lasts only while the exchange is in flight, so a second request can still present a token the first
  has just spent; inside the 30 s the api answers it `renewed_elsewhere`, and `session.ts` hands the jar `lend`, never
  `write` or `clear`. The proxy's jar lends on the request alone, so the render reads the token; `headerJar`'s does
  nothing, the caller using the session it is handed back. **Writing a lent session to the browser is the defect this
  closes, one step later**: it carries the spent refresh token. And **each caller settles its own jar** — the flight
  shares the api's answer, not the write, or a second page sharing it renders with the stale token.

  **The page-load rotation point is `proxy.ts`, and it is built (task 26.4).** The gate here checks the cookie carries a **live**
  session — the 7-day idle bound — which says nothing about the ≤15-minute access token inside it, so
  without rotation a member returning after twenty minutes met a 401 holding a session with six days
  left. Since task 112 the gate checks *live*, not *exists* — a gate that checked only presence gave everyone an authenticated render with no token after a `SESSION_SECRET` rotation, instead of the sign-out the paragraph above requires. Four things to know before touching
  `rotateIfDue`:

  - **It runs on routes that READ the session, which is two sets** (task 112): the gated ones, and
    `/sign-in` and `/register`, which resolve §4.3's branch during render for a caller who already
    holds a session. A route that does neither still pays nothing, not even an unseal.

  - **The `request.cookies.set` must happen BEFORE `handleI18nRouting`.** A cookie on the response
    reaches the browser and nothing else; the render of *this* request would still read the stale
    token. next-intl clones `request.headers` into `NextResponse.next({ request: { headers } })`
    (read from its source, not assumed), so mutating the request first is what forwards it.
    `proxy.spec.ts` fails on exactly this reordering and on nothing else — verified by doing it.
  - **`detachedApi`, not `api`.** The proxy runs before Next establishes a request scope, so
    `cookies()` and `getLocale()` have nothing to read. `REQUEST_CONTEXT.Detached` names its two
    callers — this one and task 252's offer read; anything else reaching for it is a call that has
    silently dropped the user's language and identity.
  - **The write is a `SessionJar`** because Next's two cookie-writing surfaces share no API. Only
    the jar differs between the proxy and an action — deciding whether to refresh, spending the
    single-use token exactly once, and reading a failure are one implementation in `session.ts`.

- **A `'use server'` module may export ONLY async functions, and no gate but the build says so.**
  Task 32.3 exported a shared `revalidatePath` pattern from `features/periods/actions/actions.ts` and only the build refused it (*"Only async functions are allowed to be exported in a 'use server' file"*) — typecheck, lint and the unit suite were green. The
  constant is a **route pattern**, not a route: it carries `[locale]` and the route groups
  (`(app)`, `(workspace)`) that never appear in a URL, so it lives in `lib/revalidate-paths.ts` and
  not in `lib/routes.ts`, where something would eventually hand it to a `Link` and 404. Anything a
  Server Action needs to share — a constant, a type guard, a plain helper — belongs beside it, not
  in it.

- **A domain serving several screens splits per screen, all the way down** (11 Sep 2026, tasks 122
  and 123). `organization/` was the first to serve four — S-04, S-05, S-15, S-16 — and went from 31 flat files to four folders, each holding **its own rules, its own actions and its own `components/`**:

  ```
  organization/
  ├─ access/     S-16   actions/ · components/ · tools/
  ├─ home/       S-05   actions/ · components/ · tools/
  ├─ profile/    S-15   actions/ · components/ · tools/
  └─ creation/   S-04   actions/ · components/
  ```

  **The axis was verified rather than chosen**: no file was reached by two screens, so the folders
  could not introduce a coupling that was not already there. Splitting by kind (`forms/`, `lists/`,
  `context/`) was the alternative and is the wrong one — it separates the files that change together,
  which is the only thing a folder can usefully keep.

  **A domain serving ONE screen does not split per screen** — there is no second screen to split
  by — **but its root is a directory like any other** (task 132), so it holds `components/ ·
  tools/ · actions/` directly rather than files beside `components/`. Task 134 gave `periods/`,
  `entities/`, `credentials/` and `wizard/` that shape, task 75 gave it `public/`, and task 43.2 `export/` — per screen, S-10's `preview/` its first; `monitor/` and `advisor/` are per screen too, each one's `components/` cut into its regions by task 269, and since task 280 `reports/` — S-06's `index/`, S-39's `creation/` — with `periods/` and `report-migration/` cut the same way; the three unbuilt scaffolds — `commerce/`, `reporting/`, `validation/` — are one `index.ts` each, their empty folders gone. What this rule answers is the shape a domain grows
  into, not a shape to impose on arrival.

  **`identity/` was the outstanding case for both halves and is split per journey, not per
  `S-nn`** (task 134, owner's decision). Its ten actions divided by journey — register, sign-in with
  its factor step, verify, reset, invitation — and sign-out's readers are the chrome, so the axis
  the per-screen rule verifies was not `S-01`/`S-02`/`S-03`: `register/`, `sign-in/`, `verify/`,
  `reset/` and `invitation/` each hold their own `actions/ · components/ · tools/`, `social/` holds
  the provider flow with `handlers/` for what the two Route Handlers call, and `shared/` holds what
  more than one journey reads — sign-out, §4.3's branch, the register→verify hand-off store, the
  `(identity)` chrome and the stylesheet.

  **`index.ts` and empty scaffold folders go when the domain is built.** A scaffold that outlives
  the scaffolding is a file that lies to the next reader. **One exception, and it is a gate's**: a barrel
  a boundary fixture imports — `commerce/index.ts` and `reporting/index.ts`, which
  `prove-boundaries.sh` reaches as `'../commerce'` and `'../reporting'` — goes only when the fixture
  is repointed, or the proof goes inert (task 134). The three unbuilt domains keep theirs.

  **File names keep their prefix.** `access/access-list.tsx` stutters and stays: this app relies on
  component file names that survive out of context — `entities-list.tsx`, `reports-list.tsx`,
  `periods-list.tsx`, `access-list.tsx` are deliberately parallel across four features, and a
  `list.tsx` inside a folder reads well in a tree and badly in a stack trace, a test report or a
  tab bar.

- **Inside a screen folder, a directory holds files or folders — never both** (11 Sep 2026, tasks
  126 and 127, project owner). the general form is the `one-kind-per-folder` skill (`folder-files-or-folders` holds the two exemptions), in force in every directory under `src/` since task 132; this bullet keeps `features/organization/`'s worked example (S-05 first, task 127 the other three). A listing that mixes files and folders makes a reader check every entry to learn what kind it is.

  **A screen folder holds up to three kinds, and the third is what task 126 deferred.**
  `components/` renders, `tools/` is pure, **`actions/`** is the half carrying `'use server'`. That
  directive is what makes it a kind rather than a file: the module may export only async functions,
  its exports become callable endpoints, and the constraint bites at the **build** (see `lib/revalidate-paths.ts`). Folding it into
  `tools/` would put that among modules with neither property. **A screen has the kinds it has**:
  S-05 read, so it had no `actions/` until task 190's *not now* gave it one — a kind arrives with its first file;
  S-04 is a form with nothing pure to extract, so it has no
  `tools/`. The rule's useful half: *having no `tools/`* is a fact about a screen at a moment, not a property of
  forms. S-15's form shape, conversions and reducer were pure and untestable until moved out (task 129).
  If a form folder has no `tools/`, the question is whether nothing is pure or whether nothing has
  been extracted yet.

  ```
  home/
  ├─ actions/          actions.ts — the prompt's *not now* (task 190)
  ├─ components/
  │  ├─ arrival/       arrival-notice
  │  ├─ heading/       organization-heading · heading-loading
  │  ├─ enrolment-prompt/  section/ · callout/ (task 190)
  │  ├─ overview/      section/ · attention/ · resume/ · everything/ · states/ · shared/ (task 255)
  │  ├─ deadline/      deadline-section · deadline-loading (task 255)
  │  ├─ memberships/   section/ · list/ · states/ · shared/
  │  ├─ shared/        rail-card
  │  └─ styles/        home.module.css
  └─ tools/            home.ts · overview.ts · attention.ts · module-strip.ts · enrolment-prompt.ts · their specs
  ```

  **The top level is what the route renders** — one folder per child of S-05's `return`, in the same
  order, **plus a leaf for each thing that belongs to none of them**: `styles/` and, since task 128,
  `shared/`. A listing is never *shorter* than the `return`, which is the property worth having.
  **Below it the question is always the same one:** how many siblings read this file? One, and it
  lives with that sibling; more than one, and it gets its own leaf at the level where all its readers
  can see it.

  **That question is what moves a file up, and down.** `home-region.tsx` (a `Panel` and the `h2` naming a region) moved from `overview/shared/overview-region.tsx` to `components/shared/home-region.tsx` when a fifth reader appeared, dropping `Overview` from its name because a region's heading **level** follows from the screen's one `h1`; task 255 drew the membership list as a rail card (`components/shared/rail-card.tsx`, which the deadline card wears too), so its last reader outside the overview left and the region shell came back down to `overview/shared/overview-region.tsx`, the level its readers share; a `shared/` at two levels is the same rule asked about different siblings, and each carries its admission test in a docblock, because a folder named for sharing becomes a junk drawer the first time something is put there for being hard to place.

  **`tools/` is the rule above's *rules* under a different name.** That sentence — "its own rules,
  its own actions and its own `components/`" — describes what a screen folder contains, not what its
  directories are called, so there is nothing to reconcile; the name is the owner's, and it is noted
  in `tools/home.ts` so a reader who knows the sentence finds out in one place which folder it means.

  **It has a failing state, rooted at `src/` since task 134.** `src/test/folder-shape.spec.ts`
  walks every directory under `src/` and names the offender (*"server holds files [stray.ts]
  beside folders [api, data, …]"*), proven to bite at each root it has had by dropping a stray
  file once. **Two exemptions, each exactly one path**: `app/`, which is Next's route tree, and the
  `src/` root, which holds the entrypoints Next places by name beside every folder. It was scoped to `features/organization/` until the last mixed site was fixed (task 134), per *fix the sites first, then turn the gate on*.

  **What a file holds has one too since task 299**: `src/test/file-shape.spec.ts` refuses a file that declares two
  components, and a file under a `shared/` whose docblock names neither that folder nor the admission test. It cannot
  see whether the readers a docblock names are its readers, so read them when a file moves or gains one.

  **The spec lives in `src/test/`, beside the setup file** — a files-only leaf that is nobody's
  feature — because a spec whose subject is the tree cannot sit at a root the rule governs without
  failing on its own placement. `organization/tools/` was its first home and became one folder
  among four the day the root moved.

  **A `vi.mock()` path is a string, so a file move does not typecheck.** It failed only on the run, and it failed as *"This module cannot be imported from a Client
  Component module"* rather than as a missing module — a `'use server'` file reached through a
  stale path. Grep the mocks when you move a spec.

  **And a boundary fixture is a string in a shell script** (task 134). `tools/prove-boundaries.sh` proves `client-not-to-server` with an import of
  `'../server/session'`; a move that stops it resolving makes the rule match nothing, and `boundaries:prove` said *"did NOT reject its violation"* — a proof
  switched off by a move, which no sub-step run reads. Grep the prove script too.

- **A Suspense fallback may not do I/O. It may await** (11 Sep 2026, task 125, project owner). The mechanism is real: a
  fallback that suspends is resolved against the **parent** boundary, so the shell does wait for it.
  What matters is *what for*. `OverviewLoading` awaits `getTranslations` — a catalogue the request has
  already resolved for the page, the heading and the membership list — which is a microtask, not the
  `GET /periods` round trip its boundary exists to stream past.

  **Measured, not reasoned**: `e2e/web/home.spec.ts`'s streaming case reads the served HTML and still finds
  the fallback's markup ahead of the filings with the fallback async. A fallback that reads anything
  over the wire is the real defect — it blocks the shell on exactly the thing the boundary was added
  to stop blocking on — and nothing will tell you, because the boundary still *looks* like it is
  working.

  **Parallel fetching is what *composition* buys, not Suspense.** Sibling async Server Components
  start together — which is what replaced S-05's single `Promise.all` — and a boundary only decides
  what blocks the flush. Adding one where nothing slow sits behind it changes nothing, and **whether
  it does is measurable rather than arguable**: read the served HTML and see whether the fallback is
  in the shell ahead of the content.

  S-05 is the worked example in both directions. Its three region boundaries all have skeletons, and
  **two** stream: the overview's fallback lands at offset 5,731 of the served HTML with its filings at
  10,259, and the membership list's skeleton at 6,421 — its data is ready, but since task 128 its rows
  each await their own translators and are still resolving when the shell goes out. The heading's
  `hgroup` (5,372) is *inlined*: it reads memberships, which is React-`cache()`d and awaited by
  `GlobalTier` **outside any boundary** in the `(app)` layout, so the shell cannot flush before its
  content exists. The inert one is kept because UX-90 wants the `loading` state defined. **A boundary
  that buys nothing is not a defect; a boundary silently claiming to buy something is.** *(Measured 21 Sep 2026, task 159.)* **A fifth since task 255, the rail's deadline card**, which reads the overview's own
  memoized rows (`server/data/overview.ts`), so it resolves when `GET /periods` does — inlined on a quick answer,
  streamed on a slow one; `home.spec.ts` counts it only when its heading is missing from the flushed `<main>`. The resume
  card's boundary sits inside the overview's, so it is never in the shell's count. **A fourth boundary
  since task 190**, the second-factor prompt's, with no fallback, the support-access banner's reason. It
  checks the role first: for anyone but an administrator it resolves from the memberships `GlobalTier`
  already awaited and is inlined, like the heading; for an administrator with no factor it reads the
  factor's state, so whether it streams is the api's timing. `home.spec.ts`'s streaming journey runs as
  an editor for that reason, which keeps its count of two about the regions it names.

  **How to count what streamed, and why the obvious markers do not** (task 126). React SSR writes **`<!--$?-->` per boundary still pending when the shell
  flushes**, so the count *is* the claim how many regions stream — two, since task 128 — and it is
  what `e2e/web/home.spec.ts` asserts, proven to bite. **Count inside the screen's `<main>`, never over the response** (task
  159). A layout's boundary is in the same HTML: the `(app)` layout's support-access banner, behind
  `fallback={null}`, has a read that is fast unless the host is busy. The `(workspace)` layout's `<main>` holds the route alone and the shell
  closes it before any streamed segment, so the slice between the two tags is the screen's share of
  the shell. The two position checks the count replaced could not fail on their subjects. One located the
  organization's name and called it the heading; the name's first occurrence is at byte **2,260**,
  which is `GlobalTier`'s organization **plate** in the band — the `h1` is at 5,540, and the check
  would have stayed green with the heading streaming. **A position check needs a marker that belongs to the region and to
  nothing else**: `<hgroup` occurs exactly once in this response, and the spec asserts that too so
  the marker cannot quietly acquire a second source.

  **Nothing but a served-HTML assertion can see a boundary being deleted.** Every region renders
  identically once the stream settles, so the suite stays green and the screen simply gets slower —
  `e2e/web/home.spec.ts` reads the positions of the fallback's markup and the filings in the response body.
  Assert on the **markup** (`role="status"`), never on the fallback's label: next-intl ships the
  whole catalogue in the same payload, so the sentence is in the HTML either way.

- **A class handed to a component outranks the component's own by specificity, never by load order** (task 273;
  `architecture.md` §12.5.6's task-273 row). `<Panel className={styles.formPanel}>` puts two stylesheets' classes on one
  element, and at one specificity the stylesheet loaded last wins. Each route loads the styles of what it draws
  (`experimental.cssChunking: 'graph'` in `next.config.ts`), and a client navigation adds the ones it lacks after those
  already there, so *last* depends on where the reader came from: right on a reload, wrong after some navigations, and
  nothing in a unit spec or `next dev` shows it. Write the class under its parent's (`.loading .loadingRow`) or, where
  the stylesheet has no parent for it, twice (`.formPanel.formPanel`). `src/test/stylesheet-order.spec.ts` names any that
  does neither, read from the sources of this app and `packages/ui`; it does not read a rule that reaches a component by
  a combinator, `.columns > *`.

- **Reads that need only *somebody is signed in* start on the session, and who it is arrives beside them** (task 275;
  `architecture.md` §12.5.6's task-275 row). The sealed cookie says the first with no request; the name's organization and
  the role cost `GET /memberships`. So S-32's and S-34's routes read the session and hand their section
  `knownReaderOf(session)`, **a promise, unawaited**, and the section awaits it inside its own `Promise.all` — the prop's
  type refuses a route that awaited it first. A promise started in one render pass and awaited in the next has its
  rejection marked handled where it starts, or an ended session's redirect is reported as unhandled. **A read whose
  question depends on another read's answer goes below what does not**: S-33's standings in `ReaderWork`, under a boundary
  after `notFound()` has been decided; S-34's factor sets as promises handed to the form, each resolving to `null` rather
  than rejecting, since a rejection in the browser takes down what reads it. Where an address already names what a read
  needs, start it and discard the answer if it turns out not to apply (`readReportCreation`).

- **A list that links to reports links to the step** (task 275.4): `reportOpeningRoute({ reportId, module })` with the
  row's `resumeModule`, which `GET /reports` and `GET /periods` carry. The report's own address is two reads and a
  redirect before S-07 renders, so it is for a caller that holds no module — S-10's and S-11's way back, a report just
  created — and for a row whose `resumeModule` is `null`.

- **What a screen draws only once it is opened is fetched then, through `client/on-demand/`** (task 276.1;
  `architecture.md` §12.5.6's task-276 row (1) … (4)): `onDemandPart(() => import('./the-part'))` at module level beside
  what draws it, read with `useOnDemandPart`, and for a form `shared/form-on-demand.tsx`, which owns the words for *on its
  way* and *could not be loaded*. **Not `next/dynamic`**, whose rejected import stays rejected for the page's life with no
  error boundary here to catch it. The form library is the case it was built for: no step waits for `react-hook-form`,
  and `src/test/first-load.spec.ts` walks the step's static imports and names the chain that brings it back. What
  the opener and the fetched module both read lives in neither: `FIGURE_FORM` is in `tools/`.
  S-09 keeps its forms in its first load by decision: they work with no connection.

- **A row of a long list compares what it draws, and a value only a press needs is read at the press** (task 276.2).
  S-08's findings are `memo`'d on the finding and its weight, and `useAutosaveNow()` hands back a getter for an act that
  turns on the queue — *is anything unsent?* — and shows nothing of it. Reaching for `useAutosaveContext()` re-renders the
  reader on every event of every flush: it is for what draws the queue, the indicator and the two banners.

- **Every route is a shell since task 137** (`shell-composes-only`): it pins the locale and renders a section in its
  feature's `components/`, which reads, decides the arm and draws — task 134 gave the shape to the routes declaring a
  second component, task 157 to `(identity)`, and task 137 to the last seven that held their read, each with a
  `loading.tsx` where the whole body waits on it. **One deliberate exception to the loading half**: S-07's entry
  redirector (`features/wizard/components/entry/report-entry.tsx`) has none, because a boundary at
  `reports/[reportId]` would also wrap every step beneath it and fall back over the wizard on each module switch. A
  new route follows the shells; a record route under an index takes a `loading.tsx` of its own, since the index's
  would otherwise draw the list's heading over it.
- **Never import `next/link` or `next/navigation`'s locale-aware members.** Use
  `@/i18n/navigation`. A raw `next/link` renders a working-looking anchor that drops the locale
  prefix: nothing throws, nothing logs, and it survives review. Lint-enforced.

- **`UNAUTHENTICATED_SEGMENTS` is the auth boundary, it is a list, and since task 26.3 it lives in
  `src/lib/route-access.ts`.** Route groups are invisible in URLs, so `(public)` and `(identity)`
  cannot be detected from the path. The default is closed — anything unnamed requires a session.
  Adding a public screen means adding it there.

  It is shared, never copied: §4.3's post-sign-in branch reads it too (a route that needs no session needs no organization), and a drifted copy would either bounce a public screen to sign-in or quietly stop bouncing an authenticated one. `lib/` rather than beside the proxy because
  `post-sign-in.ts` deliberately carries no `server-only`.

  **Never read the locale as path segment 1.** The source locale is served *unprefixed*
  (`localePrefix: 'as-needed'`, architecture.md §10.8), so `/home` and `/ru/home` are the same
  route in different languages. `routeSegment()` resolves the first **non-locale** segment for
  exactly this reason: a positional read treated `/home` as the public marketing home and failed open for every authenticated Romanian route, unseen because every test URL carried a prefix. `e2e/web/routing.spec.ts` is the guard now.

- **The active organization never appears in a URL.** UX-2, and it is a security property, not a
  style: a second source of tenancy turns an org-switch race or a revoked membership into a
  cross-tenant read (AD-2). Language is the opposite case and *is* in the URL — do not
  generalise from one to the other. Romanian, the source locale, is the one that is **not** in
  the URL: `/register` is Romanian, `/en/register` and `/ru/register` are the others, and
  `/ro/register` 307s onto `/register` (architecture.md §10.8). Build links with
  `@/i18n/navigation` and this stays automatic; hand-built `/${locale}/…` strings do not.

- **Only the marketing home prerenders; every other zone is forced dynamic at its group** (task 74.4; `architecture.md` §14.2, amended 23 Oct 2026, and §12.5.6's task-74 row (3)). The root `[locale]` layout forces nothing. `force-dynamic` sits on `(identity)`, `(app)`, `(help)`, the legal document page (it reads A-21's operator per request) and the `[...rest]` catch-all, which sits outside every group so no group's setting reaches it. `(public)` is the only zone the framework may cache, by static rendering and never `"use cache"` (see the route-group table's `(public)` row). `(app)` is forced for the reason that survives everything: every route below it is tenant-scoped, and §14.2 treats framework caching there as a tenancy risk, not a performance question. `e2e/web/static-rendering.spec.ts` fails on a prerendered page outside `(public)`.

  **Before un-forcing a group, check its `loading.tsx` first** (26 Aug 2026). Next passes it no props, so it cannot call `activateRequestLocale` the way every page
  does — it resolves messages through `requestLocale` alone, which is correct only *because*
  everything is dynamic. Un-force `(identity)` and S-03's loading state silently renders the source
  locale to a Russian reader while the page beneath it renders correctly. Nothing would catch it: a
  loading state is transient, so no browser test asserts one.

  **And a route that can `notFound()` on its data cannot have one at all** (task 134, found by
  `wizard.spec.ts`): a route-level `loading.tsx` flushes the shell with a 200 before the section has
  read anything, so the 404 the stale deep link deserves never reaches the wire. The wizard's step is
  that route; its loading state, when it comes, is a boundary inside the shell below the point where
  the module is known.

- **There is exactly ONE `NextIntlClientProvider`, in `[locale]/layout.tsx`, and it takes no
  props** (task 99, 7 Sep 2026). Rendered from a Server Component it inherits `locale`, `messages`,
  `formats` and `timeZone` from `i18n/request.ts`, so every client component in every route group
  reads the catalogue its request already resolved. **Do not add a second one.** Adding a top-level
  namespace is a catalogue edit and nothing else — no provider to update, and a unit spec that
  mounts its own provider is the only place the subset still has to be named by hand.

  **A second provider is wrong, not merely redundant**: next-intl treats `messages` as **atomic**, so a nested provider replaces rather than merges and narrows its own subtree; the scoping it once served (keeping the B1–B11 labels out of the bundle) ended when **OQ-58** served those labels through the API on the wizard's step read. What is actually in
  `src/messages` is 14.4 KB gzipped in `ro`.

  **A `MISSING_MESSAGE` here renders as an empty string, not as a key.** `request.ts`'s
  `getMessageFallback` returns `''` because UX-97 forbids a visible missing-translation marker and
  the key is an internal identifier. So an under-provided namespace is invisible in a screenshot
  and shows up only where a test asserts on visible text — which is why the browser suite is the
  check that matters when anything about messages changes.

  `forms` (`show`, `hide`, `summaryTitle` among its keys) is the namespace for strings the **form layer** needs that `packages/ui` cannot own (UX-79: it owns no text) and no screen owns either, because every screen with a form needs the same words. **A layout synthesising part of
  another screen's namespace is the tell** that a string does not live where it belongs.
  `identity.unreachable` is the outstanding case and is *not* a `forms` string — its honest home is
  `chrome`, and moving it is a catalogue change with readers to update.

- **A Client Component reads its own words; catalogue text does not arrive as a prop** (task 158,
  15 Sep 2026, project owner). Under the one provider above, `useTranslations` works in every Client
  Component, so a parent — Server or Client — resolving strings for a child and passing them as
  `labels`, `label` or a `NoticeCopy` is a second place to resolve the same keys, and it discards the
  key typing `global.d.ts` exists for: a `string` prop accepts anything. The old reasons had lapsed: task 99 serves every namespace, and the ICU translator is already in the chunk every route loads (`architecture.md` §12.5.6's task-158 row).

  **Three kinds of text still cross a prop, and each is a decision rather than a leftover:**
  - *Per-caller wording* — a shared component that says different words on different screens:
    `IndexView`'s caption and empty state, `PolicyPasswordField`'s label, `SignOut`'s two wordings,
    `PasswordForm`'s intro. The component cannot know which; its caller does.
  - *Data* — a label the api serves (OQ-58's disclosure labels, a field's or an axis's name), and
    every `packages/ui` prop, since that package owns no text (UX-79).
  - *Records keyed by a value the api supplies*, built on the server from `getMessages()` — countries,
    legal forms — because a translator call cannot take a code the api
    sends. Left as they are by the owner's scope for task 158. A record over a vocabulary known when
    the code is written is not this case, which is why `StepField` reads its markers by literal key.

  **No gate enforces it** (owner's decision): this bullet and review. The shape to look for is a
  `labels={{ … t(…) … }}` handed to a component under `src/`, and a spec that mounts no
  `NextIntlClientProvider` is where it tends to hide.

- **Formatting has one home.** `src/i18n/formats.ts` declares named formats; components reach
  them by name through `useFormatter()`. `toFixed`, `toLocaleString` and `new Intl.*Format` are
  lint errors, because NFR-26's stated verification is a static analysis rule.

  **A year is a date, not a number** — the trap the `year` format exists for. ICU formats a bare
  `{year}` argument holding a number, so `2026` renders as "2 026" in `ro`/`ru` and "2,026" in
  `en`: the space thousands separator §11 asked for everywhere else, in the one place it is
  wrong. Format the date (`format.dateTime(date, 'year')`) and pass the string.

- **Nothing user-visible is derived from the clock in a Client Component.** The copyright year is
  computed in `SiteFooter`, a Server Component: computed on the client it would be evaluated
  twice, and a reader in Tokyo at 23:30 Chișinău on 31 December would hydrate a different year
  than the server rendered. It also uses **Chișinău's** clock rather than the reader's, which is
  NFR-34's test on a small case — a Moldovan company's legal statement must not change answer
  with the reader's timezone.

  **Its scope is what is server-rendered and hydrated** (amended 22 Sep 2026, project owner, task 50.2.2;
  `architecture.md` §12.5.6's task-50.2 row (5)). Both reasons need a render on each side: two evaluations to
  disagree, and a timezone to change the answer. A Client Component drawing what it fetched after an interaction —
  the notification panel's list, opened by the bell — has neither: nothing of it is in the server's HTML, and
  next-intl's formatter in the browser carries the configured timezone, not the reader's. There it may word *today*
  from the browser's clock. What it gives up is a wrong device clock mislabelling a notice near midnight.

- **`requestLocale` and `setRequestLocale`, not `next/root-params`.** next-intl marks both
  deprecated — the strikethrough in `[locale]/layout.tsx` is expected, not an oversight — but root
  params throw inside a Route Handler (Next E1043) and the module is a compiler-replaced
  placeholder that throws on plain import, breaking unit tests that reach `request.ts`. next-intl
  also states they are unsupported in **Server Actions**, which is how this app reaches the API, so
  Route Handler support alone does not unblock it. Migrate when both are supported. Logged as
  OQ-39 in `architecture.md` §18.

- **A credential form fails explicitly without scripting; it does not work without it** (task 153; §12.5.6's
  task-153 row). Every credential form that exists as markup before hydration submits through
  `shared/credential-submit.tsx`, disabled until the page has hydrated (`client/hydration/use-hydrated.ts`), and draws
  `shared/scripting-required.tsx` — a notice inside `<noscript>`. A form whose default button is disabled is not
  submitted by Enter, so a press before hydration sends nothing; task 96's `method="post"` stays beneath it. **A new
  credential form takes both**, and `e2e/web/form-method.spec.ts` drives four of the seven with scripting off. A form
  that appears only after a press — the re-authentication dialogue, S-28's second factor — needs neither.
  **Two buttons with no credential are held by the same hook** (15 Dec 2026, the row's amendment): S-39's create,
  which lost presses on a slow device, and S-02's confirm, by the same reasoning. They draw no notice, and a browser journey presses
  either with no wait of its own, since Playwright waits for a button to be enabled.

- **Everything polls, and two surfaces are also pushed to — never instead** (AD-15, task 149).
  `client/push/` holds one socket per tab to the api's origin (`PUBLIC_API_URL`, read at request
  time; unset, no socket opens), wanted only while the tab is visible and a surface subscribes — closed at once when the
  tab is hidden, and five seconds after the last surface leaves, which carries it from the workspace's frame to the help's
  (task 276.4). **A poll's next turn is timed from its last read, not from its mount** (`untilNextPoll`), or a reader
  crossing often would never see one. A
  frame reaches a surface through `useFrame`, and **its handler is the surface's existing refetch
  and nothing else** — nothing paints from a frame, and UX-138 admits no connected or reconnecting
  state anywhere. **Every event in the catalogue names its poll floor** in
  `client/polling/poll-schedule.ts`'s `ACCELERATED_POLL_INTERVAL`, typed over the catalogue, and
  `src/test/poll-floor.spec.tsx` holds each surface to its schedule with the socket forced off —
  so a new event fails `typecheck` until a surface polls its authority. A surface the server
  renders polls with `useRefreshPoll` (S-16's `router.refresh()`), a client query with its own
  `refetchInterval`; a frame must not lengthen either (NFR-110).

- **TanStack Query is for client islands, and calling the API directly from one is a security
  bug, not a shortcut.** It is here for the query polls — order state, export jobs, the unread count — plus autosave's flush — its first
  live consumer since task 35.2, as the *transport* of one mutation per step and not as the queue
  (§12.1, shared catalog pin with `apps/admin`; one provider, the `(app)` layout's — see "The wizard"). Everything reachable server-side keeps going
  through `src/app/api/[...path]` and `src/server/session/session.ts` — that proxy is what holds the
  access token out of browser JavaScript (AD-9, AD-12). A `useQuery` whose `queryFn` fetches the
  API origin itself works perfectly in development and moves the token to exactly where AD-12
  says it must never be. Point every `queryFn` at the proxy path.

- **There is no global client store** (OQ-41 follow-up) — the root `CLAUDE.md`'s "State has four homes" is the rule; here, server state is Query through the proxy, URL state is `searchParams`, and the session and active organization are server-side.

- **Two `setX` calls in one handler mean one `useReducer`.** The rule is in the root `CLAUDE.md`
  ("State has four homes"); what is local is where it bites here. `features/organization/`'s
  `access-state.ts` is the worked example — S-16's `pendingRowKey`, `notice` and `confirming` were
  three `useState`s that every handler wrote two or three of. The reducer lives beside the feature
  rather than inside the provider so its transitions are a unit spec; the provider is wiring.

  Two things specific to this app. `dispatch`'s stability matters more here than it would with a
  compiler: `reactCompiler` is off (see the memoization trap below), so a `useCallback` with an
  empty dependency list is one fewer list to keep honest. And a Server Action's result reaches the
  reducer as **one event carrying the outcome** — `ACTION_SETTLED` with the notice already built —
  rather than as a branch that dispatches two different actions, which puts the outcome-reading in
  the component where the rest of the wire handling lives.

- **A component calls a Server Action through `answerOrUnreachable(…)`** (`client/server-answer/`, task 311;
  §12.5.6's task-311 row), and a lint rule refuses one that does not. With no connection the call rejects, and a
  rejection inside a transition goes to the nearest error boundary: this app has none, so Next's English page takes the
  place of the form and of everything typed in it. The helper answers `unreachable` instead, which every outcome's reader
  already words. Four things to know:
  - **Never `router.refresh()` after an `unreachable` answer.** With no connection Next turns it into a page load, which
    loses the page the helper just kept — and a poll that refreshes asks `browserOnline()` (`client/connection/`) first.
  - **It answers once Next's router has finished with the action**, a turn after the action itself, so a dialogue may be
    closed by its address on the next line. An address moved while the router is still applying the action's page can lose
    that page (Next 16.3.0): the save stands, the notice says so, and the screen shows what was there before it.
  - **An action that answers nothing** — a redirect, or a revalidation — goes behind `OneButtonForm` (`src/shared/`), or
    `usePressedAction` where the control is not a button of its own.
  - **A test's stand-in for a redirect carries Next's digest** (`NEXT_REDIRECT;push;/…;307;`). A bare
    `new Error('NEXT_REDIRECT')` reads as a call that never arrived, as it should. And a spec that mocks
    `next/navigation` spreads the original, since the helper reads it.

- **A context is read with React 19's `use(Context)`, not `useContext`** (2 Sep 2026, task 35.2's
  convention review). The composition skill's §4.1 names the replacement, `react` is pinned at 19. Same semantics; one API.

- **A context provider wraps the screen, not one region of it** (29 Aug 2026). `AccessProvider`
  was rendered inside `AccessBoard`, so S-16's invite panel — `AccessBoard`'s sibling — kept its own
  `useState` for the same thing the reducer already held. Two consequences, and the first is
  described verbatim in the comment on the branch that prevents it: a settled invite notice survived
  an unrelated row action starting, and two settled outcomes could show at once. **A provider around
  part of a screen will invite the rest of the screen to keep state of its own**, and the sibling's
  copy is invisible to every test the provider's own region has.

  Where two regions genuinely must render the outcome in different places, put the *place* in the
  state — `NOTICE_REGION` and a `PlacedNotice` — rather than giving each region its own value. One
  value keeps "two outcomes at once" unrepresentable; the region keeps the copy honest, and here it
  had to: the invite refusal reads *"find the person in the list above"*, which is only true
  rendered below the list.

- **A callback that takes both an outcome and what-success-says makes every caller supply a dead
  argument** (29 Aug 2026). S-28's sections were handed `onSettled(outcome, success)`, so each
  imported `API_OUTCOME`, read the discriminator itself, and then passed success copy on branches
  where the outcome was provably a failure — three such call sites in one file. Invert it: the
  section says what to run and what a success *means* (`perform({ section, action, onSuccess })`),
  and the container owns the refusal. No section imports the outcome vocabulary now. The smell is a
  parameter only one branch of the callee reads.

- **A form field is `@easyesg/ui/forms`, not `TextField` + `register`.** The bound controls take `control` and `name` and derive the rest: `<FormTextField control={control}
  name="email" label={…} rules={{ required: … }} />`, with `<FormSummary control={control}
  title={…} />` above them. Reaching for the presentational `TextField` in a form means
  reintroducing the hand-kept id, error and summary wiring the layer removed (root `CLAUDE.md`, "Form state is `react-hook-form`"). The unbound controls stay exported for what is not a form: a filter box,
  a search input, a read-only display. Prefer
  **`useWatch({ control, name })` over `watch()`** — one field's subscription, and the API
  `react-hooks/incompatible-library` does not refuse to compile.

- **No compiler memoizes for you; what is memoized here is by hand.** `next.config.ts` sets
  `reactCompiler: false` with a recorded reason (AD-9 — off until the wizard's render profile is
  measured), so the escape hatch the `vercel-react-best-practices` skill names in
  `rerender-memo.md` — *if React Compiler is enabled, manual memoization is not necessary* — does
  **not** apply in this repo. Raised by the project owner, 24 Aug 2026.

  Not "add memoization everywhere" — the same skill's
  `rerender-simple-expression-in-memo` says a simple expression with a primitive result must stay
  unwrapped, because the dependency compare costs more than the expression. What it does mean is
  that in a **Client Component** the three cases below are yours to handle by hand, and nothing
  will flag them:

  - a non-primitive (object, array, function) passed as a prop into a `memo()`'d child, or into a
    `useEffect`/`useMemo` dependency array — recreated each render, it defeats the thing it feeds;
  - genuinely expensive derivation — parsing, sorting, grouping a list — recomputed per render;
  - `useCallback` for a handler whose identity a child or an effect actually observes. A handler
    passed to a plain DOM element observes nothing, and wrapping it is noise.

  **497 files here are Client Components**, so the three
  cases above are live questions in every one of them — `access-context.tsx` is the worked example,
  where `useCallback` and `useMemo` are load-bearing because a rebuilt context value re-renders two
  consumers per row. `eslint-plugin-react-hooks` 7.1.1 already runs the compiler's static analysis and
  will tell you when a component is *un*-compilable (`react-hooks/incompatible-library` fires on
  RHF's `watch()`, which no form here calls any more) — advisory while the compiler is off, and worth reading as
  the signal it is.

- **A `useTransition` pending flag and the state the transition sets do not commit together, so
  never assert on one right after awaiting the other** (28 Aug 2026, found by CI). `verify.spec.tsx` asserted a button enabled straight after awaiting an alert that had resolved first. React may flip `isPending` in a *later* commit, so that
  assertion sampled the button mid-transition and found it `disabled` with `aria-busy="true"`.
  Asserting on **content** after an await is safe; asserting on anything derived from `pending`
  needs `waitFor`, as `access-board.spec.tsx` already does.

  Such a flake can pass every local run and even one of the two CI jobs that run the unit suites (hermetic as `pnpm test:coverage`, and `BILLING_ENABLED=false`) while failing the other, so treat a red job whose diff cannot explain it as a timing assertion before hunting a regression.

- **Children handed to a Client Component that slots them cross the RSC boundary as a Flight reference and 500 the route** — the root `CLAUDE.md`'s "A component that slots may not be a client boundary" is the rule and its gate. The half that is yours, and no gate sees: never let a Server Component write the nodes a client component slots — `AccountMenu`'s row `render` is the live case, which is why `shared/account-corner.tsx` being a Client Component is load-bearing.

- **An async Server Component's element goes in one slot; drawn twice, it is two elements** (8 Oct 2026, task 42.2).
  React's Flight encoder writes an object once and refers to it by path from anywhere else it appears, and an async
  component's output travels as a row of its own. S-07 built one `<ModuleRail>` and placed it twice — the docked list
  and the compact switcher's child — so the shell's row referred to itself *through* the list's row. The shared object was a lucide icon's module-level `iconNode`, drawn in the heading and on the current module's row. The list's row then referred
  back into the shell's, and **the browser's Flight client waited on the cycle forever**: a client navigation never
  committed and a full load never hydrated. No error, no console line, an idle main thread. Building the glyph per render does not help (the `iconNode` is still shared); two
  elements do (`rail()` in `wizard-step.tsx` and `calculator-step.tsx`). **A component drawn in two places is called
  twice, never placed twice** — and the shared object that closes the cycle can be anything, so the rule is about the
  placement. Searched for the shape: no other Server Component places one element in two slots.

- **`⨯ Error: The destination stream closed early.` (digest `2667547900` in the main checkout) in a gate log is a stream the
  client abandoned, not a render that failed** (13 Sep 2026, measured rather than assumed). React
  raises it (Flight's and HTML's renderers register it on the destination's close), and it is logged only when the HTTP response closes while a render still has work. The digest is derived from the error and the message is a constant, which is
  why unrelated screens share **one digest**: an error thrown in this app's code carries its own message
  and a digest of its own. Every request the probe below found pending was a Flight response.

  **Where the browser suite produces it**, each attributed by a probe that listed every request still
  pending when a page was abandoned:

  - **the production router's viewport prefetches** — `post-sign-in.spec.ts`;
  - **a Server Action's streamed response** — S-15's save;
  - **an action abandoned on redirect** — S-13's archive.

  **Intermittent by construction.** A journey aborts dozens of prefetches, and the server logs only the
  few still rendering when the abort lands. It predates task 142 (logged at `08064b7`).

  **The number is the checkout's, not the error's** (task 259, read from Next 16.3.0's `create-error-handler.js`): the
  digest hashes the message with the stack, and the stack carries the installation's absolute paths, so a worktree's
  run logs another number for the same error — `739104879` from `.claude/worktrees/quirky-swartz-4eb952`, on all 24 of
  its lines. What holds everywhere is one digest shared by every such line across unrelated screens.

  **What would make a line like this a finding**: the same `⨯` with any other message, or this
  message with a digest the run's other such lines do not share — that is a render that threw, which is `Slot`'s shape above, and it
  hides behind a green suite exactly as that one did. Silencing this one (`prefetch={false}` on the
  workspace tier, say) would trade navigation for a quieter log, and is not a decision taken here.

## Before you add a screen

- It has an `S-nn` in `design_spec.md` §4.4, or it is one of the public/legal/help surfaces that
  deliberately has none — which is itself an open question, not a licence to invent an id.
- **The locale ritual is declared once, in `src/i18n/page.ts` — do not restate it.** A page
  types its params as `LocaleParams`, opens with `await activateRequestLocale(params)`, and
  gets its tab title with `export const generateMetadata = localizedPageTitle('<namespace>')`
  (the namespace must carry a `title` leaf, enforced by type). What cannot be centralised is
  the *call*: Next renders layouts and pages in parallel, so `[locale]/layout.tsx`'s
  `setRequestLocale` does not reach its pages — one line per page is the floor. A hand-written
  `const { locale } = await params; setRequestLocale(locale);` in a page is the DRY violation
  this module removed (post-task-22 review, 21 Aug 2026).
- It is an instance of one of the ten archetypes (§4.6). A screen that fits none is an
  escalation to design review.
- All eleven §8.1 states are designed before implementation. An undefined state is a defect, not
  an omission (UX-90).
- Every string is a message key. Every error states what failed, the consequence, and the action
  that resolves it (NFR-79) — the "what now" slot is required, not optional.
- No internal identifier reaches the screen: no `FR-`/`UC-`/`S-`, no enum member, no taxonomy
  element key, no problem-type slug.

## Before you call it done

The root `CLAUDE.md`'s "Closing a task" says which run a close and the end of a Stage each get, and
whichever applies is necessary rather than sufficient: the gates prove the code *runs*, not that it
*belongs here*. Every finding the project owner has raised on
this app and on `apps/admin` was invisible to all seventeen — a screen carrying the wrong idiom, a
screen that did not match its artboard, components in the wrong folder, no memoization anywhere.
Gates cannot see any of those, so a convention pass is part of finishing, not a courtesy after it.

Run it against **the diff**, not from memory, and in this order:

1. **Load the `vercel-react-best-practices` skill and read the diff against it.** Every task that
   adds or edits a `.tsx` file under `apps/web`, no exceptions — 70 rules in 8 categories, and its
   own priority order is the one to use: waterfalls and bundle size are CRITICAL, re-render
   optimisation is MEDIUM. The categories that bite hardest here are `server-` and `async-`,
   because most of this app is Server Components; `rerender-` applies inside the
   `'use client'` files, where the memoization trap above says the work is manual.
2. **Load `vercel-composition-patterns`** when the change adds a component API or a third boolean
   prop to an existing one — that prop is the smell UX-89 names, and the skill is installed for it.
3. **Load `one-idea-per-file` and `one-kind-per-folder`** whenever the diff adds, splits or moves a
   file under `src/` (task 132) — the first for how each file is cut, the second for where it landed.
   The folder skill holds in every directory under `src/`, and `features/organization/` is the tree
   that meets both.
4. **Re-read this file's traps and the checklist above** against what you actually wrote. They are
   not background reading: each one is a defect that already happened here once.
5. **Re-read the screen's own source** — `design_spec.md` §4.4's `S-nn` row and the artboard in
   `design/screens/` — and check the built screen against it. "I read it before starting" is how
   A-01 shipped without its staged flow; the check is against the finished thing.
6. **Say what you did not apply, and why.** A rule considered and declined with a reason is a
   decision; a rule never opened is an omission wearing the same clothes.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
