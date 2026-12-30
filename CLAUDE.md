# easyesg — ESG Platform (MVP)

## What this is

Multi-tenant SaaS letting Moldovan SMEs produce a **VSME Basic Module (B1–B11)** sustainability
report — and, since 25 Aug 2026, the **Comprehensive Module (C1–C9)** additively over it
(`problem_overview.md` OQ-12: a report-level scope flag per D-A, sold as its own plan scope) — in
RO / EN / RU, calculate Scope 1 + location-based Scope 2 emissions (feeds B3), and export
to PDF and the official EFRAG Excel Digital Template — plus a self-serve billing/invoicing stack with
Moldovan fiscal compliance (e-Factura mandate, 1 Oct 2026).

Scale envelope: ≤2,000 orgs · ≤3,000 users · ≤2,500 reports/year · ~150 peak concurrent · <100 GB.
Peak season is April–May (statutory filing window).

## Current state

**Four applications and six packages; identity, organization and the reporting core are live end to end. Also live: notification dispatch (task 49), each notice recorded with a delivery per recipient and channel (50.1.1), each recipient's centre on screen with its unread count in the band (50.2.1), an administrator's reminder about an open report (50.3), and the outstanding-report and deadline notices raised by the worker's first scheduled job (51.2), notices past NFR-109's retention purged by its fourth (163), and accounts left unverified or in setup past their seven days deleted by its fifth (200), and the append-only stores' partitions made a quarter ahead and those past 24 months cut by its eighth (262); each raised notice's raise-to-dispatch timed per channel on the worker and served for Prometheus to pull, read on the dev stack's Grafana (202.1); a PDF export's job on the worker, printed by `apps/renderer` as a tagged PDF/A-2a and PDF/UA-1 file, stored and recorded (44); the EFRAG Digital Template patched in place (`packages/xlsx-patch`), a report's template pin resolving its registered binary (45); the Excel export's job, a report written into the template it pins through a map per template version, its marks as footnotes, gated by opening it in LibreOffice Calc, with a golden-report corpus holding both files to one expectation (46); an export asked for, watched and re-downloaded on S-11 and a report marked filed there (47), its latest file downloaded from S-06's list (216); the change trail read back on S-12 from a field, an entity's record and the organization's profile (84); the marketing home, the one page the build prerenders (74), redrawn under a bar of its own (305), its opening drawn apart for a phone (306), beside the legal set (75); the cookie banner and its settings, each answer recorded and purged after twelve months (223), one sentence on a phone (307); FR-61's published content — help topics, articles, plan copy — read with no session, each item falling back to Romanian and the gap reaching FR-64's queue (76); the help centre on it, under the chrome the reader's session calls for, and a request to support recorded under the reference support access cites (77), drawn as its artboards draw it (227), with support's promise — its hours and the reply a request can expect, counted in Chișinău's working hours (228) — and each article naming its place in the report, its reading time and the day it was published, printable through the browser (229), and the articles read most this month on a member's S-32, ranked by the readings S-33 posts once loaded in a browser, naming no reader (230), and whether it answered the question, a vote per article and calendar month, its counts shown from the twentieth (231), and each search recorded with nothing naming its reader once its results load, with what a reader says nothing answered, kept twelve months and purged by the worker's sixth job — A-23 in the console listing the frequent and the unanswered and choosing the searches a member's S-32 offers as *Others searched for* (232), and the platform's status an operator publishes on A-24 — a state, a message per language and planned maintenance — reported on a member's S-32 (233), and the files S-32 offers both readers to save — a data checklist, VSME in one page and an energy worksheet computing tonnes from the latest factor set, in each language — stored by digest and served by the api and the web with no session (234), the worksheet written again by the worker whenever a factor set is published on A-05 (266), and help that knows the work — the bands' *Help centre* carrying the screen it was opened from, S-32 naming the reader's open draft with its module's articles and listing what the account saved, S-33 opening the article's field the draft leaves unanswered and saving the article for later (235), and a request to support carrying its context — the report and section a member names with the taxonomy version and factor set it pins, the role, the interface's language and the browser — its question kept in the browser until sent and its sender mailed a copy a reply to which reaches support (236), and a member's files — up to five, 20 MB together, judged by their bytes — stored, scanned for malware by the worker against the stack's own ClamAV and linked from support's mail by an address that expires in seven days, an infected file refused and never linked (237), and read-only access to the report a request names given with it by an Organization Administrator for 24 hours — any support operator's to read, listed with every read on S-16 and running on A-07 (238), and where each request stands — marked answered, closed or open again by support on A-22, each mark audited, read back by its sender on S-34 beside the median working time to a first answer over the last 30 days (239); and a staging environment at `staging.easyesg.md`, on the shared host magnamed runs on, deployed by hand from the images CI publishes (71.3, 72.2, 72.3); and the console's platform half (67) — a Platform Administrator's console roles and permissions, a locked tenant account released with a reason, A-03's content drafted, reviewed and published as a set with each locale's sign-off, A-04's taxonomy versions, mappings, adoption and exposure with migration runs a worker executes one report at a time keeping each report's prior state, a breaking run's report kept or put back by its Organization Administrator on S-49, and A-05's factor sets, thresholds and validation rules, a threshold change telling each organization whose open report it obliges — edited since task 295 in tables, each set saved as one shared draft and published later, a factor revision that starts inside an open-ended one closing it that day, and a published revision gone back from in one step (295), each such change confirmed over how many organizations and open reports it reaches, a threshold's counted by the worker (296). Also live: FR-105's metering stream, append-only by privilege across its monthly partitions, recording each report's first value saved, each module reached and completed, each rule fired and each completed export with the segment FR-83 reads (62.1, 62.4, 62.5), read by A-06 in the console — FR-83's four figures, the module funnel and the top rule firings, exportable as a CSV the system audit log records (69). And the tenant interface's language choices and addresses kept to the platform's offer — `GET /locales`, read with no session by the web's proxy, which hands it to every dynamic group and keeps no request waiting for it while it holds an answer (274), the prerendered home keeping every built locale (252). And the advisor firm's half of its relationships with its clients (116) — an organization recording its type, the advisor type founded on S-04 with no reporting entity and landing on S-41, its request for a client by an administrator's address, the client's grant, decline and revocation, the end of an engagement, the expiry the worker's job applies, and each staff member's client scope chosen on S-16 — and entering a client through it (117): `PUT /session/organization` and every request after it judged by the relationship and the person's staff scope, the firm role carried, and the grant's entities bounding every entity-owned table by row security. And the advisor workspace (118): S-40's roster in its six states, the firm's *Clients* entry and Home, with each grant's entities and the end of an engagement; the clients a person may enter listed by `GET /memberships` and drawn in the switcher through their firm; S-42's board, one scoped read per client, a failed client named and retried alone; and its workbook, the board's seven columns written on the request. And the client's half (119): S-16's *Advisors* view — pending, active and declined, each active grant with its entities, last day and the firm's people able to enter — its review starting from no entity, the change of a grant, the revocation, and a single-use access code living 168 hours, which S-41 takes beside the administrator's address. And the advisor domain's notices (121): each change of a relationship — requested, granted, changed, declined, revoked, ended, expiring at its two lead times and expired — told to the side FR-203 names, in that side's own centre and by email, a category no preference can switch off; and the deadline, outstanding-report and report-update notices of a client reaching the firm's people who hold edit access to its entity through a relationship. And a firm's person taken out of a client — the grant revoked, run out or ended — landing on S-37 at their next request, signed in, told why and which client (267). And each change a firm's person makes inside a client recorded with the firm it came through, the client's change history naming it rather than marking the person removed, after the engagement ends too (271). And the monitoring organization's own half (245) — the monitoring type founded on S-04 with no reporting entity and landing on S-44, a client added on S-45 by its easyESG name and an administrator's address, matched folded or waiting with the address invited until a company of that name and administrator is founded or renamed, the roster read whole by the Administrator and limited for an officer, a relationship ended or a request withdrawn from S-44's ⋯, and each officer's clients limited on S-16, *all clients* first. And the client's half (246) — a monitor's request granted read-only with an optional last day or declined with a reason on S-16's *Monitoring* view, revoked behind its consequence dialogue or expired by the night, each active monitor with its last day and the officers able to open the report, and the record of who opened it, read now and written by task 248's entry — and the report requests (247) — the monitor asking one or many granted clients for a report by year, scope and due date in Chișinău, changed or withdrawn on S-46, and the client naming the report that answers on S-16, a change, a narrowed scope, a moved year or a deletion that the named report no longer meets un-naming it, and S-07 naming each organization following it — and an officer's read-only entry into the report a client named (248): the client listed in the switcher through its monitor, entered by the Administrator or an officer whose limit admits it, the request bound to the named reports by row security in a `READ ONLY` transaction, each opening recorded at the entry, the report read whole — values, findings, figures, trail — and its exports downloaded with nothing written, the client's tier offering *Reports* alone, and a session the client's revocation or expiry ends landing on S-37 told why — and the shared-figures copy (249): each numeric figure of a report a client names, with one progress row per report, held in the monitor's own tenant and brought in step by the worker whenever the database marks a change that reaches it stale, removed at an un-naming, a withdrawal, a revocation or an expiry, a nightly check reporting any disagreement as a metric beside the save-to-copy time — and the monitoring workspace (250): S-47's progress board under *Progress*, each open request in one of five states with its completion and whether that is a draft's or a filed report's, counted over the rows the reader sees, and S-48's combined figures under *Figures*, a row per named request of one year, a column per figure chosen among those offered, its totals per unit saying how many rows and drafts they cover, each written to Excel in the request and cut to an officer's clients — and FR-228's notices (251): each change of access and of a report request told to the side FR-228 names, the monitor through its Administrators and each officer whose limit admits the client, in a category no preference can switch off, the deadline notices serving a monitor's due date from the worker's morning sweep, and a reminder to overdue clients from S-47, once a request in 24 hours — beside the privacy notice's version 1.2, provisional, saying a draft may be shared with an organization the client approves, which counsel approves before the pilot. And the record of a data-subject request (196) — what was disclosed, corrected, erased or exported, what an erasure kept and whether it was in time, written from the request's row on A-22 once carried out, corrected by a new record, naming no person and kept six years in an append-only store of its own. And the erasure itself (197): support reads on A-22 what erasing a request's sender would remove and keep, across every organization they were in, then erases the account and the address's traces and writes that record in one transaction, by a database function that takes the ticket and nothing else and refuses while the person is the only administrator of an organization somebody else is in, the queue's finished jobs going on the worker. And a member's own data exported for a portability request (198): support downloads it from the request on A-22 and sends it with its reply — the profile, the memberships and each change the person made, by its moment, organization and kind but never what was typed, which is the organization's — its making the request's record, the file kept nowhere. And what the outbox has sent, pruned (279): a dispatched row goes thirty days after its dispatch with the finished job it became in Redis, by the worker's nightly job, one whose work is still to be done kept. And how the signed-in screens are drawn — light, dark or as the device prefers — chosen in the account menu and kept on the account (288). And B3's energy totals and B7's totals of each kind of waste worked out from their parts as EFRAG's workbook works them out, and typed by nobody (290). And B1's sites found by their address and placed on a map (292): the platform's own search over OpenStreetMap's data for Moldova and Romania, one more container, and one map file of Moldova the api serves a tile at a time — no address leaves the platform, and a site is answered by hand where either is missing. And an activity named in its own revision of the classifier (297): B1's members and every export by CAEM Rev. 2.1's own names, an entity's older codes pre-filling what they became, S-13 offering the new revision from 1 January 2027 by configuration alone and its administrator replacing each old code there, the list marking a company whose codes wait. And a person who registers signed in once they confirm their address, in the browser they registered from and in no other, whose waiting page goes on by itself, and at once when they registered from an invitation (308). And a window wider than the drawings used: the report's questions running up to its check, each answered beside its words (309). And a first report started from one page: a company with nothing yet met by one card on its home, the year asked on the page that creates the report and opened with it in one request (312). And a row of a report's list taken out again — a site, a subsidiary, a material, a pollutant, a kind of waste, a country — with everything the report holds of it, the rows left numbered by their place on every screen and in the workbook (313). And what a company's record lacks given where its report starts: the IDNO, the legal form and the activities asked of an administrator on *New report*, only where they are missing and never required, saved to the record in the request that creates the report (314). And a site's map that opens on its town, comes nearer by the wheel, two fingers or two presses, says when its pin has moved and puts it back, and opens larger over the page — the whole screen on a phone (315). And the same search and map on a company's own page, over its registered address and each of its sites, whose countries are now Moldova and Romania (316). Billing is structure without behaviour.** `apps/api`, `apps/web`,
`apps/admin`, `apps/renderer` and `packages/ui` each keep their shipped state
in their own `CLAUDE.md`'s "Current state", which loads when you work there; the rows below are the packages with no
`CLAUDE.md` of their own. `docs/task.md` is what is left, in Stage order, `docs/archived_tasks.md` is what has closed,
and `docs/build-log.md` is why each landed as it did.

| Workspace | What is live, and what is not |
| --- | --- |
| `packages/contracts` | The wire contract. `openapi/v1.json` carries 242 paths, 19 under `/auth`, emitted from the controllers by `pnpm openapi:emit`; `src/generated/v1.ts` (openapi-typescript, task 20) plus hand-curated aliases and the RFC 9457 `ProblemDocument` are the exported surface, regenerated and diffed by the same `openapi:check` gate as the spec. Runtime exports shared by both front ends since task 23; a vocabulary marked *held* is held to the generated enum or the wire at compile time. `outcome.ts`: `PROBLEM_TYPE`, the `API_OUTCOME` outcome container and the validated envelope readers (23) — the problem reader keeps a document's extension members, as received, for a screen's own validated reader, and `answersNoBody` decides for both seams which successes carry no envelope, a 202 may (47). `social.ts`: the three `/auth/social` routes, `SOCIAL_PROVIDER`, `SOCIAL_SIGN_IN_INTENT` (24). `admin.ts`: `ADMIN_ROLE`, *held* (67.1); A-08's roster and log vocabularies, *held* (67.4); the log's six credential actions and A-19's aliases (144); the support requests' permission and the log's mark action (239); A-18's enablement-blocker vocabulary and the log's three provider actions (67.11); the log's two category actions (67.10); A-21's aliases, the public operator read's and `ADMIN_LEGAL_CONTROLLER_PUBLISHED` (75). `support-access.ts`: four vocabularies, the log's two actions and their aliases, with `SameSet` in its own module for its second reader (67.9). `awaiting_setup` in `ACCOUNT_STATUS` with `isAccountStatus` (155). `notification.ts`: A-17's categories with `isNotificationCategoryKey`, the channels, the classification and a publication's consequences (67.10); the two reporting categories, `NOTIFICATION_CADENCE` and the two cadence consequences, *held* (51.2); the advisor relationship notices' category (121). `SocketTicket` (147). `events/`: AD-15's catalogue (`events/catalogue.ts`, emitted as `events/v1.json`; `pnpm events:check` diffs it and requires every event's authority to be a path in the contract that answers a GET — 146), its first two events and `EventFrame`, the browser frame, whose three fields `event-frame.proof.ts` holds at compile time (148), `EVENT_NAME` with `isEventName` and the socket's path, ticket parameter and close codes (`events/socket.ts`), which `events:check` holds equal to the api's (149). `second-factor.ts`: `SECOND_FACTOR_ANSWER`, *held*, and `FactorSessionResponse` (190). `calculator.ts`: `GHG_SCOPE` and `LINE_OUTCOME`, *held*, B3's two computed scopes as `CALCULATOR_FIGURE` with `isCalculatorFigure`, S-09's and S-07's aliases (39). `validation.ts`: validation's aliases, `COMPLETION_STATUS`, *held*, and the path the browser reads the rules a run would read from (42). `export.ts`: `EXPORT_FORMAT` and `EXPORT_STATUS`, *held*, each with its narrowing, and S-11's aliases (47). `change-history.ts`: `CHANGE_SOURCE`, *held*, and S-12's aliases (84). `support.ts`: `SUPPORT_TOPIC` with `isSupportTopic`, *held*, its two aliases and the category of its mail (77); `SupportChannel`, support's mailbox as the help centre reads it with no session (227); `OfferedLocales`, the locales the platform offers, read with no session by the web's proxy (252); `HelpDownload`, a file S-32 offers to save (234); `SUPPORT_ACCESS_ORIGIN`, *held*, with `SupportAccessReport` and `OrganizationSupportAccessEntry` — a grant an operator asked for or one given with a request, and S-16's list (238); `SavedHelpArticle`, an article the account saved, and `FieldStanding`, where one of its fields stands in a report (235); `SUPPORT_REQUEST_STATUS` with `isSupportRequestStatus`, *held* to both its enums, S-34's two aliases and A-22's two (239). Also: S-43's aliases and the register request's versions (195); S-31's two aliases, the cookie banner's answer and its record (223); `UpdateReportRequest`, and `DEFAULT_REPORT_SCOPE` with `isReportScope` beside `REPORT_SCOPE` (78); `INPUT_ANSWER`, *held*, and `YES_NO_INPUT`, how a yes/no derivation input is written (79.8); `is_true` in `APPLICABILITY_CONDITION`, *held* (80.1); the published content's aliases — the help topic, the article with its summary, section and link, and plan copy (76); `StepPage`, S-07's step in one read (244); `HELP_VOTE_ANSWER`, *held*, and S-33's vote's two aliases (231); S-32's search, report and chosen search, and A-23's five aliases, with the log's two chip actions (232); `platform-status.ts`'s `PLATFORM_STATE` with `isPlatformState`, *held* to both its enums, S-32's and A-24's four aliases and the log's publication action (233). `PROBLEM_TYPE` gained `IdentityProviderChanged` (67.11), the two setup refusals (155), `NotificationCategoryChanged` (67.10), `ExportFindingsUnacknowledged` (47), `LegalControllerChanged` and `LegalControllerUnavailable` (75), `LegalAcceptanceRequired` and `LegalVersionChanged` (195), `SupportChannelUnavailable` and `TicketReferenceUnknown` (77), `ReportNotEditable` (67.20), `PlatformStatusUnavailable` and `PlatformStatusChanged` (233), and `ValidationFailed`, which S-03 reads as a link not recognised. Since task 67: the console roles and permissions in `admin.ts` (67.13), A-03's aliases (67.5), `taxonomy.ts` — a field's change, a pair's determination, a label's change and a report's place in a migration run, each *held* — with A-04's and S-49's aliases (67.6, 67.7, 67.20), and `rules.ts`'s `RULE_FAMILY`, *held*, with A-05's aliases (67.8) — its sets with their revisions and draft, and the names an operator chooses from, since task 295, with `isGhgScope` and `isApplicabilityCondition` for a set's own content, `isNumberKind` for a disclosure answered by a number, and `MAINTENANCE_PHASE` with `maintenancePhaseOf`, where a maintenance window stands at a moment, which S-32 and A-24 both ask; and since task 296 `RuleReach` and `RuleReachAnswer`, how many a change reaches. Since task 116 `advisor.ts`: `RELATIONSHIP_STATE`, *held*, `ORGANIZATION_TYPE` with `isOrganizationType`, and the relationship's, request's, grant's, decline's and staff scope's aliases; since task 118 `BOARD_CLIENT_OUTCOME`, *held*, and S-40's and S-42's aliases, with `EntitlementNotGranted` in `PROBLEM_TYPE`; since task 119 `ClientAccessEntry`, `FirmPerson` and `AccessCode`, S-16's advisor region and its code; since task 267 `ADVISOR_ACCESS_STANDING` with `isAdvisorAccessStanding`, mirrored by hand as `PROBLEM_TYPE` is, and `AdvisorAccessRefused` in `PROBLEM_TYPE`. Since task 245 `monitor.ts`'s `MONITOR_REQUEST_OUTCOME`, *held*, the monitor's relationship, request, answer and officer-limit aliases, with `monitor` in `ORGANIZATION_TYPE` and the invitation's category in `notification.ts`, and since task 251 the notices' category beside it; since task 246 the client's half — `MonitoringAccessEntry`, `MonitoringAccess`, `MonitorPerson`, the grant's and the decline's requests and `ReportOpening`; since task 247 the report request's — `ReportRequest`, `AskForReportRequest`, `ReportTermsRequest`, the client's `ClientReportRequest` with `ClientReport` and `ReportRequestNaming`, `NameReportRequest` and `ReportWatcher`; since task 248 `ACTING_ROLE` in `membership.ts` — the three stored roles and `monitor`, never stored, *held* — with `isMembershipRole`, and `MONITOR_ACCESS_STANDING` with `isMonitorAccessStanding`, mirrored by hand as `ADVISOR_ACCESS_STANDING` is, with `MonitoringAccessRefused` in `PROBLEM_TYPE`; since task 250 `PROGRESS_STATE` and `SHARED_REPORT_STATE` with `isSharedReportState`, each *held*, and S-47's and S-48's aliases. Since task 196 `data-subject-request.ts`: `DATA_SUBJECT_REQUEST_KIND` with `isDataSubjectRequestKind` and `PERSONAL_DATA_CATEGORY`, each *held*, the record's and the write's aliases, with the permission and the log's action in `admin.ts`; since task 197 the erasure's two aliases, its categories held to the same set, and the log's action; since task 198 the member's export's two aliases and the log's action. Since task 275 `ListedReport` and `ListedReportingPeriod`, a row of the two lists that link to reports, with the module the report opens at. Since task 281 `session-renewal.ts`: `REFRESH_ANSWER`, *held*, what a refresh answers — the rotated session, or an access token alone for a request that crossed another's renewal — with `RenewedElsewhereResponse` and `RefreshSessionResponse`. Since task 288 `appearance.ts`: `APPEARANCE` with `isAppearance`, *held*, how the signed-in screens are drawn for an account. Since task 292 the address search's aliases and the map's — what is asked, a match with its parts apart, a point, and what the map covers — with `AddressSearchUnavailable` and `MapUnavailable` among the api's problem types. Since task 308 the registration's answer with its grant and the request that spends it, with `RegistrationGrantStale` in `PROBLEM_TYPE`. Since task 312 the versions a period starting on a day would pin (`PeriodVersions`), a report's creation naming a period or a year to open. |
| `packages/i18n` | Locale registry, message-loader port, fallback reporter, expansion harness (now wired); and the committed catalogues the api resolves, three namespaces of which the browser reads beside its own — `validation` since task 42, since task 84 `vocabulary`, the words of the closed vocabularies a record stores, which S-12's history words on the api, and since task 80.1 the derivation inputs' names (`core.export.document.inputs`), which S-07 labels its inputs with and the PDF prints beneath their figure. Since task 195 the legal set and each document's standing (`legal-standing.ts`, moved from `apps/web`): the versions in force, which S-01 and S-43 send and the api records an account's acceptance of, or refuses as replaced. Since task 77 the privacy notice's version 1.1, provisional, which covers support requests, and since task 246 its version 1.2, provisional, which covers monitoring access. Since task 223 the cookie banner's terms (`cookie-choice.ts`): the cookie policy version an answer is to, and the twelve months it is kept, which the cookie's expiry and the server's purge both read. Since task 67.16 which locales are offered (`locale-offer.ts`): a locale built and registered in the store, Romanian always. Since task 232 what one help-centre search is as words (`search-folding.ts`): marks stripped, cased in the language, space made one — S-32's matching and the api's record of a search read it alike. Since task 233 a wall-clock time in a zone as an instant and back (`wall-clock.ts`), arithmetic rather than a format: the api's expected reply and A-24's maintenance window count by the one copy. Since task 287 an organization's initials (`organization-monogram.ts`), which the api's emails and S-37 draw alike, and UX-143's check that English says *organisation* (`english-spelling.ts`), which the api's catalogue and the web's are each held to. Since task 295 the reading of a typed number in the reader's language (`decimal-input.ts`, moved from `apps/web`), which S-07, S-09 and A-05 all ask, so a text that reads two ways is asked about in both applications |
| `packages/validation` | The password policy (OQ-51), the entity-identifier rules and, since task 185, FR-9's name-part rule, shared by `api` and `web` — architecture.md §9.8 records the placement. And since task 40 the rule interpreter: the rule definition — a closed vocabulary of kinds, each rule naming its verdict and message key (§12.5.6's task-40 row) — the reader that admits a rule set, and `evaluateRules`, with one corpus (`corpus/`) that `apps/api` runs against the package's CommonJS build and `apps/web` against its source. Rule sets from the store are task 41.1's. Since task 42 a finding's message is three parts by construction (`finding-message.ts`): what happened, so what, what now, each a leaf beneath the key a rule names, which the api's publication and the browser's wording both read. Since task 210 the fields a reporting entity's record answers (`entity-field.ts`, the IDNO first), which a run reads beside the report's answers, so a rule requires the entity's IDNO as it requires an answer and a finding on it leads to the entity's record. Since task 212 its decimals, its findings' independence from the answers' order and both identifiers' check digits are `fast-check` properties beside the examples, a fresh seed each run — the LEI's proven to miss a digit typed for a letter, which ISO 7064 cannot see (§12.5.6's task-212 row). Since task 237 what a member may attach to a request to support (`support-attachment.ts`): five files, 20 MB together, of eight kinds read from their bytes, and a file's size as a person reads it — the api refuses past them and S-34 says so at the control. Since task 259 how long a text answer or a not-available reason may be (`answer-length.ts`): the 32,767 characters one cell of the EFRAG Digital Template holds, counted as the workbook counts, which the api refuses per value past and S-07 says at the field (§12.5.6's task-259 row). Since task 295 what a kind of check takes — a condition, members, a number — asked of the vocabulary rather than at each caller. Since task 316 the countries a site may be in (`site-country.ts`), Moldova and Romania, which B1's step serves and S-13 draws |
| `packages/vsme` | The taxonomy model and the generated typed facade (AD-3, task 34.2): the typing the element-keyed disclosure store gave up, generated per registered taxonomy version from `config/seed`'s artefact and kept in step by `pnpm facade:check` — the taxonomy itself stays configuration (AD-4) and its wording stays committed catalogues (OQ-43) |
| `packages/xlsx-patch` | The official EFRAG Digital Template patched rather than regenerated (AD-10, FR-50, task 45): values written into the template's own cells, every part a patch does not change leaving byte for byte as it arrived — a patch with no writes is the template itself, proven on every binary `config/efrag/` holds — and a closed set of refusals where Excel would alter a value or the template computes the cell. Server-side, no dependency but `node:zlib`. Since task 46 a runtime dependency of `apps/api`, the Excel export's writer, and able to set a file's document properties and add cell notes — a patch given nothing still the template byte for byte. Since task 118 a one-sheet writer beside the patcher over the same zip codec — text and number cells under a header row, no styles — which writes S-42's board workbook. Since task 266 a formatted writer from nothing, `writeFormattedWorkbook` — several sheets, widths, heights, merges, a frozen pane, a closed set of styles and formulas the caller composes — which writes S-32's energy worksheet; the patcher still writes no formula |

`infra/{compose,postgres}` holds the dev stack — Postgres and Redis, and since task 44 the renderer and an S3-compatible
store, started with `pnpm dev:up`, and since task 202 Prometheus and Grafana behind the `observability` profile, which
`pnpm dev:observe` adds — and, since task 174, the **test stack** beside it (`docker-compose.test.yml`, ports
5433 and 6380), which the suites run against and prepare themselves — with, since task 46, LibreOffice Calc (`infra/compose/calc`)
under the validator profile beside veraPDF, which the Excel suites open every export in — and, since task 292, the address
search (`infra/compose/geo`) in both stacks, over a small cut of its data and of the map that git holds; the full ones are
placed by `docs/runbooks/address-search-and-map.md`.
`config/seed/` holds the configuration store's starting state, applied idempotently by
`pnpm --filter @easyesg/api config:seed` — 66 artefacts since task 297, four of them Moldova's activity classifier in its two revisions, which is in force by date and what each old code became, two of them the advisor request throttle and the access code's lifetime, one the advisor relationship notices' category, one the monitoring notices', three the monitor's request throttle, its daily invitation cap and the invitation's category, twelve of them the starter help library's six topics and six articles, two the help centre's committed downloads, whose six files `config/downloads/` holds and the seed stores in object storage first — the third, the energy worksheet, written by the seed from the factor set after it publishes (task 266) — three the support channel and its two mails' categories, one the platform's status, six of them the
taxonomy registry's (three per registered version — the taxonomy and its two classifications) and
regenerated by `tools/extract-vsme-taxonomy.mjs` rather than hand-edited, two the EFRAG templates' registrations,
one per binary `config/efrag/<version>/` holds, and two their maps, generated by `tools/extract-vsme-template-map.mjs`.
`config/version-pinned/` keeps, since task 201, every factor set and rule set the seed has shipped, beside the runs and
reports pinned to each and what they came to — NFR-87's suite, which `pnpm test` re-evaluates and which refuses a seed
whose factor set or rule set is not kept there.
`config/golden-reports/` holds, since task 46, reports written through the api with what each export must say about
them — the PDF's words and the Excel's cells as Calc shows them — which `pnpm e2e` exports and diffs (NFR-18, NFR-19).
`.github/workflows/gates.yml` runs on every
push to `dev`/`main` (docs-only pushes skipped) and every PR — a `scope` job, then three gate jobs in parallel
(`hermetic`, `database`, `BILLING_ENABLED=false`), then images behind all three, buildx-cached so
only the image whose inputs changed pays a real build — and since task 72.3, on a push to `dev` or `main`, pushes the
images it started and exercised — the four applications' and, since task 292, the address search's — to GHCR by commit sha. `.github/workflows/deploy-staging.yml` puts one on staging
when a person runs it, through a key the host pins to `infra/staging/deploy.sh`, beside the stack's own file
`infra/compose/docker-compose.staging.yml` (architecture.md §10.5). `apps/{api,web,admin,renderer}`
each carry a Dockerfile, built with the repository root as context. Not started: `infra/{caddy,ansible,tofu}`. `docs/runbooks/` holds task 46's release checklist, the items no gate can run, and since task 292 how the address index and the map are built and placed.

Working commands: `pnpm gates:scoped` (the dependency-graph run — see "Closing a task"
for which run applies when),
`pnpm lint`, `pnpm eslint:prove` (16 `no-restricted-syntax` selectors, each with a fixture
proving it rejects a real violation, plus the seven config blocks' spread matrix),
`pnpm typecheck`, `pnpm image:check`, `pnpm docs:check` (48 countable claims these
files make, each checked against the repository and each proven to notice a changed number),
`pnpm test:coverage` (task 205: every unit suite with coverage on — `pnpm test` with the measurement — then
NFR-88's per-component floors, read from `architecture.md` §12.5.6's table and each proven to refuse a summary
doctored to break it), `pnpm boundaries`,
`pnpm boundaries:prove` (24 rules, each with a fixture proving it rejects a real violation),
`pnpm build`, `pnpm openapi:check`, `pnpm events:check` (task 146: AD-15's event catalogue, emitted and
diffed like the contract, each event's authority a readable path in it, and since task 148 the api's own copy of it held equal, and since task 149 the socket's address and close codes), `pnpm facade:check`, `pnpm routes:check`,
`pnpm migrations:check`, `pnpm e2e`, `pnpm e2e:worker`, `pnpm e2e:web`. **CI runs exactly these**
(`.github/workflows/gates.yml`, three gate jobs in parallel then `images`) — adding a gate
means adding a root script and one line, never workflow-only logic.

**The list above is in the chain's own order, and the `hermetic` and `database` jobs concatenate to exactly it**, so the claim that CI runs exactly these is checkable by reading rather than trusted — task 90 found `facade:check` in the chain with no line in the workflow.

**Every line runs on every push but one kind** (project owner, 24 Oct 2026, task 224): a push whose every change since
the branch's last green run sits in `apps/web`, `apps/admin`, their `e2e/` folders or the docs skips the api's stack
suites — `migrations:check`, `pnpm e2e` and `pnpm e2e:worker` — because nothing depends on those two apps. Which push
that is, is `tools/ci-scope.sh`'s to say, never the workflow's; `architecture.md` §12.5.4 carries the rule and what
would make it wrong.

**And no line runs on a release's second and third run** (project owner, 20 Nov 2026, task 253): a run — a push or a
PR — whose tree is byte for byte that of a head it merges in, green on a push run, skips every gate job, and a push copies
that head's published images to its own sha instead of rebuilding them. So a release of `dev` into `main` is proven
once, by `dev`'s push; a re-run or a manual run still runs everything. Same script, same section.

`pnpm gates` runs all seventeen — fourteen root scripts, then the three e2e suites (`pnpm e2e`,
`pnpm e2e:worker`, then `pnpm e2e:web` — the
Playwright browser run, three projects since task 23: the tenant journeys with their axe scan,
the +40% expansion check, and the admin console driven cross-origin against its built bundle;
it needs Docker plus `pnpm exec playwright install chromium` once per
machine), in CI's order — a local runner that omitted either suite would not be the same check. `pnpm gates:clean` runs the same set over a cleaned
tree, and when that is the run to reach for is the subject of the next section. **`migrations:check` is the one that needs Docker** — both stacks: it
applies, reverts, re-applies and then asserts §7's schema invariants against the test stack, then applies what is
pending and asserts the invariants against the dev stack, never reverting there (task 174),
because neither "the baseline applies from an empty database" nor "no foreign key crosses the
core/billing boundary" is a property any hermetic test can assert. **Four need the stack** —
`migrations:check` and the three e2e suites — and **the other thirteen run anywhere** — the workflow's `hermetic` job, line for line.

## Closing a task

A task is not finished when its code works. It is finished when the gate set passes **and** the
build-log entry is written — the two are the same obligation, since a decision recorded only in a
chat transcript has not been made.

**And a finished task is committed, without asking** (project owner, 7 Oct 2026): one commit on the
current branch once the row has moved, a sub-step's close landing in its task's commit, and a push
still waiting to be asked. The `closing-a-task` skill says what the commit holds.

**Every task and every sub-step closes on the gates its own change reaches; the full set runs cold, with the three review
agents, once per Stage — when the Stage ends.** Standing decision by the owner, **6 Oct 2026**. The reason is machine time on this host: a close need not pay for what CI runs on every push to `dev` anyway (all of it, except the api's stack suites on a push confined to `apps/web` and `apps/admin` since task 224, §12.5.4). So what runs is keyed to **what is closing**:

| Closing | Run |
| --- | --- |
| A sub-step, or a task — 36.4, or 36 when its last sub-step goes `DONE`, or a task with no sub-steps | Only what the change reaches, per the table below. **No parent run**: a task closes the way its sub-steps do |
| **A Stage** — when its last row leaves `docs/task.md` | **`pnpm gates:clean`** — the whole gate set over a cleaned tree, which includes the three e2e suites and so the boot proof of every entrypoint — then **the three review agents over the whole Stage diff**, then a build-log entry for the Stage |
| Whenever asked | Either, on request |

**A Stage ends when its last row leaves `task.md`** — the close that moves it is the Stage's close too, and runs both.
**The Stage diff** runs from the commit that ended the previous Stage to the one that ends this, and the Stage's
build-log entry (`## Stage N closes · <date>`) names both commits, so the next Stage's diff starts where it says.
A row appended to a Stage
already closed reopens it, and the Stage ends again when that row closes.

**What a close runs**, as a lookup rather than a judgement each time:

| The change reaches | Run |
| --- | --- |
| `apps/web` | `pnpm --filter @easyesg/web test`, then `pnpm e2e:web --project identity --project expansion` |
| `apps/admin` | `pnpm --filter @easyesg/admin test`, then `pnpm routes:check` and `pnpm e2e:web --project admin` |
| `apps/api` | `pnpm --filter @easyesg/api test` and `pnpm e2e` — plus `pnpm e2e:worker` for a consumer, `pnpm openapi:check` for a controller or DTO, `pnpm migrations:check` for a migration |
| `packages/*` | `pnpm --filter <pkg> test`, **and then every dependent's row above** — a shared package has no narrow run, which is task 31.3's lesson and does not stop applying because the run got cheaper |
| Anything | `pnpm lint` and `pnpm --filter <ws> typecheck` |

**The rest of the close procedure is the `closing-a-task` skill — load it before closing any row of
`docs/task.md`.** It carries why there is no separate build line, what running less per close gives
up, `pnpm gates:scoped` as the middle setting, and the three review agents at a Stage's end with their `opus` pin and
routing table. (moved there 1 Oct 2026; what binds outside a close — the boot proof, a gate's independence from prior state, the index check, a red pipeline — stays here).

**`pnpm gates` is what CI runs, in CI's order, and `pnpm gates:clean` is the same set over a cleaned tree.** The gate
set is fourteen root scripts plus three e2e suites. **The Stage's end runs the cold one, always** —
no judgement is left to make there. These cases are why: a warm run cannot see a *previously built*
artefact made wrong or absent, which is what these do —

- a file **moved, renamed or deleted** — the stale copy in `dist/` still satisfies an import that no longer has a
  source, which a fresh clone will not;
- a **type** changed rather than a file — `pnpm lint` runs `--cache --cache-strategy content`, so a file whose own
  bytes are unchanged is skipped while `@typescript-eslint`'s type-aware rules read the whole program (the task 33.2
  case below);
- a **generated artefact** or its generator — the contract, the facade, the event catalogue, a seed;
- a **`prex` hook, script or build input** — the thing that decides what a later command finds;
- **anything in `packages/*`**, whose `dist/` every app resolves against.

**Within a Stage, CI is what sees them**, a push later. **Say in the response what a close ran and what it skipped**,
and record in `build-log.md` any break that survived from a close to the Stage's end and cost more to unpick there
than the skipped run would have — that is what would falsify this rule.

**At every close, and not negotiable: the tests run, and the application is proven to boot and to serve without
runtime errors** — at a task's or a sub-step's close, every entrypoint its change reaches, by that row of the table above;
at a Stage's end, all of them, which `gates:clean`'s three e2e suites do. A gate that compiles, lints and type-checks says nothing about whether the thing starts: `MODE=worker` did not start from task 28.1 until CI caught it, because `openapi:check` boots the graph in preview and instantiates no provider while every other suite booted HTTP (`docs/build-log.md`, *"The worker had not booted since task 28.1, and only CI could say so"*). What proves it now:

| Entrypoint | What boots it |
| --- | --- |
| `api` (HTTP) | `pnpm e2e` — `test/entrypoint-boot.e2e-spec.ts` in HTTP mode, plus every other suite |
| `api` (`MODE=worker`) | `pnpm e2e:worker` — the same spec, launched in worker mode |
| `web`, `admin` | `pnpm e2e:web` — builds the standalone bundle and drives it in a real browser |
| `renderer` | Its image's last build step (`assert-chromium.js`: Chromium launches, as the image's user, at the pinned build); `pnpm e2e`'s export suite, which renders through the test stack's container; and CI's images job, which starts the image and has it print a document |

**The mode is read at module-definition time, so one process cannot exercise two branches** — which is why the pair
of runs is the proof and neither alone is. **A new entrypoint owes this spec a case**, and its own run, or it ships with
exactly the hole the worker shipped with. Since **23 Sep 2026** (project owner, task 147, amending AD-15) the socket is served by the api process itself, so AD-1 stays two roles and the HTTP boot proves the socket's wiring.

**And a boot that logs is not a boot that works.** Read what the run actually printed — an unhandled rejection, a
Nest dependency warning, a browser console error — rather than only whether the assertions passed. The `Slot` defect (below) is the example: a 500 on the live arm and a clean 200 on the failed-read arm, with no assertion red.

**What `gates:clean` is still the only thing that can see**, and the reason the cases above are drawn where they
are. It removes every build output first, which is not belt-and-braces — it is the one local run that catches a
whole class of defect:

> **A gate must not depend on state a previous command left behind.**

Why (20 Aug 2026): `pnpm test:e2e` needed `packages/i18n/dist`, which only `pnpm test` built — always present on a developer's machine, absent in CI's isolated database job, so the pipeline went red on a gate green locally all week.

Two things follow, and both are cheap:

- **A script must be runnable on its own.** If `pnpm x` needs something `pnpm y` produces, that
  belongs in a `prex` hook, not in the order someone happens to run them or in a CI step. The fix
  for the case above was `pretest:e2e`, not a build step in the workflow.
- **"A previous command" includes a previous *test suite* inside the same command** (30 Aug 2026,
  tasks 31.1/31.2). Two e2e suites needed the configuration store seeded and relied on a third suite that seeds it; **jest's default sequencer orders by file size, not alphabetically**, so the order was never a rule; the job that migrates without seeding drew the other order. Ask of a suite: *what does this need that it does not create?*
- **Reproduce a CI failure locally before fixing it.** Deleting `packages/i18n/dist` reproduced the case above in seconds and proved the fix.
- **A cache is state a previous command left behind, and eslint's key does not cover a type-aware
  rule's inputs** (1 Sep 2026, found by `gates:clean` on task 33.2). `pnpm lint` runs with `--cache --cache-strategy content`, so a file whose *own bytes* are unchanged is skipped, but `@typescript-eslint`'s type-aware rules read the whole program. Task 32.2.1 made `ReportingPeriod` members precise in the generated contract, turning an `as ReportingPeriod` in an unchanged spec into a no-op that `no-unnecessary-type-assertion` never re-read, and the commit shipped red. `gates:clean` deletes the cache: a warm `pnpm lint` after changing a **type** proves less than it appears to, while after changing a **file** it proves what it looks like it proves, so the Stage's end, cold, is where the distinction is made.

**`gates:clean` removes build outputs. It cannot see the index — check that separately.**
Added 27 Aug 2026: a bare `credentials/` in `.gitignore` silently excluded `apps/web/src/features/credentials/`, so the S-28 commit shipped **no S-28** while every gate, `pnpm gates:clean` included, passed on the files on disk.

The trap is that an **ignored** file is not an **untracked** file. `git status` says nothing about
it, and `git add <dir>` on an ignored path adds nothing and exits 0 — so both of the habits that
would normally catch a missing file report success. Two cheap checks, and the first is the one to
build the habit around:

- **Read `git status` against what you just built.** A task that added a screen and shows no new
  files under it did not add the screen. `git status --porcelain --untracked-files=all` and
  `git check-ignore -v <path>` name the offending rule in one line.
- **A `.gitignore` directory pattern needs a leading slash unless it is genuinely global.**
  `/credentials/` matches the repo root; `credentials/` matches `src/features/credentials/` too.
  Ask of any new directory rule: *could this name mean something in `src/`?* Extension rules
  (`*.pem`, `*.key`) are the ones that carry the real protection and are correctly global.

**A red pipeline is a finding, not an interruption.** It caught something no local run could,
because job isolation is a property a single working directory cannot model. Read the failure before
changing anything — `gh run view <id> --log-failed` — and fix the cause rather than the symptom.

**A pull request merges on its own green run, never on an earlier one** (project owner, 20 Nov 2026). Open it, watch
the Gates run the PR itself triggers — `gh pr checks <n> --watch`, in the background, since a full run is long — and merge only when that run is green; if it goes red, report the failure and stop. A
request that also says *deploy* deploys after the merge, never beside it. Why: dev → main once merged straight after
opening because the last push run on dev's head was green, and the owner corrected the order.

## The document set (read before deciding anything)

| Doc | Owns | IDs |
| --- | --- | --- |
| [problem_overview.md](docs/problem_overview.md) | Problem framing, scope boundary, closed decisions | — |
| [actors.md](docs/actors.md) | Actors and permissions | CA, RC, OA, PA, BO, SYS, VI, AD, MO |
| [use_cases.md](docs/use_cases.md) | Behaviour, design constraints | UC-01…237, D-1…18 |
| [functional_requirements.md](docs/functional_requirements.md) and its twelve parts in [functional_requirements/](docs/functional_requirements/) | What it does — an index row per requirement, and a block per requirement in its part: status, actors, refusals, effects, sourced acceptance criteria (task 182) | FR-1…229 |
| [non_functional_requirements.md](docs/non_functional_requirements.md) | How well | NFR-1…93, 106…110 (+94…105 deferred) |
| [architecture.md](docs/architecture.md) | How it's built | AD-1…15, DR-1…11 |
| [design_spec.md](docs/design_spec.md) | UX and screens | UX-1…143, S-01…49, A-01…21 |

**Precedence:** `problem_overview.md` governs scope. Each other doc is authoritative in its own
column. Cite identifiers (`FR-123`, `AD-7`) rather than re-deriving decisions — they are closed.

**Three tracking files sit beside them and are not part of the set.** They own no decisions and no
identifiers; where any of them disagrees with a document, the document wins and the tracking file is
what is wrong.

| File | Owns | Use it |
| --- | --- | --- |
| [task.md](docs/task.md) | **What is left**, in the Stage order authored 12 Sep 2026 and re-cut on 17 Nov 2026 so that everything needing no order, payment or subscription comes first: ten Stages, the free-tier pilot milestone (Stage 8) before billing (Stage 9), independent of the task numbers and of §15.4, which is unamended. Stage 1, Identity, **closed on 6 Oct 2026**; Stage 2, Calculator and validation, **closed on 9 Oct 2026** with task 189; Stage 3, Operations and the console without billing, **closed on 30 Nov 2026** with task 252; Stage 4, Help centre and public tier, **closed on 3 Dec 2026** with task 263; Stage 5, Advisor domain, **closed on 4 Dec 2026** with task 267; Stage 6, Monitoring domain, **closed on 8 Dec 2026** with task 251; Stage 7, The design review's screens, **closed on 23 Dec 2026** with task 295. A group sits in the Stage of its earliest **open** sub-step (amended 1 Oct 2026); **316 tasks across the two plan files**, of which 29 tasks are here and 287 have closed | Read before starting work to find the next task. **Numbers are appended, never inserted** — they are cited in `architecture.md`, migrations and source comments. **A Stage is an ordering, never an identifier**: cite a task number, never a Stage |
| [archived_tasks.md](docs/archived_tasks.md) | **What has closed** — 287 numbers, 400 rows, filed under the §15.4 phase headings they were sliced under (the historical build order). Tasks 74–77 are §15.4 #9, the public tier (appended 24 Aug 2026); 78–84 are Phase 10, the Comprehensive Module; **116–121 are Phase 11**, the Advisor domain (appended 11 Sep 2026 when UC-196 … UC-211 were promoted out of `use_cases.md` §7.1). **85 onward sit under *Appended — work found outside the plan***, because filing unplanned work under the last phase misstated that phase's progress | **Move a row here when it goes `DONE`**, with its group. This is what a task number cited in a commit, a migration docblock or §12.5.6 resolves against |
| [build-log.md](docs/build-log.md) | What a finished task actually cost: decisions taken, deviations, how it was verified | **Write an entry when a task closes**, while the reasons are still in hand. Not a changelog — `git log` already exists; record only what a diff cannot show |

**Closing a task is a three-part edit: set the Status, move the row into `archived_tasks.md`, write the
build-log entry.** Since 6 Oct 2026 (task 184) a task is **one row** in `task.md`, its sub-steps listed
inside its Description by their own numbers and closed by marking them ✓; the row moves whole, under the phase heading it was
sliced under, and `docs:check` fails on a `DONE` row left in `task.md`, because the split's whole
value is that the active file is only remaining work.

**`task.md`'s Status column holds exactly one of four words: `DONE`, `TODO`, `IN PROGRESS`,
`BLOCKED`.** Nothing else — no reasoning, no deviation, no decision, and **no date**. Why a task
ended up shaped the way it did is **`build-log.md`**'s, *when* it closed is the date on its
`build-log.md` entry, and the decisions themselves belong to the document that owns them, which for
a task is almost always `architecture.md` §12.5.6. A sentence explaining a status is a build-log
entry in the wrong file, and it is a *duplicate* of one that already exists — which is not extra
safety but a second copy free to drift.

Written here because it decayed three times in one day (31 Aug 2026): a sweep found eighteen cells holding narrative, each duplicating a `build-log.md` entry; a trim to *"the state, its date, and at most a short clause"* drifted again the same day, because **a permitted clause is an invitation**; and the dates went too, being a second copy of every `build-log.md` heading.

**A parent row's status is the roll-up of its sub-steps, and closing the last child closes the
parent.** (task 31 once sat at `TODO` with 31.1 … 31.4 all `DONE`). Checking it is one pass over the table, and worth making whenever a sub-step closes. Checking it is one pass over the table, and worth making
whenever a sub-step closes.

## Open questions are not debt

An **open question** is anything the work needs an answer to and does not have: a genuine
ambiguity in a spec, two documents that disagree, a value the sources never state, a threshold a
requirement is unverifiable without, an external fact nobody has checked, a choice between
options where the sources are silent. The seven documents carry ~91 of these explicitly, in
their own registers — `problem_overview.md` §13, `actors.md` §10, `use_cases.md` §9,
`functional_requirements.md` §10, `non_functional_requirements.md` §10, `architecture.md` §18,
`design_spec.md` §14 — but those registers are one instance of the rule, not its scope. The rule
is about any unknown, wherever it surfaces, including ones nobody has written down yet.

When work meets an open question, stop and ask. Do not invent an answer, do not pick a
sensible default, and do not leave a TODO. An unknown closed in passing by whoever happened to
write the code is an undocumented decision: invisible as a decision, therefore never reviewed,
and load-bearing by the time it surfaces — as a defect, in a document that still says the
question is open.

This is not a licence to ask about everything. Routine judgement calls — a name, a file's
location, which of two equivalent idioms — are yours to make; asking about them is its own kind
of failure. Ask when different answers produce materially different work, when the answer is
expensive to reverse, or when a person knows something you would otherwise be guessing at.

How to do it:

- **Raise a unit of work's unknowns in one batch before starting it**, not one at a time as each
  blocks you mid-implementation. Blocking late is how an assumption gets made instead of a
  decision.
- **Ask a decision question, not an open one.** Name the thing, say what it blocks, list the
  options the sources already contain, and recommend one. `AskUserQuestion` is the right tool.
  *"What identifier scheme?"* returns nothing; *"OQ-18 blocks B1 modelling; research says LEI
  primary, `billing` says IDNO — I recommend IDNO as the tenant key with LEI optional"* returns
  a decision today.
- **An answer is not real until it is written into the artefact that owns it.** A register row
  becomes *Closed — < decision >*, with the authority and the date; the normative text it changes
  is amended in the same edit; every place it is cross-logged is updated. A decision with no
  obvious owner goes in the closest section of `architecture.md` — not a new file and not a new
  folder; the specification set is seven documents and stays seven — `functional_requirements.md` is one
  document in twelve files, an index and its twelve parts (task 182, 5 Oct 2026) — and the three tracking files beside
  it hold no decisions. Only then is the code written — a decision that exists only in a chat
  transcript has not been made.
- **A deferral is recorded too**, with what was assumed meanwhile and what has to change if the
  assumption is wrong. A recorded assumption is fine; a silent one is not.
- **Never widen a question by coding around it.** Modelling both LEI *and* IDNO "to be safe"
  ships an abstraction nobody asked for and makes the decision more expensive to take, not less.
  The same goes for a config flag that defers a choice and an interface with one implementation.
- **State assumptions in the response**, not only in a comment, whenever you proceed under one
  because the work would be useless without it.

Resolving a question by citing this file is not resolving it. Where `CLAUDE.md` and a document
disagree, the document wins and this file is what is wrong.

## A rule is applied where it holds, not where it was found

Added 29 Aug 2026, from a sweep after one screen's refactor: six of its seven findings were conventions this file had already closed and applied incompletely, each stopping at the boundary of whatever file, feature or app the original review was reading (the `action={null}` rule missing the console, UX-135's formal register missing `chrome` and `apps/admin`, an outcome-to-notice copy hidden in a bespoke union).

So when you fix an instance of a rule, **search for its shape before you close it**, and say in the
build-log entry what you searched. *"Is this one right?"* and *"are there others?"* are different
questions; answering the first correctly six times never once implied the second.

Three habits make that search cheap, and each caught something the sweep would otherwise have missed:

- **A test that works around an ambiguity is that ambiguity's only record.** `.first()`, `.last()`
  and `getAllBy(…).length > 0` are findings, not locator style. Each was written by someone who met
  a duplicate, resolved it locally and moved on — and between them they made the defect permanently
  invisible, because the suite could no longer fail on it. When you
  fix the cause, tighten the locator to an exact count; when you *write* one, ask what it is
  disambiguating and whether that thing should exist.
- **Before merging N copies of a string, count the distinct values, not the occurrences.** Eight
  namespaces declared `summaryTitle`; there were two values. The odd one is singular because its
  form has one field, and folding it would have regressed that screen's copy with nothing failing.
- **After a codemod, read the diff for comment lines** — `git diff -U0 | grep -E '^\+\s*(\*|//)'`.
  A regex cannot tell a code-shaped example inside a docblock from an instance: a sweep over
  `intent="…"` rewrote the sentence in `callout.tsx` that explains the literal still compiles,
  destroying the point it was making.

**Fix the sites first, then turn the gate on.** Every rule this repository enforces mechanically was
added that way — the boundary rules, the two vocabulary selectors, and the third — so the gate
starts green and every later finding is new code rather than a backlog nobody can distinguish from
a regression.

## Where effort goes

Two standing preferences of the project owner, moved here from a single machine's agent memory on 30 Nov 2026 so
that every machine the project is worked on reads them.

**Product behaviour before test machinery** (23 Sep 2026, closing task 51.3: *"keep it, commit, but focus on the main
logic, don't waste time"*). Task 51.3 spent a whole task on the +40% expansion harness and found no product defect;
a ninety-second measurement afterwards showed its premise inverted for this product, real RU/EN wording running
*shorter* than the Romanian source. So:

- When a task turns out to be about tooling rather than behaviour, do the smallest honest version and say so,
  rather than building it out because the row is open.
- Before building a harness or a synthetic check, ask whether what it simulates is real *for this product* — and
  measure, when the data is already in the repository.
- A peripheral finding is recorded — a build-log entry, a task row — not fixed in passing.
- None of this weakens "Closing a task": the gates a change reaches still run. It is about where new effort goes.

**Test the build that ships, and offer the plain remedy first** (task 102, 16 Sep 2026). What a test runs is the
build that ships, differing only in environment — never an environment-specific build made so a test works. Task 102
moved the browser suite to ports of its own, which needed a second console bundle because Vite inlines the api
address; the owner rejected it on the build-once principle, declined the principled fix (a serve-time setting for
the console, `architecture.md` §18's deferred question) as more than needed, and chose *"stop the dev servers before
the suite starts"* — *"let's not complicate things"*. So before proposing anything that builds an app twice or per
environment, say so, and name the simpler operational option beside it. The console's one build per environment is
§18's recorded assumption, a known deferred exception, not a precedent.

## Architectural invariants (violating these is expensive to undo)

- **Billing and compliance core are separate bounded contexts** — separate PG schemas, no cross-schema
  FKs, no shared transaction. With `BILLING_ENABLED=false`, UC-17…48 must still pass. (DR-1, AD-1)
- **Tenancy is enforced by PostgreSQL RLS**, not by filters at call sites. (DR-5, AD-2)
- **The standard is data, not code** — taxonomy, thresholds, factor sets, validation rule
  definitions, effective dates and notification behaviour are versioned config changed
  without redeploy. (DR-3, AD-4) **Plans left this list on 5 Oct 2026** (project owner, task 182,
  `architecture.md` §12.5.6's billing-catalogue row, 182/59): plan versions, entitlements, prices and
  discounts are tables in the `billing` schema, published and retired there, not store artefacts. **Narrowed 19 Aug 2026 (architecture.md OQ-43):** this covers
  behaviour, not wording. The *text* of labels, help, validation messages and notification
  templates ships in the release as committed message catalogues; only help-centre articles and
  plan presentation copy — the text edited by people who cannot deploy — stay in the store.
- **Version is a data dimension** — reports/calcs/exports pin their template + taxonomy version. (DR-4)
- **Audit, ledger and metering are append-only**, enforced by DB privileges. (DR-6)
- **Fiscal documents are immutable and gaplessly numbered** per series per year. (DR-8, AD-7)
- **Nothing long-running in the request tier** — queue into a separate worker. (DR-10, AD-10)
- **One public API, no privileged back door** — both front ends are ordinary clients. (DR-11, AD-9)

## Planned stack and layout (architecture.md §10.7, §12)

pnpm monorepo · NestJS (api + worker) · Next.js (tenant web) · React+Vite (admin) · PostgreSQL 18
with RLS · Redis + BullMQ · TypeORM 1.1 (`synchronize` off, SQL migrations) · Docker Compose on
EU/EEA VMs · Caddy edge · Playwright/Chromium for PDF.

```bash
apps/{api,web,admin,renderer}   packages/{contracts,vsme,validation,ui,xlsx-patch,i18n}
config/{seed,efrag,version-pinned,golden-reports}    design/{IMPLEMENTATION_PLAN.md,HANDOFF.md,screens}
infra/{compose,caddy,postgres,ci,ansible}    docs/runbooks
```

The token cascade is **not** in `design/` — it moved to `packages/ui/src/styles/tokens.css` in
Phase 0 (§15.4), moved rather than copied so no later phase can invent a second one.
`design/IMPLEMENTATION_PLAN.md` sequences the UI half against this same build order.

Build order (architecture.md §15.4): foundation → identity → reporting core → calculator/validation →
export *(free-tier pilot milestone)* → notifications → billing (e-Factura in the first billing
sprint) → operations → public tier. The ninth step was added 24 Aug 2026; its legal slice binds at
the pilot, not at step 9, and §15.4's third scheduling fact says why.

## Package versions — use current stable

**Default to the newest stable release.** When introducing a dependency, look up what is
current (Context7 — see "Looking things up") and pin that. Never scaffold from memory:
training data lags, so a remembered version is routinely a major behind, and the resulting
code is written against an API that has since changed.

**Stable means stable** — no alpha, beta, RC or canary, and no Node Current channel.
**NestJS is pinned at 11 and 12 is stable — the reason is ESM, not maturity** (re-verified 12 Sep 2026). NestJS 12 ships
`"type": "module"` and requires the consuming app to be ESM; `apps/api` emits CommonJS, and moving it is a module-system migration — 1,571 relative imports across 350 files — not a version bump. architecture.md §12.1 carries the measurement.

**Existing pins in architecture.md §12 govern.** That table is the build contract, verified
on a date and reviewed quarterly with the regulatory watch (NFR-12). Bumping a pinned
version is a spec change with a recorded rationale, not something done in passing while
fixing something else.

**The risk axis is supported versus unsupported, not new versus old.** New is the default and
old is the usual failure — deferred upgrades compound, and three majors behind costs far more
than three single-major hops, which is why every pin carries a verification date and rides the
quarterly review. But *newest* is not the protective property: Node 25 was the newest Node for
months and was end-of-life eight months after release. Old-and-supported beats
new-and-unsupported. None of the three exceptions below is a preference for old versions.

Three standing exceptions — deliberate, not oversights:

- **TypeScript stays on 6.x** (AD-13). TS 7 has no compiler API, which breaks `nest build`,
  ts-jest and type-aware ESLint.
- **Node tracks Active or Maintenance LTS, never Current** — per Node's own production
  guidance. **One recorded exception, time-boxed:** Node **26.7.0** is pinned from 18 Aug
  2026, ten weeks ahead of its 28 Oct 2026 LTS date, because v24 enters Maintenance on
  20 Oct and 26 is supported a year longer. The exception closes by the calendar, not by
  a migration — see architecture.md §12.6 for the four controls that hold until then.
- **Pre-1.0 packages are pinned exactly** (e.g. the OpenTelemetry SDK). Semver makes no
  promise below 1.0, so a minor bump can break. Exact pinning makes each bump deliberate —
  it does not mean staying behind.

When you do set or move a pin, record the version and the date you verified it, so the next
review knows how old the check is.

**Install with the package manager; never hand-write a version into a manifest.** `pnpm add`
resolves against the registry, writes `package.json` and `pnpm-lock.yaml` in one step, and
surfaces peer conflicts at the moment you introduce them. A typed version does none of that —
and it is, by definition, a *remembered* version, which is the failure this whole section exists
to prevent. Hand-editing `pnpm-lock.yaml` is never correct.

| Need | Command |
| --- | --- |
| Add to an app or package | `pnpm add <pkg> --filter <workspace>` |
| Dev dependency | `pnpm add -D <pkg> --filter <workspace>` |
| Root tooling | `pnpm add -Dw <pkg>` |
| A version pinned in architecture.md §12 | `pnpm add <pkg>@<pinned> --filter <workspace>` |
| Pre-1.0, pinned exactly | `pnpm add -E <pkg> --filter <workspace>` |
| Another workspace package | `pnpm add <pkg> --workspace --filter <workspace>` |
| Move a pin — a spec change, needs a rationale | `pnpm up --latest <pkg>` (`--filter <ws>` for a package-scoped dep) |

**A pin move warns as though it refused, then performs the move anyway.** `pnpm up --latest`
prints `Skip adding <pkg> to the default catalog because it already exists as <old>. Please use
pnpm update to update the catalogs` — a message from the `catalogMode: strict` *add* path, telling
you to run the command you are already running — and updates the catalog entry regardless. **Read
the diff, not the warning.** Do not reach for `pnpm-workspace.yaml`, which is never correct. *(Verified on pnpm 11.22,
19 Aug 2026: a catalog entry moved 18.1.1 → 18.2.0 with that warning printed. (pnpm/pnpm#8641, which made `pnpm update` ignore catalogs, is fixed.)*

**Read what it resolved.** The installed version is the fact; what you expected it to install is
not. If it differs from architecture.md §12, that table governs — reinstall at the pinned version
and raise the difference, rather than letting the install win silently.

**A version newer than what installed is often policy, not a stale cache.** pnpm 11 applies a
built-in release-age supply-chain policy **even with `minimumReleaseAge` unset** — the "Lockfile
passes supply-chain policies" install line is the tell — so a package published hours ago resolves
to the *previous* release while `pnpm view` still shows the new one as `latest`. Do not clear the
cache and do not bypass it: accept the held version and record what actually installed in its §12.1
row, as done for `lucide-react` 1.32.0.

**These two paragraphs are the same trap from opposite ends.** A pin move that appears to do nothing is almost
always the release-age policy correctly finding nothing installable to bump — not a broken
`pnpm up`. Confirm which you are looking at with `pnpm outdated -r` before concluding anything: if
it lists no newer version, the command had nothing to do.

**One version per dependency across the workspace, held in a catalog.** §12's pin table is the
build contract; `pnpm-workspace.yaml`'s `catalog:` is its machine-readable form:

```yaml
catalog:
  '@nestjs/common': 11.1.29
  typeorm: 1.1.0
```

Packages then declare `"@nestjs/common": "catalog:"`, and under `catalogMode: strict` a plain
`pnpm add <pkg>` routes through the catalog on its own — **`--save-catalog` is redundant here**,
and is only needed under pnpm's default `manual` mode, which this repo does not use. That is what
`catalogMode` controls: per the pnpm settings reference it decides "if and how dependencies are
added to the default catalog, when running `pnpm add`", and `strict` additionally makes a version
outside the catalog's range an error.

Without a catalog, `apps/web` and `apps/admin` drift to different React versions and
nothing fails until something does — the drift `packages/contracts` prevents for
DTOs. (There is no `apps/worker` to drift from `apps/api`: one image, two entrypoints,
`MODE=worker` — architecture.md §5.4, §10.7.) Set `saveExact: true` in `pnpm-workspace.yaml` next to `strictDepBuilds`; pnpm 11 keeps
these settings there, not in `.npmrc`.

**`catalogMode: strict`** is set because the default, `manual`, lets `pnpm add` install outside the catalog, which then decays into a partial record; `strict` makes §12 a table the installer enforces rather than one people are supposed to consult. `cleanupUnusedCatalogs: true` keeps removals from leaving orphans behind.
*(Flags and catalog syntax verified against the pnpm 11 docs, 18 Aug 2026.)*


## pnpm setup (do this at foundation stage)

pnpm is fixed by architecture.md §10.7 and §12 — changing it is an amendment to those
sections, not a preference. Its strictness matches P-7 and the `contracts/` boundary
(you may only use what you declared), but four things must be configured up front.

- **Dependency build scripts are blocked by default** (pnpm 10+). Playwright's browser
  download is a `postinstall`, so install "succeeds" and the PDF export fails later at
  runtime. In `pnpm-workspace.yaml` set `strictDepBuilds: true` plus an explicit
  `allowBuilds:` map, so a skipped build fails the install instead of passing silently.
  In pnpm 11 `allowBuilds` **replaces** the older `onlyBuiltDependencies` — older
  answers online still show the legacy key. Start the map **empty** and let pnpm fill it: on
  meeting an unreviewed build it writes `'<pkg>': set this to true or false` into
  `pnpm-workspace.yaml` and fails the install. Each entry is then a decision someone took with
  the package in front of them, rather than a guess made in advance — and the guess is the
  failure mode, because the reflex is to allow whatever unblocks the install. At foundation
  stage this surfaced three: `msgpackr-extract` and `unrs-resolver` are real native builds and
  were allowed; `@scarf/scarf` is TypeORM's install-time analytics beacon and was denied.
  Record the reason next to each, in the file.
- **Install Chromium explicitly**, in the Dockerfile and in CI:
  `pnpm exec playwright install --with-deps chromium`. Do not rely on `postinstall`.
- **Docker: never `COPY` a pnpm `node_modules` in isolation** — it is symlinks into a content
  store, and copied alone they dangle. **`pnpm deploy` is not usable here (amended 20 Aug 2026, task 18):** on pnpm 11 it refuses without `inject-workspace-packages: true`; `--legacy` re-resolves the whole graph, ignoring the shared lockfile, and ran out of heap; and injection copies workspace packages, so a rebuilt `packages/i18n` is invisible to `apps/api` until a reinstall. What works is `pnpm install --frozen-lockfile --prod --filter <app>...`, then copying the directories the relative links span: root `node_modules`, the workspace package, the app. Two traps: a build stage needs `ENV CI=true` (pnpm asks for a TTY before purging a modules directory), and the `...` in `--filter <app>...` builds the workspace dependencies, without which the container dies on a missing `dist`. `apps/web` uses Next.js `output: 'standalone'`, proven self-contained on Next 16.3.0 / pnpm 11.22 (29 symlinks, all relative, all resolving inside the bundle) — re-check it on a Next major.
- **Pin the version** in the root `package.json` so CI, Docker and laptops agree, and
  **block the other package managers** — `"preinstall": "npx only-allow pnpm"`. Either the
  exact `packageManager` field or `devEngines.packageManager` works and pnpm 11 honours
  both — `pnpm init` writes the latter — so do not churn a working project between them.
  What does bite is the **version**: pnpm fetches and verifies its own platform binary
  against `pnpm-lock.yaml`, so a pin it cannot resolve fails every command with
  `Cannot verify the identity of the @pnpm/exe.<platform> native binary`, including the
  install that would have written the lockfile. If that happens, the pin is the problem,
  not the field — check §12 and raise the difference rather than reaching for
  `pmOnFail: ignore`, which silences the enforcement the pin exists for.
  *(Verified 18 Aug 2026: 11.21.0 could not bootstrap on darwin-x64; 11.22.0 does.)*
  The `preinstall` guard is separate and non-negotiable: npm ships inside Node and is not
  removable; the risk is not that it exists but that someone runs it here, producing a
  `package-lock.json` and a flat `node_modules` that silently restores the phantom
  dependencies DR-1/AD-1 exist to prevent.
- **Set `engineStrict: true`** in `pnpm-workspace.yaml` alongside `engines.node`. While the
  Node 26 exception runs (architecture.md §12.6), this is what turns "laptops, Docker and CI
  all run 26.7.0" from a written rule into a hard install failure.

Escape hatches, and when they are a red flag:

- `nodeLinker: hoisted` restores npm-style flat resolution. It also restores phantom
  dependencies — the coupling DR-1/AD-1 exist to prevent. Per-package if ever; never
  globally.
- `strictPeerDependencies` defaults to `false`, so peer mismatches warn rather than fail.
  `peerDependencyRules.allowedVersions` silences a specific pair — justify each entry,
  never blanket-apply.

**Verify the boundary rules bite.** dependency-cruiser, ts-jest and TypeORM entity globs
all resolve paths themselves, and workspace symlinks resolve to real store paths. Prove a
deliberate cross-context import actually fails CI — a rule that silently matches nothing
looks identical to a rule that passes.

## Local environment

**The Compose stack is the dev environment** (architecture.md §12.5.10). A developer host needs
**Node (the pinned version — architecture.md §12.1), pnpm, Docker and git** — and nothing else. PostgreSQL,
Redis and the worker's document toolchain (Chromium, qpdf, veraPDF, LibreOffice) are Compose
services; reach their clients through the containers, never through a host install:

```bash
cd infra/compose && docker compose exec postgres psql -U esg_app esg
```

Schema migrations do **not** run as `esg_app`. They connect as `esg_migrator`, the migration owner
of §7.6 — a role no runtime process may hold, because §7.7's append-only guarantee rests on the
owner's credentials being unavailable (an owner can `ALTER TABLE ... DISABLE TRIGGER`):

```bash
pnpm --filter @easyesg/api db:migrate
```

The working directory is not incidental: Compose resolves `.env` and the relative init mount
against the compose file's own directory, so the same command from the repo root finds neither.
`pnpm dev:up` and `pnpm dev:down` pass `-f` and can be run from anywhere.

Installing a service or its client on the host reintroduces exactly what this avoids — a client
on a different upgrade cycle from its server, a second PostgreSQL able to shadow the container on
5432, and a local veraPDF that is not the validator CI gates on.

**The suites never touch this stack** (task 174, architecture.md §12.5.10). `pnpm e2e`, `pnpm e2e:worker`,
`pnpm e2e:web` and `migrations:check`'s revert run against the **test stack** — `easyesg-test`, PostgreSQL on 5433
with database `esg_test`, Redis on 6380, its data in memory — which each of them brings up, migrates and seeds from its
pre-hook (`pnpm test:stack`). **Where it is comes from `apps/api/.env.test`**, committed and layered over `.env` —
a single `node` command loads it as a second `--env-file`, and `tools/with-test-stack.sh` exports it for a chain of
commands, Playwright and Compose. To run one file, pass it to the script, which is already pointed there; anything else
run by hand goes through the wrapper:

```bash
pnpm --filter @easyesg/api test:e2e test/members.e2e-spec.ts
./tools/with-test-stack.sh pnpm exec playwright test --config e2e/playwright.config.ts global-tier --project=identity
```

`pnpm test:down` discards the test stack, and the next run starts it fresh. **A suite run without the wrapper reaches
the dev database** — the browser suite refuses to start that way; the api suite's scripts are wrapped, a bare `jest` is
not.

**Suites run one at a time, and the dev servers stop first** (project owner, 7 Oct 2026, task 39.1). The hosts this
project is worked on are memory-limited, so the api unit suite, `pnpm e2e`, `pnpm e2e:worker`, `migrations:check`,
the web and admin unit suites and `pnpm e2e:web` run strictly one after another — never two at once, not even a unit
suite beside an e2e suite — in one foreground chain or one background job, each finished before the next starts.
Stop any dev server before a suite (`node tools/stop-dev-servers.mjs`, or the preview pane's stop); `pree2e:web` does
it itself, the others do not. Why: overlapping the api e2e suite with the two front ends' unit suites timed out three
unrelated api suites — eleven failures that passed alone, reading as a regression and costing a rerun.
**Inside one suite, two workers since task 268** (project owner, 7 Dec 2026; `architecture.md` §12.5.6's task-268 row):
`pnpm e2e` and `pnpm e2e:web` run every file that touches nothing global two at a time, then the files
`apps/api/test/suites-run-alone.mjs` and `e2e/runs-alone.ts` name one at a time — about a tenth off each, the files that
must run alone being the heaviest. A new file that issues DDL or publishes configuration (or, in the api, deletes with no
`WHERE` or reads `pg_stat_activity`) is refused until it is named there.

## Design principles (SOLID)

Code is expected to follow SOLID. Each letter also has a structural home in this project,
so apply the principle as the architecture already states it:

- **S — Single Responsibility Principle.** A class should do only one job, meaning it has
  only one reason to change. Here the unit is the bounded context and the `modules/*`
  boundary (architecture.md §5.2): a module reaching across a context boundary has taken
  on a second responsibility.
- **O — Open/Closed Principle.** Code should be open for adding new features but closed
  for changing old code. Here extension happens in **data, not code** — taxonomy elements,
  thresholds, factor sets, validation rules, plans and templates are versioned
  configuration interpreted at runtime (P-2, AD-4). Adding one must need no code change. Its
  *label* is a catalogue key resolved in the front end (OQ-43), so adding an element ships the
  element as data and its wording with the release.
- **L — Liskov Substitution Principle.** Subtypes must work properly wherever their base
  type is expected. Here this binds to adapters: swapping one provider for another behind
  a port must not change caller behaviour, error and retry semantics included.
- **I — Interface Segregation Principle.** Small, specific interfaces beat one big general
  one. Ports in `contracts/` — the only cross-context surface — stay narrow and
  capability-shaped; a consumer must not depend on operations it never calls.
- **D — Dependency Inversion Principle.** High- and low-level code both depend on
  abstractions, not on concrete details. Here: depend on ports, never on a concrete
  provider — no vendor type appears outside its adapter (P-7).

Enforced by the CI boundary rules (dependency-cruiser) rather than by review alone — if a
dependency direction needs an exception, the architecture is wrong, not the rule.

## Clean architecture conventions

Layer inward: **domain → application (use cases) → interface adapters → frameworks**.

- **The dependency rule is absolute: dependencies point inward only.** Domain and use-case
  code must not import NestJS, TypeORM, Express, Redis, BullMQ or any HTTP/ORM type. If a
  domain file needs a decorator or a repository class to compile, the layering is wrong.
- **Use cases are first-class.** UC-01…237 are named in `use_cases.md`; application services
  should read as those use cases, orchestrating domain objects and ports — not as thin
  pass-throughs from controller to repository.
- **Frameworks live at the edge and are replaceable details.** Controllers, TypeORM
  entities/repositories, queue consumers, renderers and provider SDKs are adapters. The
  ORM entity is a persistence concern, not the domain model, and must not leak outward
  through the API surface — cross boundaries with DTOs from `contracts/`.
- **Business rules do not know about delivery.** The same use case must be reachable from
  HTTP, a queued job or a test with no branching on which one is calling.
- **Testability is the check.** Domain and use-case tests must run with no database, no
  broker and no HTTP. Needing them is the signal that a dependency points the wrong way.

**Where this project deliberately departs.** Some guarantees are placed *below* the
application on purpose (P-4): RLS tenant isolation, gapless fiscal numbering and
append-only ledgers are enforced by PostgreSQL. Do not abstract these into the domain in
the name of a persistence-agnostic core — they are load-bearing exactly because the
database, not application discipline, enforces them.

## Project skills

`nestjs-best-practices` and the two Vercel skills are shared with the other NestJS/Next.js projects;
the official NestJS set was added on 20 Nov 2026 and the UI and UX set on 29 Dec 2026;
`one-idea-per-file` and `one-kind-per-folder` were
written here (task 132), and `closing-a-task` was moved out of this file's "Closing a task"
(1 Oct 2026). Real files live in `.agents/skills/`; `.claude/skills/` symlinks to them, so both
Claude Code and other agent tooling see them.

- **nestjs-best-practices** — modules, DI, security, performance. Apply when writing or
  reviewing anything in `apps/api`. Its rule ids (`di-use-interfaces-tokens`,
  `security-validate-all-input`, …) are what `build-log.md` cites, which is why it stays beside
  the official set rather than being replaced by it.
- **The official NestJS skills** — `nestjs`, `nestjs-feature`, `nestjs-auth`, `nestjs-data`,
  `nestjs-testing`, `nestjs-production`, published by the Nest team (`nestjs/agent-skills`, copied
  at commit `7f05f49`, 20 Nov 2026; the same six are installed for the user in `~/.claude/skills`).
  Apply in `apps/api` beside `nestjs-best-practices`, loading the one the change reaches:
  `nestjs-feature` for a controller or DTO, `nestjs-data` for a repository, entity or migration,
  `nestjs-testing` for a spec, `nestjs-production` for configuration, logging, health, throttling,
  OpenAPI or shutdown, `nestjs-auth` for identity. **They are written for Nest 12 and ESM, and
  `apps/api` is pinned at Nest 11 and CommonJS** (§12.1, "Package versions" above), so the pin
  governs: nothing Nest 12 alone has — `@Body({ schema })` and `StandardSchemaValidationPipe`,
  `@nestjs/platform-node`'s `NodeAdapter`, the Vitest scaffold — and the packages they recommend
  that this repo has not adopted (`@nestjs/authentication`, `@nestjs/authorization`,
  `@nestjs/observe`, Drizzle) are a §12 change to propose, never something a skill installs. What
  carries over is their list of mistakes that still pass tests — `@IsOptional()` letting `null`
  through, request scope spreading to every injector, a throttler keyed before the user is known.
- **vercel-react-best-practices** — React/Next.js performance rules. Apply in `apps/web`,
  `apps/admin` and `packages/ui`. (corrected 24 Aug 2026, when it named `apps/web` alone). It is not a Next.js skill: `apps/web` is where its `server-` and `async-` categories land, `apps/admin` — Client Components with no server tier — where `rerender-` and `client-` do.
- **vercel-composition-patterns** — compound components, render props, React 19 APIs.
  Apply in `packages/ui` and any component API that is growing boolean props.
- **The UI and UX skills** — Emil Kowalski's (`emilkowalski/skills`, MIT; six of its 17, copied at commit
  `3ee2f06`, 29 Dec 2026). **Load the one a UI or UX decision reaches before taking it**, in `apps/web`,
  `apps/admin` and `packages/ui`, and read the diff against it afterwards:

  | Deciding | Load |
  | --- | --- |
  | how a control looks up close, answers a press or a hover, opens and closes — and whether it should move at all | `emil-design-eng` |
  | whether motion already there is right, too much, or dropping frames | `improve-animations` |
  | anything that arrives late or changes size in place — skeletons, messages, labels, counts | `fix-layout-shift` |
  | how a screen holds real data — a long company name, one row, none, hundreds | `break-ui` |
  | how a pattern or flow should work, where no artboard and no `UX-` rule says | `ui-research` |
  | `compact`, and anything touched rather than clicked | `mobile-native` |

  **They advise; `design_spec.md` and the artboards decide.** Where those are silent, a routine choice may
  follow the skill; one that would be an open question still goes to the owner, with the skill's answer as the
  recommendation ("Open questions are not debt"). What does not carry over:
  - **Their motion values.** UX-88 permits four durations and one curve, with no bounce, and `prefers-reduced-motion`
    drops every motion to an instant change; so their curves, springs and longer durations are declined, and so is
    *"gentler, not zero"*. S-29 is the approved departure, on its own entry's terms. Their first question — should
    this move at all — carries over whole.
  - **Their libraries.** The primitives here are Radix. Motion, Sonner, Vaul and Base UI are a §12 change to propose,
    never something a skill installs.
  - **What they write into a project.** Not `npm i -D playwright-core` (Playwright is already here), not a `plans/`
    folder (work worth doing is a row in `docs/task.md`), and not `break-ui`'s data toggle in an app: its worst case
    goes in a spec's or a journey's fixture, because the build tested is the build that ships.
  - **A new look for a shared control** — their press scale, say — is an inventory change (UX-89), reviewed once in
    `packages/ui`, not something one screen does.
- **one-idea-per-file** — binds `apps/api`, `apps/web`, `apps/admin` and `packages/ui`.
- **one-kind-per-folder** — binds `apps/web` and `apps/admin`, in **every directory under `src/`**; **not** `apps/api`.
- **closing-a-task** — the close procedure: why there is no separate build line, `pnpm gates:scoped`
  as the middle setting, and the three review agents with their `opus` pin and routing table. Load it
  before closing any row of `docs/task.md`, and before running the review agents.

**A skill is loaded and read against the diff, not recalled.** Every finding a review has raised on
the front ends was invisible to every gate — the wrong data-fetching idiom, a screen that did
not match its artboard, components in the wrong folder, and no `useMemo`/`useCallback`/`memo()`
anywhere in three React workspaces while `reactCompiler: false`. Gates prove code runs; they say
nothing about whether it belongs. Each app's `CLAUDE.md` carries a **"Before you call it done"**
checklist making that pass part of finishing a task, and a rule considered and declined with a
reason is a decision — a rule never opened is an omission wearing the same clothes.

Where a skill and this project's architecture disagree, **the architecture wins** — these
are general-purpose guides, not written against `architecture.md`.

**Stripe skills are deliberately not installed.** Stripe does not serve Moldova-resident
businesses; that fact is why the platform owns its own billing stack and puts four payment
rails behind one adapter (D-7, D-8). Stripe guidance would misfire on exactly the work it
looks relevant to.

## Reference implementations

Two sibling projects run the same stack (NestJS + Next.js/React + TypeORM + Postgres +
BullMQ) and are further along. Read them for **a working shape**, not for structure to copy
— easyesg's architecture differs where it differs on purpose (see the caveats below).

| Project | Read it for |
| --- | --- |
| `/Users/mic/repos/personal/iftamaster` | The most mature patterns. `documentation/technical-design/api-design.md` is the **HTTP contract** — global conventions table, per-controller route tables with auth column and DTO links, and an explicit "specified but not exposed yet" gap list. Siblings cover backend modules, database, auth, queues, observability. `AGENTS.md` holds the conventions (shared-code lookup table, no hardcoded strings, constants placement, layer separation). |
| `/Users/mic/repos/personal/magnamed` | Closest structural sibling — same `docs/` spec set (problem_overview / use_cases / functional_requirements / architecture) driving the build, and the same CLAUDE.md shape as this file. Its `docs/tasks.md` + `docs/build-log.md` pair is a good model for tracking execution against FRs. |

### Patterns worth borrowing directly

- **The API-contract document** — route tables keyed by controller, with auth, DTOs and a
  gap list. Note the divergence: here OpenAPI is **generated from source and diffed in CI**
  (P-5, DR-11), so a hand-written contract doc is a *reader's map*, never the contract.
- **Global response envelope + exception filter** — one interceptor shapes every success,
  one filter shapes every error.
- **DI-token ports** (`Symbol('STORAGE_PROVIDER')` next to the interface, provider chosen
  by config) — this is exactly the shape our payment rails, `EInvoicingPort` and renderer
  need (P-7, D-8).
- **Module layout per domain** — `controllers/` thin, `services/` orchestration,
  `use-cases/` single flows, `models/`, `dto/`, `types/`, `constants/`.
- **Config through `ConfigService`**, never `process.env` in business logic.

### Where they must not be copied

- iftamaster is **three independent npm apps with no root package.json**, so DTOs are
  duplicated client-side and have already drifted (`Dto` vs `DTO`). We are one pnpm
  workspace with `packages/contracts` precisely so that cannot happen.
- Neither uses **RLS tenancy** or **config-as-data**; their patterns predate both.
- iftamaster bills through **Stripe**, which is unavailable to us (D-7, D-8).

## Conventions

- All three locales are separately authored — **never machine-translate**. Romanian is the source.
- Accessibility target is WCAG 2.2 AA.
- Runbooks are deliverables: six NFRs are verified by rehearsal, not by test.

The first two rest on amendments `architecture.md` §17.1 proposed and
`non_functional_requirements.md` C-3 has **not ratified** — the register still reads RO/EN
(FR-63, NFR-23) and WCAG 2.1 AA (NFR-75). They are followed here because the architecture
argued them and nothing contradicts them, but they remain `design_spec.md` OQ-1 and
`architecture.md` OQ-3 until the registers are amended. Treat this as the worked example of the
rule above: this file recording a decision is not the same as the decision having been taken.

### Time is an epoch-millisecond integer; a legal date is not

**An instant is a Unix epoch timestamp in milliseconds — an integer, UTC-based — on the wire and in
every DTO:** `createdAt`, `updatedAt`, `dispatchedAt`, `transmittedAt`, `occurredAt`, token expiries,
job timings, metering event times. No locale-formatted string ever reaches storage or the API;
formatting is a presentation concern and NFR-26 requires it be derived from the active locale with no
hardcoded pattern. Name the field so it reads as a time and state the unit in its `@ApiProperty` —
OpenAPI can only describe it as `integer`, so nothing else will.

**In storage it is `timestamptz`, and that is not the same statement** (architecture.md §7.8, §7.9;
OQ-50, closed 19 Aug 2026).  The column keeps `date_trunc`,
range partitioning and interval arithmetic available on the `audit`, ledger and metering tables retained
for six years, and keeps them readable by an auditor querying directly. **The conversion happens once,
at the persistence-to-DTO boundary, and never leaks inward** — a domain or use-case signature taking a
number of milliseconds has let the wire format into the core.

**A calendar date that carries legal force stays a calendar date.** NFR-34 requires storing the
originating timezone wherever a legal date is determined, and that requirement is closed — an
epoch instant alone cannot settle which fiscal year a document falls in. So invoice and credit-note
dates, the fiscal year a number series belongs to (DR-8, AD-7), reporting period start, end and due
dates (FR-21), the BNM rate date (FR-129), and the effective dates on VAT rules, factor sets and
thresholds (AD-4) are calendar dates plus the timezone that determines them — never an instant that
happens to fall near midnight. Encoding *31 December 2026* as an epoch value is how a document lands
in the wrong fiscal year, and that error is not correctable by editing (FR-125).

The test for which you are holding: *would a different timezone change the answer to a legal or
regulatory question?* If yes it is a date, not an instant.

### User-facing text carries no internal identifiers

**Nothing a user reads may contain a development-side notion.** No `FR-`, `UC-`, `NFR-`, `AD-`,
`DR-`, `UX-`, `OQ-` or `BR-` identifier; no enum member (`VALUE_INCONSISTENCY`, `allow_with_warning`);
no VSME taxonomy element key (`EnergyConsumptionFromFuels`); no table or column name; no
problem-type slug; no stack trace or provider error string. This binds every surface a person sees —
screen labels and help text, validation findings, notification bodies, email, the PDF and Excel
exports, and the `title` and `detail` of a problem+json response.

This is not cosmetic. The reader is an SME owner or a bookkeeper with no ESG background, reading in
Romanian, Russian or English; `FR-102` and `MISSING VALUE` tell them nothing about what to do next.
NFR-79 already requires the three-part shape — *what happened / so what / what now* — and an
identifier occupies the space where the "what now" belongs.

Two things this does **not** forbid:

- **Message keys in code are correct and required.** `entitlement.quota.approaching` is a pointer,
  not a label; the wording lives in the configuration store and is publishable within a working day
  and revertible in one step (FR-61, FR-62, NFR-85). A literal sentence in a `.ts` file is the
  violation — it needs a release to change.
- **A reference code shown on purpose is fine**, where a person needs to quote it: an invoice number,
  a payment reference, the NFR-90 correlation id on an error. Present it as a reference the user can
  cite, not as internal jargon they are expected to decode.

Taxonomy element keys resolve to labels through `platform/localization`, using the official EFRAG
translation wherever one is published (NFR-24) — and Russian VSME labels are platform-authored with
no EFRAG standing, which the export must say rather than imply.

### A closed vocabulary is declared once, never as scattered literals

**Any value drawn from a fixed set — a status, kind, state, mode, discriminator, provider name —
is declared once as an `as const` object with its union derived from it, and referenced through
that object at every site.** Not a TypeScript `enum`: `as const` erases to nothing and has none of
the `enum`'s ambient/`isolatedModules` edges. This binds every workspace, not only `apps/api`.

```ts
export const ACCOUNT_STATUS = { UNVERIFIED: 'unverified', ACTIVE: 'active' } as const;
export type AccountStatus = (typeof ACCOUNT_STATUS)[keyof typeof ACCOUNT_STATUS];
```

It covers two shapes of one defect. **Comparisons:** `MODE === 'worker'` split provider sets across
five files, and a typo'd literal does not error — the comparison is simply false and the wrong
branch registers silently. **Field values and discriminators:** a status written as `'unverified'`
at each site has no single place its spelling is true. `ACCOUNT_STATUS`, `APP_MODE`, `ProblemType`
(`apps/api`) and `API_OUTCOME` (`packages/contracts`) are the pattern; `MessageType` predates it and is not
worth churning.

**"Declared once" is about the declaration, not the location.** A vocabulary several files share
lives where its owner does — `models/` for a domain value, `lib/` for a client one. One internal to
a single file is declared *in that file, unexported*: `RefreshSession`'s three-value outcome is not
a `constants/` directory's business, and building one for it is the opposite over-correction, a
folder of values with one reader each. It is said because the rule's first examples were all exported, and on that misreading a discriminator shipped as literals at eight sites (task 21).

**Derive every surface generated from a vocabulary**, rather than restating it: `@ApiProperty({ enum:
Object.values(ACCOUNT_STATUS) })` makes declaration order contract order, so the OpenAPI diff catches
a reordering. A hand-written copy of the same list is a second source of truth by definition.

**An operation over a vocabulary lives with the vocabulary, not with each caller** (added
24 Aug 2026, raised by the project owner on task 24's review). The narrowing — "is this unvalidated string one of them", "make it one or fall back" — belongs in the module that owns the set, not with each caller. Sharing the declaration is only half the rule. `LOCALES` was shared while a private `toLocale` was retyped in six places, and the copies diverged: inside `negotiateLocale`'s preference loop a fallback answers the source locale for the reader's first unsupported tag instead of trying their second, and no per-copy test could see it. `isLocale` and `toLocale` now sit in `packages/i18n/src/locales.ts` beside `LOCALES`, with the one spec that states both semantics and pins their relationship.

The smell is a helper whose body mentions an imported vocabulary and nothing else local. That is
not a helper for this file; it is a missing export from the vocabulary's own module.

**And it may not be declared inside a `'use client'` module** (4 Sep 2026, task 74.1). React's
directive marks the whole module a client boundary, so every export becomes a client reference and only components survive the crossing: an `as const` object imported by a Server Component is `undefined`, and a member off it is `undefined` again rather than a throw. `packages/ui`'s `PublicHeader` passed `tone={BUTTON_TONE.BAND}`, and the button rendered in the wrong colours through every gate, because TypeScript resolves the import against the *source* module and is right to. The remedy is directive-free sibling modules (`*-vocabulary.ts`) that the barrel exports **directly** — a re-export routed through the client module is still a client reference; the list is `packages/ui/CLAUDE.md`'s. A vocabulary is data, not behaviour, so this costs nothing it was entitled to.

Two deliberate exceptions, part of the rule rather than escapes from it:

- **Migration SQL stays literal.** A migration is frozen history, and interpolating a constant that
  can later be renamed would silently rewrite what that history says. The `CHECK` constraint is the
  database's own copy of the vocabulary; the `as const` object mirrors it.
- **Tests may assert literals on purpose.** A spec pinning `'active'` is pinning the *wire value* —
  it must break if someone renames the constant's value, which a test written in constants never
  would. This covers assertions, not test doubles: a fake that *models* behaviour follows the rule
  like any other code, unless it is standing in for the database's own literal copy.

TypeScript does type-check a discriminated union's literals, so that particular class cannot fail
as silently as `MODE === 'worker'` did. The rule holds anyway: a reader should not have to work out
which literals the compiler is guarding and which it is not.

**`sonarjs/no-duplicate-string` sits under this rule as a partial check, and the word partial is
load-bearing.** Enabled 21 Aug 2026 (§12.1) at threshold 3, off in tests and migrations — its two
exclusions are the exceptions above, mechanically. What it cannot see is the interesting part: the
rule carries `MIN_LENGTH = 10` and `NO_SEPARATOR_REGEXP = /^\w*$/`, and `\w` includes the
underscore, so **a literal that is one word of word-characters is invisible to it at any repetition
count.**  `'unverified'` × 3 and `'password_reset'` × 3 pass clean,
while `'a sentence with separators'` × 3 is caught. So it covers message keys, route paths, SQL and
prose — and misses precisely the bare `'unverified'`/`'worker'`/`'expired'` tokens most of this
convention is about. Do not read its green gate as coverage of the convention.

**Three `no-restricted-syntax` selectors cover that gap** (`eslint.config.mjs`), by matching the
*shape* a vocabulary takes rather than how often a value repeats — which is what the
`MODE === 'worker'` case needed, being one comparison per file across five files:

- **a union of string literals**, as a type alias or a property's type → declare the `as const`
  object and derive. Deriving changes no caller: the derived type is the same union, so a bare
  literal still type-checks everywhere it did, and the set gains a runtime value to iterate.
- **a comparison against a string literal** → compare against a member instead.
- **a JSX attribute whose value is a string literal** — `intent`, `variant`, `tone` → write the
  member. **Added 29 Aug 2026.** The first
  two selectors match a *declaration* and a *comparison*, and a JSX attribute is neither, so
  `intent="error"` passed while `CALLOUT_INTENT` sat exported beside it. TypeScript accepts it (the derived type **is** the union of literals) and `sonarjs` is blind to a single word.

**The attribute names are an allowlist, and extending it is a decision.** A prop belongs there only
where this design system exports the vocabulary it takes. `align` is the counter-example that
shaped the rule: `COLUMN_ALIGN` exists, but `language-switcher.tsx` passes `align="end"` to Radix's
`DropdownMenu.Content`, whose values are Radix's — flagging it would demand a member of an object
that does not describe it.

Four things are deliberately *not* matched, each because it is not a vocabulary: a `typeof` check,
`x === ''` (a length test — the `alt` rule takes the same view), the key unions in
`Pick<T, 'a' | 'b'>` / `Omit<T, 'a'>`, which select property names and have no `as const` form, and
any JSX attribute outside that allowlist. **Each selector was turned on only after its own sites
were fixed** — 17 for the first two, 39 for the third — so the gate starts green and any new
finding is new code. Tests are exempt, per the exception above.

### A component that slots may not be a client boundary

**A module that carries `'use client'` may not import Radix's `Slot` — nor reach it as
`Radix.Slot` through a namespace import, which is the same violation wearing the spelling a
refused import invites.** Added 7 Sep 2026 — the sibling of the paragraph above: the same directive silently changing what a Server Component gets, here its *children*.

`Slot` does not **render** its child, it **introspects** it: `Children.count`, `isValidElement`,
then `cloneElement` with the merged props. `'use client'` makes the module a boundary, and children
a Server Component writes for a boundary cross it as a Flight reference —
`$$typeof: Symbol(react.lazy)` — not as an element. react-slot 1.3.3 unwraps one such layer
(`use(children._payload)`) and the payload is already *fulfilled*, so the guard fires and still does
not yield a single element. Slot throws *"Slot failed to slot onto its children"* and takes the
route down with a **500**.

`Button` carried the directive from task 20 without needing it, so task 26.3's `asChild` seam took S-13 and S-06 down; `TextLink`, the same seam without the directive, is the control (`packages/ui/CLAUDE.md` keeps both).

Three properties are why this is a gate and not a fixed bug:

- **It presented as a screen bug and was a directive**, so the search starts in the wrong workspace.
  Every client-side caller was fine, because client → client `asChild` never crosses Flight.
- **It was intermittent, and the intermittency lied.** The failing arm renders only when the tenant
  read answers `READY`, so a request whose API call had *failed* served a clean error state and
  returned 200 — the screen looked healthiest exactly when its data was broken.
- **Nothing else can see it.** TypeScript resolves the import against the source module and is right
  to; `next build` succeeds; the page renders until it doesn't.

**The gate is deliberately narrower than the mechanism, and that is a decision rather than an
oversight.** The general defect is *introspecting caller-supplied children across a boundary*, which
would mean matching `Children.*` and `cloneElement` in any `'use client'` module — and no selector
can tell whether those children came from a Server Component or from the client parent one line up,
where the same code is correct and ordinary. A rule like that starts green and fires on legitimate
code later, which trains the inline disable. `Slot` is decidable for a narrower reason than
"slotting is a server thing": **importing** it is how you build your own slotting primitive, and
such a primitive is presentational by construction. Using a Radix part's own `asChild` is a
different act and stays legitimate in a client boundary — `combobox.tsx`, `select.tsx`,
`language-switcher.tsx` and `consequence-dialogue.tsx` all do it, correctly, and none imports
`Slot`.

Its known, uncoverable gaps — `account-menu.tsx`'s row `render` and `organization-switcher.tsx`'s `closingItem`, each safe only while its callers are Client Components — are `packages/ui/CLAUDE.md`'s, a caller's obligation no syntax selector can see.

### An application-boundary call takes one object, never positional parameters

**A use case's `execute`, a service method, and a Server Action take a single named input —
`Command`, `Input` or the request DTO — not a parameter list.** Added 21 Aug 2026. It applies at
the application boundary, which is where a caller crosses a layer; a domain helper or a pure
function keeps ordinary parameters.

It is the Open/Closed principle in the one place this codebase actually feels it. `SignIn` gained
`clientIp` for §12.5.6's throttle after it was written, and because the input was an object that
was an additive optional field — no caller changed. As `signIn(email, password)` it would have
been a third positional parameter threaded through the service, the controller and every test.
Extension without modification, concretely.

Two more things it buys, and the second is a real defect class rather than a preference:

- **The type says which fields a caller is not expected to supply.** `AccountService.register`
  takes `Omit<RegisterAccountCommand, 'locale' | 'clientIp'>` — derived, so adding a command field
  adds it to the service signature automatically, and the omission list *is* the documentation of
  what the service resolves from ambient request context (OQ-46's negotiated locale, the socket
  address).
- **Adjacent same-typed parameters are a silent bug.** `resetPassword(token: string, password:
  string)` compiles perfectly with the arguments swapped, and fails at runtime as "invalid link" —
  a wrong answer with a plausible message. `sessionExpiresAt(sessionCreatedAt, tokenIssuedAt)` has
  the same hazard with two `Date`s. Named fields make the swap unrepresentable.

**Naming is `<UseCase>Command` for a use case** (`SignInCommand`, `ResetPasswordCommand`), and the
service takes that type minus its ambient fields. A single-field command is still an object:
`execute({ token })` reads no worse than `execute(token)` and is the one that survives the second
field being added.

**The same applies to any function whose adjacent parameters share a type** — extended 21 Aug 2026
from the boundary to everything, because the swap hazard is a property of the signature, not of the
layer. It reaches domain helpers, ports and adapters alike. A sweep found eleven, each compiling swapped and answering plausibly wrong: `setTenantContext(runner, organizationId, actorId)`, a **tenancy** failure in which every read returns zero rows; `sessionExpiresAt(sessionCreatedAt, tokenIssuedAt)`; `compareToSource(source, translated)`, trading `missing` and `unexpected`; `new ResultListDto(objects, total, totalpages, …)`, reporting page count as row count; and `EntitlementPort.check(organizationId, key)`, converted before the port had an implementation (task 54).

Different types adjacent are fine — the compiler already rejects the swap — so `(runner, key,
since)` or `(anchors, now)` keep ordinary parameters. That is why `sessionHasExpired(anchors, now)`
takes an object *and* a `Date`: the two swappable values are named, and the clock stays a plain
argument because nothing can be confused with it.

Model constructors mapping one row or response stay as they are: `new AccountResponseDto(account)`
is already a single object.

The controller is the boundary's outer edge and already complies by construction — it passes its
validated `@Body()` DTO straight through, which is why `auth.controller.ts` now reads
`this.accountService.register(body)`.

### A component is reused, or it becomes a new reusable component

**This is UX-89, amended 14 Sep 2026 by the project owner:** *"No screen shall introduce a one-off
component. A need not met by this inventory is an addition to the inventory, reviewed once and
reused"* — **and the inventory has two homes.** The shared one is `design_spec.md` §11.5 —
primitives, form controls, feedback, navigation, data display, and the fourteen domain components
that carry the product — built in `packages/ui`, with every specimen rendered in
`design/screens/EasyESG Components.dc.html`, which settles anything the prose leaves ambiguous.
**A component only one application needs is that application's**, in its own component folders.

**Why it was amended:** read as *everything goes in `packages/ui`*, the rule made the cheaper, worse answer look compliant — task 67.9 shipped A-07's 500-character reason as a single-line field rather than add a binding. Where a component lives follows who needs it.

The order of moves when a screen needs something:

1. **Use the inventory component.** If it exists, it is the answer — variants and states included.
2. **If nothing fits and both applications need it, add it to the inventory**, in `packages/ui`,
   with all eleven §8.1 states designed before any instance is built (UX-8, UX-90). It is now
   reusable by construction.
3. **If nothing fits and only one application needs it, build it in that application** — under
   `features/` beside its screen, or in the app's `shared/` (`realm/` in the console) when several
   of its screens read it, laid out by the two folder skills. It still takes colour, space and type
   only from the token cascade (UX-127), carries no string that is not a catalogue key, and sits
   under the app's own accessibility checks — and **it moves to `packages/ui` the day the other
   application needs it**, never copied across.
4. **Never inline it in a route file.** A component written into `apps/web/src/app/…` or
   `apps/admin/src/app/routes/…` is the defect UX-89 still names. The cost is not untidiness: a
   component living in a route has no state set, no dark map, no expansion-harness coverage and no
   accessibility review, and the next screen that needs it copies all four omissions.

The judgement this leaves you is what "nothing fits" means. It is a difference in **anatomy**, not
in content or variant — a disclosure field with a different unit is still the disclosure field.
The reliable smell is a boolean prop added per screen: that means the split is wrong, not that the
component needs another flag. The `vercel-composition-patterns` skill is installed for exactly this.

**Form state is `react-hook-form`** (§12.1, 7.85.0, in `apps/web` and `apps/admin`). Three
boundaries hold, and each is already closed elsewhere:

- **The form *controls* do not depend on it; one folder does.** `packages/ui/src/form/`'s controls
  take `value`/`onChange`/`ref` and stay presentational, which is what keeps UX-79's "re-skinning
  edits tier 1 only" true even if the form library is later replaced.

  **Amended 24 Aug 2026:** the wiring each field needed by hand kept three copies of one id — `id=`, `error=`, the UX-111 summary entry — which a rename broke silently. `packages/ui/src/forms/` is the binding, reachable only as **`@easyesg/ui/forms`**, the sole place in the package that may import a form library; `control` plus `name` is the whole contract, so `FormTextField`, `FormPasswordField` and `FormSummary` derive the id, the error and the summary links from one source. React-hook-form is a **peer** dependency, and replacing it means deleting one folder; the enforcement is as `packages/ui/CLAUDE.md` describes (`ui-forms-out-of-the-barrel`).

  Two things the binding settles that are worth knowing before writing a rule. **`required` must
  carry a message** — `BoundRules` narrows react-hook-form's `required: true` out of the type,
  because a message-less rule renders no inline text, no `aria-invalid` and no summary entry, so
  the form just refuses to submit in silence; NFR-79 wanted the message anyway. And the bound
  controls use `useController`, which subscribes **per field**, where `register` plus a read of
  `formState.errors` re-renders the whole form on any field's error.
- **Business validation does not live in the form.** Rules are interpreted from definitions in
  `packages/validation`, shared with `apps/api` so the server verdict and the inline verdict cannot
  drift (§9.8). A rule restated as a client-side schema is a second source of truth. Field-level UX
  carrying no business meaning — required, input mask, "must be a number before it can be
  evaluated" — may stay in the form. How a verdict reaches a field was **OQ-49**, closed 8 Oct 2026
  with task 42.1 (§12.5.6's task-42 row (1)): as data computed from the answers the wizard holds,
  not through the form library.
- **Error text is a message key**, in NFR-79's three parts, like every other string a person reads.

**State has four homes and a global store is not one of them.** The kinds were settled in
separate decisions; listed together they leave almost no residue:

| Kind | Where it lives |
| --- | --- |
| Server state | `@tanstack/react-query` in both front ends (§12.1) — **client islands only** in `apps/web`, never a parallel data path around the session proxy (AD-9, AD-12) |
| URL state | The router. Typed search params in `apps/admin`, `searchParams` in `apps/web`. UX-4 requires every addressable state to be in the URL |
| Form state | `react-hook-form` (above) |
| Session, and the active organization | Server-side, from the session. **Never the URL and never client state** (UX-2, AD-2) |

What remains — theme, density, toasts, wizard-local flags — is React context. **Do not add
Zustand, Redux or Jotai**: the pull is almost always to cache server state a second time, which
is what Query removes, and a store holding the active organization is the second source of
tenancy UX-2 forbids from the URL, in a different container — where an org-switch race reads as
a cross-tenant render above the RLS boundary, and AD-2's probes never see it.

### Values that change together are one `useReducer`, not several `useState`s

**Added 26 Aug 2026** (project owner), and it binds `apps/web`, `apps/admin` and `packages/ui`
alike. The tell is mechanical and easy to see in a diff: **two _different_ setters called in one
handler**. When one thing happening writes two pieces of state, they were one piece of state
described twice.

Two calls to the *same* setter are not this — `setFailure(null)` on submit and `setFailure(result)`
on the answer is one value with a lifecycle, and `sign-in-form.tsx` and `register-form.tsx` are
correct as they stand. The rule counts distinct state, not statements.

```ts
// The shape the rule is about — one event, three writes, spelled out at each call site.
setPendingRowKey(null);
setConfirming(null);
setNotice(outcome.status === API_OUTCOME.Ok ? success : refusal);
```

The reason is not batching. React 18 already batches those, so nothing renders twice and no
profiler shows the difference. The reason is that **a reducer branch has to name the whole next
state, and separate setters never ask what the fields you did not write should be.** Both live
examples were carrying a stale field nobody had decided on, and both surfaced the moment the
transitions were written out:

- S-16 kept the previous action's success notice above a removal in flight, and A-01 cleared its refusal in two handlers and nowhere else, its *why* implicit until the event was named `SUBMITTED`.

**Two remedies, and picking the wrong one is its own mess.** Ask whether the values can ever be
true at once:

- **Mutually exclusive → one value, a discriminated union.** `sent` and `failure` on an invite form
  cannot both hold; as two `useState`s the impossible pair is representable and every reader has to
  know not to write it. One `useState<Outcome | null>` over `{ kind: 'sent' … } | { kind: 'failed'
  … }` makes it unrepresentable, and a reducer here would be ceremony over a value that has no
  transitions worth naming.
- **Several fields moving on several named events → `useReducer`.** S-16's screen state is three
  fields and four events, and no two of them collapse: a row can be pending while a dialogue is open
  and a notice is showing.

Three properties follow from the reducer form, and the third is the one that compounds:

- **Events are named for what happened, never for the field they write.** `ACTION_SETTLED`, not
  `SET_NOTICE`. A setter-shaped action type is the `useState`s again wearing a reducer's clothes,
  and it re-scatters the decision it was meant to gather. The action type is a closed vocabulary
  like any other — an `as const` with the union derived, per the rule above.
- **`dispatch` is stable by React's own guarantee**, so a `useCallback` around it needs no
  dependency list. With `reactCompiler` off (AD-9), that is a real saving rather than a tidiness
  one: it is a list that cannot fall behind its body.
- **The reducer is a pure function and belongs in its own module**, beside the feature rather than
  inside the component — which makes every transition a unit spec, including the ones a browser
  journey cannot reach without contriving the timing (`access-state.ts` and its spec are the
  worked example).

**Where a single `useState` is still right:** one value that nothing else moves with it — a
disclosure's open flag, a copy-to-clipboard confirmation, an input's own draft. The rule is about
values that share a lifetime, not about counting hooks. A screen with three genuinely independent
booleans is three `useState`s and should stay that way; forcing them into one reducer would invent
a state machine nothing in the product corresponds to.

### One idea per file, one kind per folder

**Added 11 Sep 2026** (project owner, task 132: *this is the way I expect the code to be written across api, web and admin*), stated from S-05's route file and `features/organization/` as tasks 115 … 129 reshaped them (`apps/web/CLAUDE.md` keeps that worked example). **The rules are two skills, not this file**, at the owner's direction: a skill is loaded and read against the diff, a paragraph here is recalled.

- **`one-idea-per-file`** — twelve rules in five categories (`shell-`, `section-`, `file-`,
  `pure-`, `reason-`): the entry file is a shell, the section reads and the parts render, one idea
  per file, pure logic out with a spec, every file carries its reason and states nothing it cannot
  measure. Binds `apps/api`, `apps/web`, `apps/admin` and `packages/ui`.
- **`one-kind-per-folder`** — twelve rules in five categories (`folder-`, `screen-`, `components-`,
  `shared-`, `move-`): files or folders never both, per-screen split with three kinds, `components/`
  mirrors the route's `return`, `shared/` on one admission test, names keep their prefix, the
  invariant has a failing state. Binds `apps/web` and `apps/admin`, in **every directory under
  `src/`**.

**Two decisions scope them** (owner, on task 132's four questions). The folder rules hold in every
directory under `src/`, with framework-dictated layouts the one class exempt. And *"the api's
structure is good; when I was talking about folders I was referring to web and admin"* — so
`apps/api/CLAUDE.md`'s "Module anatomy" stands, and the api loads the file skill alone, where one
*behaviour* per file is the reading and a vocabulary — an errors file, a DTO file — stays whole. One
consequence, stated rather than left implicit: *"a domain serving one screen stays flat"* keeps its
per-screen half and loses its folder half — a single-screen root holds `components/ · tools/ ·
actions/` directly.

`features/organization/` is the one tree that meets both skills, and it is the worked example
`apps/web/CLAUDE.md` keeps with its numbers. Each app's "Before you call it done" says which skill
to load.

<!-- graphify-rules-start (managed by `graphify init`) -->
## Use Graphify before grep

This repository is indexed by Graphify: a code graph over its call, dependency, and test structure, exposed through a connected Graphify MCP server. Before reaching for grep or reading files, use the Graphify tools your MCP client lists (their exact names and descriptions are in the server's tool list) for what the graph knows and a text search does not:

- find where a symbol, function, or class is defined (instead of grepping for it)
- understand how something works, or where a behavior is handled
- find who calls a function, or what it calls
- see what a change affects (its blast radius) and which tests cover it
- map a file's dependencies and dependents

Fall back to grep or file reads only for what the graph does not model: literal string or comment matches, non-indexed files, or reading a file you have already located. If no Graphify tools are listed, check the MCP server connection.
<!-- graphify-rules-end -->

## Looking things up

When you need documentation for anything external — a library, framework, CLI, ORM,
database, or hosted service — covering API syntax, configuration, version-specific
behaviour, or migration steps, **use Context7 first**:

1. `mcp__plugin_context7_context7__resolve-library-id` to get the library ID.
2. `mcp__plugin_context7_context7__query-docs` with that ID and a specific,
   single-concept question.

Use it even when you think you know the answer, and even for tools you know well.
Training data lags, and this project pins exact versions (architecture.md §12) that
are reviewed and moved on a quarterly cycle (NFR-12) — so the pinned version is
routinely newer than anything remembered, and majors here have changed APIs. Check
the pin before asking, and put it in the question.

**Fall back to `WebSearch` only when Context7 has no useful answer** — an unindexed
or internal library, a specific error message, a recent CVE or advisory, or anything
that is not library reference material: regulatory, standards and provider behaviour
(EFRAG, e-Factura, national fiscal rules) belongs in the docs set or on the web,
never in Context7.
