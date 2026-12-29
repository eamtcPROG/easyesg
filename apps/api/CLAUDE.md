# apps/api — working notes

Scoped to this package. The root `CLAUDE.md` still governs — the doc set and its precedence, the
open-question protocol, version pinning, SOLID and clean-architecture rules, the timestamp and
user-facing-text conventions. This file carries only what you need in your hands while editing
**here**: the shape that exists on disk, and the traps that shape has.

`docs/architecture.md` is authoritative for every decision below. Cite it; do not re-derive it.

## Current state

Live: identity, organization and the reporting core (tasks 19 … 36, 89, 91, 130, 131); the notification core (49) — its store since 50.1.1, each notice recorded once and each delivery a row per recipient and channel, each recipient's centre since 50.1.2, cancellation since 50.1.3, every notice the platform sends on the record since 50.1.4, its first producer through `raise()` since 50.3 (UC-175's reminder), and each person's preferences, honoured at dispatch, with FR-169's one-click unsubscribe since task 52, and NFR-106's raise-to-dispatch histogram per channel since 202.1, served by the worker alone on `METRICS_PORT` (`infrastructure/observability/`, the first instrument); the calculator (37 … 39); validation's rule set, run, findings and roll-up over `@easyesg/validation`'s interpreter (41), with NFR-87's version-pinned suite over both (201); FR-164's and FR-165's notices on the worker's first scheduled job (51.2), and the cookie banner's answers purged by its second (223), the notices NFR-109's retention has run out on by its fourth (163), and the accounts OQ-52's seven days have run out on by its fifth (200), and S-32's searches past twelve months by its sixth (232), and advisor relationships past their last day by its seventh (116), which since task 121 also announces each grant at its lead times, and the append-only stores' partitions made a quarter ahead and the expired ones cut by its eighth (262); the PDF export's job on the worker, printed by the renderer service, stored and recorded (44), and the Excel export's beside it, written into the EFRAG template the report pins through a map per template version (46); an export's request, history, file and the filed mark (47); the change trail's three reads, every entry worded (84); and the help centre's published content and the request to support (76, 77). What is not live is the last bullet of "Live, by area". `docs/archived_tasks.md` says what each closed task shipped and `docs/task.md` what each remaining one must, `docs/build-log.md` what it cost, and `architecture.md` §12.5.6 holds the decisions. What follows is what a reader needs in hand: the foundation's guarantees, the live slices' shape, and the traps each one left — grouped by area rather than by the task that built it.

### The foundation, and what each piece guarantees

- **The request pipeline**: the response envelope, the problem+json filter, `TenantTransactionGuard`
  binding `app.current_org` / `app.current_user` transaction-locally, commit in
  `TransactionInterceptor` and rollback in `ProblemDetailsFilter`, the `DataSource`s registered —
  "The request pipeline" below.
- **The port surface** in `contracts/`, OpenAPI emission diffed by `pnpm openapi:check`, and message
  resolution (`app/messages/`) — locale negotiation plus catalogue lookup over `packages/i18n`'s
  committed catalogues (OQ-43); the api resolves wording because the worker has no client.
- **The migration runner**: §7.1's schemas — five from the baseline, `notification` since task
  50.1.1 — plus `btree_gist`, `core.organization` as the tenant root, applying and reverting
  cleanly from an empty database, with 21 §7 invariants each proving its own rule bites (82 cases),
  asserted by `migrations:check`.
- **RLS `ENABLED` and `FORCED`** from `core.organization` down, proven isolated as both `esg_app`
  and the owning role, with a test that drops `FORCE` in a rolled-back transaction and watches
  isolation collapse.
- **The append-only substrate**: `audit.enforce_append_only(regclass)`; `audit.system_audit_log`
  partitioned, privilege-denied to the application and trigger-guarded against the owner;
  `core.field_change` per-field audit written only by a `SECURITY DEFINER` trigger — the application
  can read its trail and holds no privilege to author, alter or erase one.
- **The outbox**: `audit.outbox_event` and its worker dispatcher onto BullMQ; `MODE=worker` boots,
  polls and dispatches; `OutboxConsumer` is the queue's single `@Processor`, routing by job name to
  whatever claimed it with `@HandlesJob`.
- **The configuration store**: one generic versioned store with a `WITHOUT OVERLAPS` schedule and a
  ≤5 s replica poll, seeded from `config/seed`; it publishes, reverts and propagates by version poll.
- **Secrets at rest**: `SecretCipher` — AES-256-GCM under HKDF from its own `SECRET_ENCRYPTION_KEY`,
  sealed as `v<n>.<base64url>` — applied at the persistence boundary, with the
  `identity.encrypted_secret` domain making plaintext unrepresentable ("Adding a column that holds
  a secret" below).

### Live, by area

- **Identity** (`modules/identity/*` and `platform/admin`; tasks 19 … 28, 130, 131): accounts and
  verification (`POST /auth/{register,verify-email,verification-email}`, Argon2id behind a port,
  `EmailPort` with a logging adapter); sessions and sign-in (`POST/DELETE /auth/session`,
  `POST /auth/session/refresh` — AD-12 as shipped: an HS256 JWT carrying `sub` = session id and
  nothing else, opaque refresh rows rotated by conditional consume with a 30 s race grace and
  reuse-revocation, 7 d idle / 30 d absolute computed at the point of use, OQ-35 — and since task 281 a token another
  request spent inside those 30 s is answered `renewed_elsewhere`, an access token and no refresh token, the idle clock
  counted from the spending, §12.5.6's task-281 row), password reset,
  §12.5.6's throttle and lockout; the admin realm (`POST /auth/admin/session/challenge` →
  `POST/GET/DELETE /auth/admin/session`, mandatory TOTP over `otpauth`, the `admin:provision` CLI; since task 277 a request
  that crosses another's renewal is answered as the live session inside the 30 s, with nothing issued) and A-02's organization register (`GET /admin/organizations`, 67.3) with its record's people — `GET /admin/organizations/{id}/members` and `POST …/members/{accountId}/phone-disclosure`, one phone at a time, each an `@AuditAction` row naming the person (167), and its entities — `GET /admin/organizations/{id}/entities`, each with its IDNO (175); A-08's accounts, invitations and system audit log (`/admin/accounts`, `/admin/invitations`, `GET /admin/audit-log`) and A-20's acceptance (`POST /auth/admin/invitation/{preview,enrolment,acceptance}`), with `AuditInterceptor` (67.4); A-19's own credentials (`GET /admin/credentials`, `POST /admin/credentials/{password,totp/enrolment,totp/confirmation,recovery-codes}`) and the recovery sign-in (`POST /auth/admin/session/recovery`) (144); support access (`GET/POST /admin/support-access`, `POST /admin/organizations/{id}/support-access/{requestId}/end` with its three report reads, `GET /support-access`, `POST /support-access/{requestId}/{grant,decline,end}`) and one register row by id (`GET /admin/organizations/{id}`) (67.9); A-18's identity providers (`GET /admin/identity-providers`, `POST /admin/identity-providers/{provider}/{configuration,enablement,disablement}`) (67.11); A-17's notification categories (`GET /admin/notification-categories`, `POST /admin/notification-categories/{category}/{preview,publication,reversion}`) (67.10); A-21's platform operator (`GET /admin/legal-controller`, `POST /admin/legal-controller/publication`), the `legal_controller` artefact `platform/legal` owns, with its public read `GET /legal/controller` — `@Public()`'s fourth kind (75); the cookie banner's answer (`POST /legal/cookie-choices`, `@AdmitsVisitor`'s one route), `identity.cookie_choice` one row per answer, naming the account when a session came, purged after twelve months by the worker's `legal.cookie_choice_purge` (223);
  social sign-in (`POST /auth/social/{provider}/{challenge,session}`, `GET /auth/social/providers`), and the
  setup a provider registration completes (`GET /account/setup`, `POST /account/setup/{password,profile}`,
  `POST /auth/account-setup/password`) (155);
  the browser that registered signed in once the address is confirmed (`POST /auth/session/registration`), on a 24-hour
  grant the registration answers — a third `purpose` of `identity.password_reset_token`, so what retires a reset link
  retires it, a password change included (308);
  the factor step's answer saying which kind of code earned the session, and S-05's *not now* on the prompt to enrol
  (`POST /account/totp/prompt-dismissal`, `identity.account.enrolment_prompt_dismissed_at`, cleared by turning the
  factor off) (190);
  the acceptance of the terms and the privacy notice — recorded by registration with the versions it presented, read and
  given on S-43 (`GET`/`POST /account/legal-acceptance`), `identity.legal_acceptance` one row per document accepted
  (195);
  AD-15's socket ticket (`POST /session/socket-ticket`, 147);
  opt-in TOTP and password change (27); the profile (`GET/PUT /account/profile`, 52.3) and beside it the appearance the signed-in screens are drawn in (`PUT /account/appearance`, 288 — its own write, so S-27's save cannot undo it; read from the session's account block); memberships and roles (`GET/PATCH/DELETE /members`,
  `GET /memberships`), and choosing among them (`PUT /session/organization`, 83.1); invitations and acceptance (`GET/POST /invitations`,
  `POST /invitations/{id}/email`, `DELETE /invitations/{id}`,
  `POST /invitations/{preview,acceptance}`); and S-16's union read model (`GET /access`, 131).
- **Organization** (`core/organization`, `core/entity`; task 29): organizations and reporting
  entities, with the country's legal forms and NACE classifier as configuration artefacts. **Since task 297 the
  classifier has revisions** (§12.5.6's task-297 row): `nace_code` is scoped `md.<revision>`, `nace_adoption` says which is
  in force at Chișinău's day, `nace_correspondence` what an old code became, all three read through
  `OrganizationVocabulary`. **A stored code carries its revision** (`2:10.71`), which a `CHECK` on
  `core.reporting_entity.nace_codes` requires, so SQL that writes one writes the prefix; a snapshot or a trail row made
  before it holds a bare code, read as Rev. 2's by `naceCodeOf` with `RECORDED_WITHOUT_REVISION`. A save admits a code
  of the revision in force or one the record already holds, and `activitiesToReview` counts the others. **The date is
  real**: a suite whose codes must be admitted on either side of 1 January 2027 uses codes both revisions hold, and one
  that needs a revision in force publishes it and reverts, alone (`test/activity-revision.e2e-spec.ts`). **Since task 175 the
  IDNO and LEI are each entity's** (`core.reporting_entity`), and `POST /organizations` writes the organization's
  first entity, named after it, in the founding transaction (§12.5.6's task-175 row). **Since task 215 a subsidiary's
  two are judged by the same function**, `admitIdentifiers` in `ManageReportingEntity`, under refusals naming the
  subsidiary — the request DTO bounds their length and judges nothing else (§12.5.6's task-215 row).
- **Reporting core** (`platform/taxonomy`, `core/period`, `core/disclosure`, `core/comparatives`;
  tasks 31, 33, 34, 45, 89, 91): the taxonomy registry (`TAXONOMY_REGISTRY` over three `config/seed`
  artefacts per registered version) and its typed facade in `packages/vsme`; since task 45.3 the template registry
  (`DIGITAL_TEMPLATE_REGISTRY`), which resolves a report's `templateVersion` — EFRAG's release identifier, `1.3.0` — to
  the binary under `config/efrag/<version>/` by a `vsme_digital_template` registration, checking its digest, and answers
  no template for a pin it does not pair with its taxonomy; reporting periods
  (`GET/POST /periods`, `GET/PATCH /periods/{id}`) with the lock
  (`POST /periods/{id}/{lock,reopening}`, `GET /periods/{id}/reopenings`); the report
  (`GET/POST /reports`, `GET/PATCH /reports/{id}`, and since task 192 `DELETE /reports/{id}`) carrying its pinned taxonomy; the disclosure
  store and the wizard's step read with applicability, derivations, template defaults and omissions;
  since task 275.4 the two lists, `GET /reports` and `GET /periods`, naming the module each report opens at
  (`resumeModule`) by `ReadWizardStep.resumeModules` — one read of every listed report's answers,
  `DISCLOSURE_VALUE_STORE.answersOf`, whose rows are a `StoredAnswer`: no join, no person, the time as milliseconds,
  because parsing a whole row was three quarters of the cost. A list that needs something of every answer reads that,
  never `DisclosureValue` in bulk, and a single-report read does not carry the member (§12.5.6's task-275 row (4));
  and `GET /reports/{id}/prior-period` (34.3).
  **Since task 312 a report may open its year** (§12.5.6's task-312 row): `POST /reports` takes `reportingPeriodId` or
  `periodToOpen`, exactly one (`@AloneOf`, `app/decorators/`), and the second is `OpenReportingPeriod` itself, run on the
  request's transaction before the report is written, so a refusal of either half leaves neither. **The route admits an
  editor and the role is judged again beneath it** where a year is named, 403 `insufficient-role`. A rule about opening a
  period belongs in that use case and nowhere in the report's. `GET /periods/versions?startsOn=` answers `pinFor()`'s pair
  for a day, every member's — a reading for the screen, never sent back.
  **Since task 314 it may bring what its entity's record lacks** (§12.5.6's task-314 row): `entityDetails` on the same
  request, saved by `ManageReportingEntity.fill` before the year is opened, since an entity is held before its
  periods. It fills and never replaces, and is the Organization Administrator's alone, judged beside the year's. A
  rule about an entity's field belongs in that use case, and a detail added here is a field picked from its edit's DTO.
- **Location** (`core/location`; task 292; §12.5.6's task-292 row): `POST /addresses/search`, `GET /map` and
  `GET /map/tiles/{z}/{x}/{y}`, for whoever may write a report, over two ports whose adapters are the only readers of
  Photon and of the map file (`ADDRESS_SEARCH`, `MAP_TILES`; `ADDRESS_SEARCH_URL`, `MAP_FILE`). **It stores nothing**: an
  address chosen is written by the browser as five ordinary answers. **Unset or unreachable is 503 with a type of its
  own**, never a boot failure and never an empty list, which would read as *no such address*. Three things to know before
  touching it. **What was typed goes in a body** and in no log line (NFR-30). **The order is this module's**
  (`domain/address-order.ts`), Photon being asked for more than is shown: the town typed first, then the number. And
  **`domain/russian-names.ts` is generated** by `infra/compose/geo/russian-names.mjs` from the full address files, so a
  name is corrected by regenerating it, or in OpenStreetMap, never by hand.
- **Calculator** (`core/calculator`; task 37): emission factor sets as configuration — `emission_factor_set`, one
  effective-dated artefact per country, seeded for `md` — and `FACTOR_SETS`, which answers the set in force for a
  reporting period's **start** and, by its pin `(country, revision)`, the set a run used after it has moved on
  (§12.5.6's task-37 row). Since task 38.1, a report's invoice lines (`GET /reports/{id}/calculator/sources`,
  `PUT`/`DELETE …/sources/{sourceId}`, under an id the client chooses) and the runs that retain them
  (`POST /reports/{id}/calculator/runs`): `core.calc_source` is the editable working set, and `core.calc_run` with
  `core.calc_input` is each run's own copy of every line plus its factor-set pin, immutable by grant (§12.5.6's
  task-38.1 row). Scope 1 (`domain/scope-1.ts`, 38.2) and location-based Scope 2 (`domain/scope-2-location-based.ts`,
  38.3) are computed over `scope-total.ts` exactly — decimal strings as scaled `bigint`s (`contracts/types/decimal.ts`),
  never floats — and `null` rather than zero where no line of the scope was measured (§12.5.6's task-38.2 row). **Since
  38.4 a run stores its results (`core.calc_result`) and writes them into B3** through `core/disclosure`'s
  `CALCULATED_FIGURES` port, where B3's total and GHG intensity are derivations over them; `GET …/calculator/runs/{id}`
  replays a run against its own pinned set and answers `reproduces` (NFR-19). **UC-34 is built**: a B3 scope replaced
  with a reason or explained (`…/calculator/figures/{element}/override`, `…/explanation`), and one line's tonnes
  replaced with a reason (the line's `overrideTonnes`). **The ordinary disclosure write refuses a computed or overridden
  figure** — an upsert guarded in its `WHERE` — so typing over one is the override route or nothing (§12.5.6's
  task-38.4 row). **Since task 39.1 S-09 opens on `GET /reports/{id}/calculator`** — the set in force's sources and
  units, the B1 sites named by the wizard's own B1 step (`CALC_SITE_NAMES` over `WizardService`), the monthly form's
  months — and a line may carry **twelve month figures** (`core.calc_source.monthly_quantities`), whose exact sum the
  use case writes as the quantity and `calc_source_months_total` holds equal, offered only on a period of twelve whole
  calendar months (§12.5.6's task-39 row (1)). **Since 39.2 the read also answers what the lines come to** against the
  set in force (`domain/working-results.ts` — the run's own arithmetic, nothing retained, a line the set no longer covers
  named rather than thrown on), the latest run with its pinned set's label, and the places every surface rounds a figure
  to (`PRESENTATION_PRECISION`, `platform/localization`, over the `presentation_precision` artefact, which fails open to
  the exact figure). **Since 39.3 S-07 reads `GET /reports/{id}/calculator/figures`** — the latest run's stored result
  per scope, its own read rather than S-09's, so an overridden B3 scope is shown beside the figure it superseded (UX-43)
  — and the wizard's step read carries those places as `precision`, which S-07 rounds a computed or derived figure to
  (§12.5.6's task-39 row (7)). **Since 39.4 an override names its person** (§12.5.6's task-39 row (3)):
  `report_disclosure_value.overridden_by` and `calc_source.override_by`, copied into `calc_input` by a run, are written
  by a `BEFORE` trigger from `app.current_user` and withheld from `esg_app`, so no request can name someone else — a line
  written again with its override unchanged keeps its person — and every reading statement joins `identity.account` to
  name them by UX-137's `displayName` (`persistence/core/overriding-person.ts`), an erased account reading as no name.
  **The run tables carry no `UPDATE` or `DELETE` policy, so under
  forced row security even their owner's `DELETE` matches nothing and says nothing** — a suite's cleanup lifts `FORCE`
  inside its transaction (`test/calculator.e2e-spec.ts`), and a report a run rests on cannot be deleted at all (OQ-20).
  **Since task 37.4 a factor set is validated at publication**: `ConfigurationPublisher` asks a kind's rule
  (`infrastructure/configuration/configuration-kind-rules.ts`) before it writes, and refuses a set the reader would
  reject or read with a source dropped (`ConfigurationPayloadRefusedError`) — the seed loader included, which registers
  `tsconfig-paths` for it. **Since 37.3 a replaced set is announced and noticed**: a publication over an occupied window or
  a revert writes `calculator.factor_set_replaced` on its own transaction, and the worker's `FactorSetReplacedHandler`
  raises FR-166's report-update notice (`reporting.report_update`) in each organization whose open report's latest run
  used the set leaving, to its editors and administrator, and withdraws the entering set's own — **the first producer on
  the worker**, one organization at a time through `TENANT_WORK` (`contracts/tenant-work.port.ts`) (§12.5.6's
  task-37.3/37.4 row).
- **Export** (`core/export`, `infrastructure/adapters/{document,workbook}`; tasks 43, 44, 46): UC-41's preview,
  `GET /reports/{id}/preview?locale=`, the report as its document — cover, contents, omissions and findings, a page per
  module the scope asks, provenance — answered as `text/html` through a `StreamableFile`, unenveloped, to an editor or
  the OA. `PreviewReport` reads what the screens read (the wizard's step in the document's language, the evaluation
  scope, the prior period, the latest calculator run, the last validation run), `domain/report-document.ts` decides what
  prints, and `REPORT_DOCUMENT_RENDERER` renders it — **the one place this app writes JSX**: React templates rendered to
  static markup, the stylesheet plain CSS copied by `nest-cli.json`'s assets, the fonts embedded, the words
  `core.export.document.*` (§12.5.6's task-43 row, which closed OQ-38). **Since task 44 its second half, on the
  worker**: `ComposeReportDocument` is the one composition both modes register — the preview renders it, and the PDF
  export's job (`PdfExportRequestedHandler` → `ProducePdfExport`) composes it in the export's own language with the
  file's own facts (who asked, when), renders the same markup, prints it on the renderer service (`PDF_RENDERER`,
  `apps/renderer`) as a tagged PDF/A-2a and PDF/UA-1 file, stores it (`OBJECT_STORAGE`, S3-compatible) and settles
  the export's record, `core.export_artifact` (§12.5.6's task-44 row). The job runs on a queue of its own,
  `easyesg-export`, with a retry of its own — three attempts, the last recording the failure — and nothing renders in
  the request tier. **Since task 46 the Excel export's job beside it** (`XlsxExportRequestedHandler` →
  `ProduceXlsxExport`), on the same queue with the same retry: `ReadReportContents` is the one read both files compose
  from, `ComposeReportWorkbook` assembles the template's cells and notes (`domain/report-workbook.ts`) by the template's
  map — `vsme_digital_template_map`, read with the registration by `DIGITAL_TEMPLATE_REGISTRY` — and
  `REPORT_WORKBOOK_WRITER` (`infrastructure/adapters/workbook`) patches the binary through `@easyesg/xlsx-patch`, words
  the notes in the export's language and names the platform as the file's writer (§12.5.6's task-46 row). One attempt's
  shape — compose, produce, store, settle, the failure on the last attempt — is `runExportAttempt`, shared by both.
  **Since task 47 S-11's api** (`ExportsController`, `ReportFilingController`; §12.5.6's task-47 row): the request
  (`POST /reports/{id}/exports`), which runs validation, keeps the run, and refuses unresolved findings with them listed
  until acknowledged; the history (`GET /reports/{id}/exports`, filtered by format, language, version and status); one
  export and its file (`GET /exports/{id}`, `…/file`, streamed byte for byte); the dialogue's languages with their labels'
  standing; the completion notice (`reporting.export_finished`) to the person who asked, past 30 s; and the filed mark
  (`PUT`/`DELETE /reports/{id}/filing`), its own columns on `core.report`.
- **Trace** (`core/trace`; task 84): UC-47's three reads of `core.field_change` — `GET /organization/history`, the
  Organization Administrator's as `GET /organization` is, and `GET /entities/{id}/history` and
  `GET /reports/{id}/values/{elementKey}/history`, an editor's too — each a page, newest first, and the count each
  stored field's footer states, which `core/disclosure`'s step read reaches through `FIELD_CHANGE_COUNTS`
  (`contracts/field-change-counts.port.ts`, because the trace reads the disclosure's vocabulary and an import back would
  close a cycle). **An entry is one statement**: `entriesOf` (`domain/trail-entries.ts`) cuts a record's rows by their
  transaction's instant in microseconds and their actor, rebuilds the record's image row by row, and keeps a statement
  only where a registered field moved — the count is the same function's length. **The registry is the whole of what
  S-12 can say** (`domain/history-subjects.ts`): each subject's fields, the columns each reads and how — a column added
  to an audited table reaches the panel only by being registered there, and `history-wording.spec.ts` holds every
  field's name and every seeded vocabulary member worded in every locale. **The api words every value** in the reader's
  language (`providers/change-words.factory.ts`): a disclosure answer through the export's own `documentWords`, so it
  reads as the document prints it; a closed vocabulary from the shared catalogue's `vocabulary` namespace, which
  `apps/web` reads too; an activity code with the classifier's label (§12.5.6's task-84 row).
- **Content** (`platform/content`, with FR-64's queue in `platform/localization`; task 76): FR-61's published content,
  read with no session — `GET /content/help/topics`, `GET /content/help/articles`, `GET /content/help/articles/{key}` and
  `GET /content/plans`, each in the language `?locale=` asks for — over three store kinds, `help_topic`, `help_article` and
  `plan_copy`, one slot per item with a block per locale, Romanian required. **Each kind's reader is its publication rule
  too** (`configuration-kind-rules.ts`), so what the store admits is what the read reads, and `RevisionReadings` reads each
  revision once. A locale an item lacks is served in Romanian with no marker and reported through
  `CONTENT_FALLBACK_REPORTER`; the queue, `config.content_fallback`, gathers in the process and writes every five seconds,
  and `ContentTranslationWatch` clears what is translated whenever the store's version moves — so **a suite calls the
  queue's `write()` and the watch's `settleIfMoved()`** rather than waiting out either (§12.5.6's task-76 row). **Since task 229
  an article may name its modules, a taxonomy version and that version's fields**, judged at publication against the
  committed catalogues (`domain/release-labelling.ts`, so the seed loader needs no container), and the read serves each
  field's label, `readingMinutes` and `publishedAt` — the latter from the store's cache, which now carries each version's
  `published_at` (§12.5.6's task-229 row). **Since task 230 a reading is counted**, `POST /content/help/articles/{key}/readings` — `@Public()`, 204, 404 for an
  article not in force — into `config.help_reading`, one row per article and Chișinău day naming no reader, kept with no
  limit (`esg_app` holds no `DELETE`); `HelpReadings` gathers and writes every five seconds like the fallback queue, so **a
  suite calls its `write()`**, and `GET /content/help/most-read` ranks the five read most over thirty days, ties in the
  library's order (§12.5.6's task-230 row). **Since task 231 a vote is counted in its own request**,
  `POST /content/help/articles/{key}/votes` — `@Public()`, 200 with the month's counts, 404 for an article not in force —
  into `config.help_vote`, one row per article and calendar month in Chișinău with a yes and a no count, kept with no
  limit; `GET …/votes` reads the month, and both serve the counts as `null` until the month has twenty votes
  (`HELP_VOTES_SHOWN_FROM`, §12.5.6's task-231 row). **Since task 232 a search is recorded in its own request**,
  `POST /content/help/searches` and `POST /content/help/unanswered` — `@Public()`, 204 — into `config.help_search`, one
  row per search naming no reader, **its words folded here** by `@easyesg/i18n`'s `searchFolded`, whatever the caller
  sent; `GET /content/help/searches/chosen` serves the labels an operator chose. A-23's three routes are the realm's,
  `AdminHelpSearchesController` calling `HelpSearchConsoleService`, which the module exports: `GET /admin/help-searches`
  under `content.edit`, a chip chosen and removed under `content.publish` into `config.help_search_chip`, five a
  language under an advisory lock on it. **The content module has a worker half since**: the nightly
  `content.help_search_purge` (05:00 Chișinău) deletes searches past twelve months as `esg_worker`, the only role
  holding `DELETE` there (§12.5.6's task-232 row).
- **Support** (`platform/support`; tasks 77, 227): UC-182's request, `POST /support/requests` — `@AdmitsVisitor`'s second
  route — recorded in `identity.support_request` under a reference, `SR-` and six digits from its own sequence, with its
  mail queued on the same transaction (`support.request_received`). The worker hands that mail to `NOTIFICATION_DELIVERY`
  addressed to the `support_channel` artefact's mailbox, in Romanian, its Reply-To the reader's address — `replyTo` on
  `EmailMessage`, the port's third provider-neutral addition. **A member is named from the account and the bound
  organization, whatever the body says**; a visitor gives a name and an address. One window per sender, the account or
  the lowercased address, 5 per 15 min through `admitAuthAttempt`. The channel fails closed, 503
  `support-channel-unavailable`, and the worker's `support.request_purge` (03:30 Chișinău) deletes requests past 24
  months. **`SUPPORT_TICKETS` is what support access reads**: A-07's raise refuses a ticket reference naming no request on
  record, 422 `ticket-reference-unknown`, so a suite raising support access first records a request and cites its
  reference — `test/support-access.e2e-spec.ts` through the route, the browser suite through `recordSupportRequest`
  (§12.5.6's task-77 row). **Since task 227 the channel is read with no session**, `GET /support/channel` — `@Public()`'s
  fourth kind — answering the address the help centre names, or 503 `support-channel-unavailable` (§12.5.6's task-227
  row (4)). **Since task 228 with its promise** — working days, office hours, holidays and a reply-within, all on the
  artefact and refused at publication unless whole — and `replyExpectedBy`, computed at the read by
  `domain/expected-reply.ts` on Chișinău's wall clock and rounded up to the hour; `SUPPORT_CHANNEL_READER` stays the
  mailbox alone (§12.5.6's task-228 row). **Since task 233 the platform's status**, the `platform_status` artefact —
  a state, a message per language with Romanian whenever any, one maintenance window as epoch milliseconds — read whole
  or not at all (`domain/platform-status.ts`, the kind's rule too), served with no session by `GET /platform-status?locale=`,
  the message in the language asked or Romanian's and the window until it ends, or 503 `platform-status-unavailable`;
  A-24's two routes are the realm's, A-21's shape — `AdminPlatformStatusController` under `platform_status.publish`, the
  operations role's, its store reading `config.entry_*` and publishing with the revision read (§12.5.6's task-233 row).
  The wall clock the expected reply counts by is `@easyesg/i18n`'s `instantOfWallClock` since, which A-24 shares.
  **Since task 236 a request carries its context** (§12.5.6's task-236 row): a member's report — read through
  `REPORT_CONTEXTS` (`contracts/report-context.port.ts`), which `core/calculator` provides on the request's own tenant
  transaction, so another organization's report is 404 `not-found` and nothing is recorded — its entity, year, taxonomy
  version and factor set (`ReadReportFactorSet`, the latest run's pin else the set in force, served too as
  `GET /reports/{id}/factor-set`), the member's role, the interface's negotiated locale and the browser's summary, each
  kept as sent on `identity.support_request`; and **the sender is mailed a copy**, `platform.support_request_copy`,
  mandatory and an address notice, from its own outbox row (`support.request_copy`) on the same transaction, in the
  reply language, Reply-To the mailbox in force at the send. Both mails read one parameter set, `supportMailParams`, so
  what support reads and what the sender reads cannot differ. **Since task 237 a member's files** (§12.5.6's task-237 row): `POST /support/requests` reads multipart too (`FilesInterceptor`, memory storage, five files and 20 MB), judges each file by `@easyesg/validation`'s `support-attachment.ts`, stores it under `support-attachments/<uuid>` **before** recording — removing it again where the recording is refused or throws — and records `identity.support_attachment` *pending*, writing `support.attachments_received` in place of the two mails' events. The worker's `ScanSupportAttachmentsHandler` asks `MALWARE_SCANNER` (clamd over INSTREAM, `infrastructure/adapters/malware-scanner/`) for each file, writes a verdict only over *pending*, deletes every file not clean on every attempt, marks what is still unjudged on the last attempt *unchecked*, and then writes both mails' events once (`writeOutboxEventOnce`). Support's mail links each clean file by a seven-day HMAC token (`ATTACHMENT_LINKS`, `ATTACHMENT_SIGNING_KEY` — **both modes refuse to start without it**), sent through `secretParams`, which `NOTIFICATION_DELIVERY` sends and never records; `GET /support/attachments/{token}` — `@Public()`'s fifth kind, a signed link — streams it or answers 404 for anything else. **The worker needs `SCANNER_HOST`/`SCANNER_PORT` and the HTTP tier now `OBJECT_STORAGE_*` too**; the test stack's scanner loads the EICAR signature alone, so `test/support-attachments.e2e-spec.ts` builds EICAR at runtime rather than committing it. **Since task 239 a request has a status** (§12.5.6's task-239 row): `open`, `answered` or `closed` on `identity.support_request`, with `status_changed_at` and `first_answered_at` — the latter write-once by `identity.keep_first_answer`, and the three the only columns `esg_app` may update. A-22's two routes are the realm's, `AdminSupportRequestsController` calling `SupportRequestConsoleService`, which the module exports: `GET /admin/support-requests` (paged, `?status`) and `POST /admin/support-requests/{id}/status`, audited as `admin.support_request.marked`, under `support_requests.manage`, the support role's — a mark to the status held is 409 and the mark runs `SELECT … FOR UPDATE` first. `GET /account/support-requests`, `@RequiresAccount()`, lists the account's own, newest first, fifty with the total, each titled by `domain/request-title.ts`; and `GET /support/channel` serves `medianReplyWorkingMinutes`, `domain/median-reply.ts` over `domain/working-minutes.ts` — the promise's calendar counted between two instants — for requests first answered since Chișinău's 29th day back, `null` below five. **A suite that marks a request owns the median's window**: `test/support-request-status.e2e-spec.ts` backdates its requests as the owner in one statement each, since a second write to `first_answered_at` is refused. **Since task 196 the record of a data-subject request** (§12.5.6's task-196 row): `GET`/`POST /admin/data-subject-requests`, the realm's `AdminDataSubjectRequestsController` calling `DataSubjectRequestConsoleService`, which the module exports, under `data_subject_requests.manage`, the support role's. `audit.data_subject_request` is one append-only row per record — the ticket's reference, the kind, the arrival copied from the ticket as Chișinău's day, the day it was carried out, the categories acted on and those an erasure kept — naming neither who asked nor who recorded it, which the system audit log says. **A correction is a new row naming the one it replaces** (`corrects`), and one standing record per ticket and kind, with one correction per record, is judged under one transaction-scoped advisory lock on the store, since a unique index on a partitioned table must include `recorded_at`. The database holds the lists' rules and the dates' order as `CHECK`s. **A record cannot be deleted, by the owner either**, so a suite keys its records by fresh tickets and leaves them in the test stack. **Since task 197 the erasure** (§12.5.6's task-197 row): `GET /admin/data-subject-requests/erasures/{reference}` answers the plan and `POST /admin/data-subject-requests/erasures` carries it out and answers the record, one transaction for both. **An `active` account is deleted by `identity.erase_requester(ticket)` and by nothing else**: it takes the ticket's reference alone, finds the person itself, and answers the organizations that hold it back instead of erasing. `esg_app`'s own `DELETE` on `identity.account` is registration's reclaim of a lapsed one, and would leave a person's deliveries, preferences, invitations and queue rows behind. It is the owner's, and the tenant tables force row security on their owner, so it reaches rows through policies `TO esg_migrator` that hold only while `app.erasing_address` is bound. What is kept is read by `RequesterHoldingsRepository` through `AdminReadOnly`, one `EXISTS` per store. **A new column that names a person — an account id, an address — owes `test/requester-erasure.e2e-spec.ts` a decision**: its last test lists every such column in the schema as erased or kept and fails on one it does not know; a kept one also needs its arm in the repository's `KEPT`, and an erased one with no foreign key to the account its `DELETE` in the function. The worker removes the finished jobs the erased outbox rows became (`ForgetErasedJobsHandler`, `QUEUED_JOBS`, worker mode only), since BullMQ keeps a payload as long as it keeps the job. **Since task 198 the export of a member's data** (§12.5.6's task-198 row): `POST /admin/data-subject-requests/exports` answers the ticket's sender's profile, memberships and changes as a file kept nowhere, and writes the request's `portability` record the first time, none after. Who the ticket is about is one function, `requesterSubject`, the erasure's plan and the export both read through. **A change leaves as its moment, its organization, the kind of thing and added, changed or removed** — never a value, a field or an id, which are the organization's (D-5), so nothing more may be selected in `MemberDataRepository`. **A table given the capture trigger owes `domain/changed-record.ts` a kind**, worded in the three shared catalogues: `test/member-export.e2e-spec.ts` fails on a captured table the map does not name. Its instants are ISO 8601 text, the file's own format and the one exception to the wire's epoch integers.
- **The help centre's downloads** (`platform/content`; task 234): the `help_download` artefact — not one of A-03's
  kinds — per locale a title, a format, a PDF's pages and a committed file in `config/downloads/` by name and digest,
  read whole or not at all and refused at publication where the file's digest differs (`domain/help-download.ts`).
  `config:seed` stores each file under `help-downloads/<sha256>` first, so it now needs `OBJECT_STORAGE_*`
  (`store-seed-downloads.ts`, `ObjectPresence`'s HEAD). `GET /content/help/downloads?locale=` lists them and
  `GET /content/help/downloads/{key}/file?locale=` streams one unenveloped, `@Public()`'s fourth kind, its digest
  checked at the read and its `ETag` (§12.5.6's task-234 row). `tools/write-help-downloads.mjs` writes the two PDFs and
  their artefacts. **The energy worksheet is derived since task 266** (§12.5.6's task-266 row): `KeepWorksheetInStep`
  writes it in each language from the latest window of Moldova's set (`LATEST_FACTOR_SETS`, the calculator's, read from
  `config.entry_*`), stores each file by digest and publishes the slot — its blocks naming no `file` — against the
  revision read, only where the payload differs. `config:seed` runs it after the loader, whose own publications pass
  `announcesChange: false`; the worker runs it from `FactorSetChangedHandler` on `calculator.factor_set_changed`, which
  the publisher writes for every publication, window opened and revert of a factor set (a kind rule's `changed`).
  **So a suite publishing a factor set leaves that row too**, which `deleteFactorSetReplacements` takes. **`esg_worker`
  may write the configuration store since, and a trigger refuses any kind but `help_download`** — another kind the
  worker must publish is a migration and a decision, never a grant. Its words are `platform.content.worksheet` and the
  shared `core.calculator.words`, read from the committed catalogues (`energy-worksheet-words.ts`), and the file is
  `@easyesg/xlsx-patch`'s `writeFormattedWorkbook`, the same set writing the same bytes.
  `test/energy-worksheet.e2e-spec.ts` is the worker by hand: it publishes on A-05, hands the outbox row to the handler
  over `esg_worker`, downloads, and reverts.
- **Help that knows the work** (task 235; §12.5.6's task-235 row): `identity.saved_help_article`, an account's saved
  articles with no organization and no row security, deleted with the account by the key's cascade; `GET`, `PUT` and
  `DELETE /account/saved-articles` under `@RequiresAccount()` (`platform/content`'s `SavedHelpArticles`), listing only
  articles in force and refusing to save one that is not; and `GET /reports/{id}/field-standings?elements=`, every
  member's, answering where each element asked stands on the step that presents it, read through `ReadWizardStep` once
  per module (`core/disclosure`'s `ReadFieldStandings`, `domain/field-standing.ts`).
- **Advisor** (`core/advisor`, with the organization's type in `core/organization`; task 116; §12.5.6's task-116 row):
  an organization records its type (`core.organization.type`, a key of the `organization_relationship_type` artefact,
  defaulting to `direct_sme`), and `POST /organizations` founds an `advisor` with no reporting entity, and the api refuses such an organization
  periods or entities. **A relationship is one row both sides read** — `core.org_relationship`, owned by the firm, its
  SELECT and UPDATE policies admitting either side and its INSERT and DELETE the firm's alone — carrying the six states
  (`RELATIONSHIP_STATE`), the client's entity scope, the expiry as a date with its zone, and the client's name copied
  onto it (row (9)); one open relationship per firm and client is `org_relationship_open_key`. **Since task 282 a trigger
  says which columns the client's side may change** (`core.guard_relationship_client_side`; §12.5.6's task-282 row (1)):
  its answer on a row that names it, the binding on a row still waiting — so **a column a client statement newly sets is
  added to the trigger's list in the same migration**, or the write is refused `42501`. **Since task 283 the owner's side
  is held too** (§12.5.6's task-283 row): it inserts a `pending` row carrying no answer, by its insert policy, and updates
  one only to `ended`, by `core.guard_relationship_owner_side` — so **a fixture bound to the firm or the monitor cannot
  write a grant**: it asks as the owner and answers as the client (`grantedRelationship`, `test/support/database.ts`), and
  a last day is backdated bound to the client. **Since task 284 a bound statement that moves the state dates it `now()`, and
  one that does not leaves the date alone** (`core.guard_relationship_state_date`; §12.5.6's task-284 row), so a fixture
  moving a state writes that module's `MOVED_NOW`. The firm's routes are
  `GET`/`POST /advisor/clients` — the request by an administrator's address, 202 with no body whatever it matched, judged
  per administered organization for the open relationship, the throttle (`advisor_request_throttle`) and the quota — and
  `POST /advisor/clients/{id}/end`; the client's are `POST /advisor-access/{id}/{grant,decline,revoke}`; a staff
  member's client scope is `core.advisor_staff_scope`, read whole by `GET /advisor/staff` and one person's by
  `GET`/`PUT /advisor/staff/{account}/clients`, open (pending or active) clients only. **Who may act is the use case's,
  against the bound organization** (`act-on-relationship.ts`, `admit-firm.ts`), never a policy's. **Enterable today is
  one function**, `domain/relationship-expiry.ts`, which the worker's nightly `advisor.relationship_expiry`
  (00:05 Chișinău, `esg_worker` under `org_relationship_worker_*`) reads and the entry check reads too. **Since task 117 a
  firm's people enter a client** (§12.5.6's task-117 row): `PUT /session/organization` falls back from a membership to the
  account's paths through its firms, and `AuthGuard` judges a session naming an organization it holds no membership in on
  every request, by the switch's own judge, `domain/advisor-entry.ts` — entered, the request acts for the client with the
  firm role carried (an administrator's as `editor`) and the grant's entities bound as `app.current_entities`; refused,
  every request acting for an organization answers 403 `advisor-access-refused` with its `standing` — and since task 267
  `organizationName`, the client's name as the relationships copy it, which S-37 words and nothing else can read once
  entry is refused. **Since task 267 nothing is cleared** (§12.5.6's task-267 row (5)): the session keeps naming the
  client and the refusal repeats until the person switches, while a `@RequiresAccount` or `@AdmitsVisitor` route is
  admitted as acting for no organization — never through the stale-preference fallback — which is how S-37 lists and the
  switch moves on. The paths are read in the identity read's own transaction, under two
  policies that hold only while no organization is bound (`org_relationship_member_select`,
  `advisor_staff_scope_self_select`). **The grant's entities are the database's** — see "The entity dimension" under
  Tenancy. **Since task 118 the firm's workspace** (§12.5.6's task-118 row): `GET /memberships` lists beside the
  memberships each client the person's paths enter today, with the role carried and the firms it is reached through
  (`firms`), a direct membership winning; `GET /advisor/roster`, `GET /advisor/board` (`?client=` for one) and
  `GET /advisor/board/export`, the Administrator's alone. **Every read inside a client goes through `CLIENT_WORK`**
  (`contracts/client-work.port.ts`), the request tier's sibling of `TENANT_WORK`: a `READ ONLY` transaction of its own
  as `esg_app`, bound to the client, the acting person and the grant's entities by `setTenantContext`, opened only for a
  relationship the firm's own read found enterable — so a new per-client read never needs a policy of its own. The
  board's workbook is written synchronously by `@easyesg/xlsx-patch`'s one-sheet writer and fails whole where a client
  cannot be read.
  **Since task 119 the client's half** (§12.5.6's task-119 row): `GET /advisor-access`, the client's
  Organization Administrator's — pending, active and declined relationships, each active one with its entities and the
  firm's people able to enter today, read through **`FIRM_WORK`**, a `READ ONLY` transaction bound to the firm, opened
  only for a relationship the client's own bound read lists (row (1)); `POST /advisor-access/{id}/change`, a new scope and last day over an active grant, applied at the firm's next
  request (row (4)); and `POST /advisor-access/codes`, the access code — twelve Crockford characters
  (`domain/access-code.ts`), stored as SHA-256 in `core.advisor_access_code`, one row per organization so a second
  generation replaces the first, living `advisor_access_code_lifetime`'s 168 hours (row (2)). **A firm spends it by
  `POST /advisor/clients` with `{ code }`**, which binds `app.current_access_code` on the request's own transaction and deletes the
  row through a bearer policy — the spend is the deletion, committing or rolling back with the relationship it creates,
  and the answer is the same 202 whether or not the code named anything (row (3)).
  **Since task 121 each change is told** (§12.5.6's task-121 row): every act writes `advisor.relationship_changed` through
  `RELATIONSHIP_ANNOUNCEMENTS` on its own transaction, and the night writes the expired and expiring ones keyed
  (`writeOutboxEventOnce`); the worker's `RelationshipChangedHandler` reads each side bound to itself through
  `TENANT_WORK` and raises `advisor.relationship` — mandatory in code, in-app and email — in the organization whose
  administrators it reaches, its subject carrying the job's id. **An api e2e run has no worker, so every act a suite
  makes leaves its announcement in the outbox**: an advisor suite calls `deleteRelationshipChangesOf` in its `afterAll`.
  And `editAudience` (`persistence/core/edit-audience.ts`), the one reading the deadline, outstanding-report and
  report-update notices share, adds the firm's people holding edit access to one of the notice's entities, read
  **unbound** by `advisorEditAudience` under two `TO esg_worker` policies that hold only while nothing is bound and
  judged by `advisorEditors`, the entry judge's own reading — so every producer of those notices now names entities
  (`editors({ entityId })`, `editors({ reportIds })`).
- **Monitor** (`core/monitor`, with the founding's and the rename's binding in `core/organization`; task 245; §12.5.6's
  task-245 row): an organization of type `monitor`, founded like an advisor with no reporting entity, its relationships
  **the advisor's row** — `core.org_relationship`, `organization_type` `monitor` — with one thing the advisor's never is:
  **a request naming no organization yet**, `related_organization_id` null, holding `invited_email` and the typed name
  folded (`invited_name_key`, `organizationNameKey` over `@easyesg/i18n`'s `searchFolded`). `POST /monitor/clients`, the
  Administrator's, creates a `pending` row to each active organization whose folded name equals the typed one and which
  the address administers, or one waiting row and an invitation (`monitor.client_invited` on the request's transaction,
  mailed by the worker's `ClientInvitationHandler` as `monitoring.client_invitation`, email only), answering
  `{ outcome: 'requested' | 'invited' }`; under a per-monitor advisory lock it refuses an open request 409, a repeat
  inside `monitor_request_throttle`'s window 429, and a twenty-first invitation in Chișinău's day
  (`monitor_invitation_cap`) 429. **The binding is a policy, not a function**: `org_relationship_waiting_select` and
  `…_bind`, `TO esg_app`, let an organization bound at its founding or a rename read and claim a waiting row addressed to
  one of its active administrators, writing only itself as the client (`WaitingRequestBindingRepository`, called from
  the founding store and the profile update) — and since task 282 its name beside it and no other column, by the trigger
  above. `GET /monitor/clients` is every member's — the Administrator's whole, an
  officer's cut by `domain/officer-view.ts` — and `POST /monitor/clients/{id}/end` ends or withdraws. **An officer's limit
  is `core.monitor_officer_limit`**, a row per limited officer holding a `uuid[]`: no row is every client, `{}` none;
  `GET /monitor/officers` and `PUT /monitor/officers/{accountId}/clients` (`null` lifts it) are the Administrator's, and
  only an open relationship naming a company may be named. **A suite that requests leaves outbox rows**:
  `deleteMonitorEventsOf` in its `afterAll`, beside the advisor's `deleteRelationshipChangesOf`. The migration's
  `down` deletes waiting requests (`deleteWaitingRequests`, task 164's rule, with its case).
  **The client's half** (task 246; §12.5.6's task-246 row): `GET /monitoring-access` and
  `POST /monitoring-access/{id}/{grant,decline,revoke}`, the client's Organization Administrator's alone — a grant
  read-only with an optional last day and an empty `entity_scope`, no change act; the monitor's name, requester and the
  officers able to open the report read inside the monitor's own query through `FIRM_WORK`, only for a relationship the
  client's bound read listed. Expiry is `ExpireRelationships`, task 116.3's night, which expires both types and announces
  the advisor's alone. **`audit.monitor_report_opening`** is the record of openings, append-only and yearly-partitioned
  in the support access log's shape: `GET /monitoring-access/openings` reads it bound to the client, one monitor's rows alone where `monitorOrganizationId`
  names it (task 289), and since task 248
  the entry inserts it, under one policy `TO esg_app`. A test that must see the append-only trigger refuse a delete
  lifts `FORCE` inside a rolled-back transaction: under forced row security the owner's `DELETE` matches no row.
  **The report request** (task 247; §12.5.6's task-247 row): `core.monitor_report_request`, one row per relationship and
  year, owned by the monitor and readable by the client — the monitor's `GET`/`POST /monitor/requests` and `POST …/{id}/{change,withdraw}`, every
  member's with an officer cut to their clients, and the client's `PUT`/`DELETE /monitoring-access/requests/{id}/named-report`,
  the Organization Administrator's. **The due date is a day in Chișinău** (`MONITOR_DAY_TIMEZONE`), refused before its today.
  **The naming's match is the database's**: the client's update policy admits a named report only of the request's year
  at its scope or wider, a guard trigger keeps each side to its own columns (the monitor what it asked, the client the
  naming) and since task 283 the insert policy refuses an ask that names one — **and since task 303 a naming holds the
  period, then the report, before the request's row**, the order a change of either takes — and triggers on
  `core.report` and `core.reporting_period` un-name it when the report's scope narrows, the report is deleted or its
  period's year moves; a change the report no longer meets clears it in the same statement, and a withdrawal always
  does, which `monitor_report_request_withdrawn_unnamed` holds since task 282. A partial unique index holds one open
  request per relationship and year, an ask over several clients refused whole, 409. `GET /reports/{id}/monitoring` names, to every member, the
  organizations whose active access and open request name the report — S-07's notice — and answers an empty list for a
  report none names.
  **An officer's read-only entry** (task 248; §12.5.6's task-248 row): `PUT /session/organization` and `AuthGuard` judge a
  client the person holds no membership in by one function, `identity/membership/domain/client-entry.ts` — the advisor's
  `judgeAdvisorEntry` and the monitor's `judgeMonitorEntry` (`core/monitor/domain/monitor-entry.ts`), **an advisor's path
  that enters winning** (row (b)). The monitor's paths are read unbound under `monitor_report_request_member_select` and
  `monitor_officer_limit_self_select` (`persistence/identity/monitor-entry-paths.*`); entered, the request carries
  **`ACTING_ROLE.MONITOR`** — never stored, the membership's `CHECK` keeping three — and binds **`app.current_reports`**,
  the named reports, from which `setTenantContext` derives `app.current_entities` in a second statement, and **its
  transaction is `READ ONLY`** (row (2)). Refused, every request acting for an organization answers 403
  `monitoring-access-refused` with `standing` and `organizationName`, as task 267's does. **A route admits the monitor only
  by naming it**: the viewer's report reads, the export history, its languages and file, and the two trail reads (row (a))
  — the notification centre, support access, `GET /reports/{id}/monitoring` and every write do not; `src/testing/route-permissions.ts`'s
  `READERS_AND_MONITORS` is the list, and `test/monitor-entry.e2e-spec.ts` drives the reads and the refusals. The switch writes one `audit.monitor_report_opening` row per report in scope
  before pointing the session (`persistence/core/report-opening-recorder.repository.ts`), and refuses the entry where it
  cannot.
  **The shared-figures copy** (task 249; §12.5.6's task-249 row): `core.monitor_shared_report`, one progress row per
  named report — draft or filed, the last run's completion, the filed date — and `core.monitor_shared_figure`, its numeric
  figures, both in the **monitor's** tenant under the four ordinary policies, written by `esg_worker` alone. **The database
  says when it is stale**: statement triggers on `core.report_disclosure_value` (one per event), a validation run's insert,
  the filed mark, a request's naming or withdrawal and a monitoring relationship's state write one
  `monitor.shared_copy_stale` outbox row per relationship and transaction under the monitor, through `SECURITY DEFINER`
  functions no role may call — so **a new writer of values needs nothing to keep the copy in step**, and an api e2e
  run, which has no worker, leaves those rows wherever a suite saves or runs validation on a named report: a monitor
  suite calls `deleteMonitorEventsOf` (which also takes the invitations) in its `afterAll`. The worker's
  `KeepSharedCopyInStep` makes the relationship's copy what it shares now, under an advisory lock on the relationship,
  each report read bound to its client through a nested `TENANT_WORK` unit; the nightly `monitor.shared_copy_check`
  (02:30 Chișinău) compares and reports, never repairs, a change in the last minute counting as on its way (NFR-111).
  `test/monitor-shared-copy.e2e-spec.ts` is the worker by hand: it drains the stale rows into the use case over the real
  repositories.
  **The monitoring workspace** (task 250; §12.5.6's task-250 row): `GET /monitor/progress` and `GET /monitor/figures`, every
  member's, read through `PORTFOLIO_READS` (`persistence/core/monitor-portfolio.repository.ts`) — ordinary tenant-scoped
  queries over the copy, no statement naming a client's table — beside S-46's `ListReportRequests`, so an officer's cut is
  `officerReach`'s. **A request's state is one function**, `domain/progress-board.ts`'s `progressOf`, and a column of
  the figures is an element at one member (`domain/figure-column.ts`), its totals per unit (`domain/combined-figures.ts`,
  converting only mass to tonnes and area to hectares, `domain/figure-units.ts`' `inColumnUnit`) and none for a figure
  `isAdditive` refuses. **A figure stored with no unit, as every worked-out one is, is read in its element's one unit**
  (`presentedUnit`, the exports' own function) where it is shown, never in the copy, whose unit `copyAgrees` compares
  with the client's. **Each figure, and each total, is served exact with
  the places it is rounded to** (`presentedPlaces`, task 293), which the web rounds by once and the workbook does not.
  **What is offered comes from `pinFor`**, never the newest registered version
  (`providers/figure-vocabulary.provider.ts`, which carries no spec of its own — the e2e suite reads its columns). Both
  `…/export` routes are the read again written synchronously by `XlsxPortfolioWorkbookWriter`
  (`infrastructure/adapters/workbook/`, task 118's one-sheet writer) and not kept; the progress workbook is the whole
  board, the figures workbook takes the read's own query. No entitlement key gates any of the four.
  **FR-228's notices** (task 251; §12.5.6's task-251 row): one mandatory category, `monitoring.relationship`, its
  notices a `notice` select — **each select arm one word**, since `message-content.spec.ts` refuses a snake_case arm as an
  identifier, so the scope travels as `MONITORING_SCOPE_WORD`'s word. Every act writes `monitor.monitoring_changed` through
  `MONITORING_ANNOUNCEMENTS` on its own transaction, the filing through `core/disclosure`'s `FILING_ANNOUNCEMENTS` (first
  mark only, active relationships only), and the night's expiry and the lead times before it keyed (`expiryCategoryOf` reading each relationship's own
  category); an ending, an expiring and an expired grant are told to both sides (`SIDES_OF_MONITORING_NOTICE`); the worker's `MonitoringChangedHandler` →
  `NotifyMonitoringChange` reads each side bound through `TENANT_WORK` (`MONITORING_NOTICE_PARTIES`) — the client's
  administrators, the named report's editors by `editAudience`, the monitor's administrators and each officer its limit
  admits — leaves the actor out, and withdraws the deadline notices `DEADLINE_WITHDRAWAL_OF_NOTICE` names. **The deadline
  notices serve a monitor's due date** from `monitor.request_deadline_sweep` (07:00 Chișinău), which lists open requests
  unbound under `monitor_report_request_worker_directory_select` and raises `reporting.report_deadline` with `source:
  'monitor'` in the client, inline. **The reminder** is `POST /monitor/requests/reminders`, every member's — an officer's within
  `officerReach`, a request outside it refused as not found: all or none, each request's row locked, recorded in `core.monitor_request_reminder` (immutable by grant) and refused 429
  `rate-limited` inside 24 hours; the board serves `remindedAt` and `remindable`. **An api e2e run has no worker**, so a
  suite's acts leave `monitor.monitoring_changed` rows — `deleteMonitorEventsOf` takes them — and
  `test/monitor-notices.e2e-spec.ts` is the worker by hand, its sweep filtered to its own request so it raises nothing in
  another suite's organizations.
- **The locales offered** (`platform/localization`; task 252): `GET /locales`, the module's first route, HTTP only and
  `@Public()`'s fourth kind, answering `LOCALE_OFFER` — built and registered, the source locale alone where no
  registration is readable — which `apps/web`'s proxy routes by and its language choices list (§12.5.6's task-252 row (1)).
- **The console's platform half** (task 67; §12.5.6's task-67.12 … task-67.8 rows): console roles held as data and read per request, each admin route naming the permission it needs (`@RequiresAdminPermission`, 67.13); a locked tenant account released with a reason on the system audit log (67.12); a reviewed set published by one transaction with each locale's sign-off, and drafts in the store (`ConfigurationDrafts`, 67.14/67.15); A-03's content console over them (`platform/content`, 67.5); A-04's versions, mappings, adoption and exposure (`TaxonomyConsoleModule`, 67.21/67.22); a migration run (`TaxonomyMigrationModule`, 67.23/67.24) — `config.migration_run` the platform's record, `core.report_migration` each report's retained state, moved one transaction per report on the worker and put back by `core.restore_report_migration`, whose decline is S-49's (`core/disclosure`, 67.20); and A-05's three rule families (`platform/configuration`, 67.8), a threshold change announced like a replaced factor set and compared, old rules against new over each open report's answers, by the worker (`NotifyApplicabilityReplaced`). Since task 295 each family has one draft, saved incomplete and refused as stale (409) where another operator's reached the store first, a publication that starts inside an open-ended set ends that one in the same transaction, and a revert announces what a publication does; `GET /admin/rules/vocabulary` names what an operator may choose, from the taxonomy and the release's Romanian catalogues. **Since task 296 a change says how many it reaches before it is made** (§12.5.6's task-296 row): `POST /admin/rules/{family}/{scope}/preview` and `…/reversion/preview`, judged by the functions the act is judged by (`RULES_CHANGE_JUDGE`, over `ConfigurationRevisions`) and named in `ADMIN_REALM_POST_READS`, and `GET /admin/rules/reach/{id}`. A factor set's and a validation rule set's are counted in the request; a threshold's is a row in `config.applicability_reach_count` and a job, whose answer the worker writes there (`CountApplicabilityReach`). **The notice and the count read one rule** — `reports-on-factor-set.ts` and `find-obliged-reports.ts` — so whom a change tells is changed there or the dialogue's number stops being the notice's. An api e2e run has no worker, so a suite previewing a threshold leaves the job's outbox row, which the helper that deletes the threshold notices' takes too.
- **Not live**: billing (53 … 66), the console's screens beyond A-02 … A-08, A-17, A-18, A-19, A-21, A-22, A-23 and A-24 (68, 70), the production edge and
  deploy (71 … 73, staging's three sub-steps aside — architecture.md §10.5), the Comprehensive Module's plan scope (81) — its nine forms shipped with task 79, and its applicability, validation and both exports with task 80 —, the advisor domain's
  plan (120); and the socket's admission into a client: `AdmitSocket` still joins membership organizations alone.

### Traps and load-bearing facts, by area

**Identity**

- **Sign-in's use case runs several short transactions and throws only after commit** (task 21) —
  folding it into one `run` rolls back the very counters FR-4 requires; the port header explains.
  The throttle's per-(IP, account) key reads `req.ip`, which is the proxy's address until task 71
  sets `trust proxy` — degraded to per-account, not broken. `AUTH_JWT_SECRET` is the HTTP tier's;
  the worker holds neither it nor the pepper.
- **The admin realm's session is a cookie the api itself sets and rotates** (task 23): the pair
  sealed AES-256-GCM into an httpOnly `SameSite=Strict` cookie, keys HKDF-derived from
  `AUTH_ADMIN_SECRET` under distinct labels; a stateless sealed five-minute challenge cookie whose
  `kind` discriminator keeps it unconfusable with the session under the shared key; CORS pinned to
  `ADMIN_ORIGIN` with credentials and an Origin proof on the realm's writes. TOTP is a thin wrapper
  over `otpauth` ; `domain/totp.ts`'s header records why it is not hand-rolled. `admin:provision` runs from `dist/` so `tsc-alias` has resolved `@api/*`. **The
  session is read on every request since task 145** (13 Sep 2026): a signed-out, reuse-revoked or
  deactivated session is refused on its next request, and the identity answered is the account as
  it stands.  The read is `findSessionForRequest`, one joined
  statement answering an identity rather than `AdminAccount`, so it opens no TOTP secret; rotation
  and sign-in are the paths that still do. `totp_secret` is **encrypted at rest** (27.1): its type is `identity.encrypted_secret`,
  a domain whose constraint refuses anything but `v<n>.<base64url>`, so plaintext is unrepresentable
  rather than discouraged; the store adapter opens it on the way out and `admin:provision` seals it
  on the way in.
- **The admin realm's own routes go through `AdminRealmGuard`** (task 67.3; §12.5.6's task-67.3 row).
  `@RequiresAdminRole(...)` marks a route `IS_ADMIN_REALM` — which the tenant `AuthGuard` stands aside
  for — and applies the guard, which resolves the sealed cookie through task 145's per-request read,
  re-sets it when it rotates, and answers `insufficient-role` for a role the route does not name. The
  operator is `adminAccountId` in the request context, **never `actorId`**, which is the tenant actor
  field-change capture attributes to. **Reads across organizations go through
  `infrastructure/persistence/admin-readonly.ts`**: `esg_admin_ro` in `READ ONLY` transactions, each
  acquisition written to `audit.support_access_log` first and the read refused if it cannot be — so
  the HTTP tier does not start without `DB_ADMIN_RO_USER` / `DB_ADMIN_RO_PASSWORD`, and CI's image
  job and the browser suite pass them. `test/admin-route-matrix.e2e-spec.ts` is the realm's half of
  the route matrix, derived from `admin:` rows in `src/testing/route-permissions.ts`;
  `test/support/signed-in-operator.ts` signs an operator in through the real handshake.
- **Accounts come from invitations, and their lifecycle is a status** (task 67.4; §12.5.6's task-67.4
  row). `identity.admin_invitation` holds the address, the realm, the token's hash, a 24-hour expiry
  and a staged `totp_secret` (`identity.encrypted_secret`); an account row is written only by the
  acceptance that sets the password and confirms the factor, in one transaction with the claim.
  `admin_account.active` became `status` (`active`, `suspended`, `removed`), the address unique only
  among accounts that are not removed; suspension and removal revoke the account's sessions in the
  same transaction, so a reactivation revives none. **`@RequiresAdminRole` composes `AdminOriginGuard`**
  since this task, so every admin-realm write carries the Origin proof. The log is read through
  `esg_admin_ro` (a platform row is invisible to `esg_app`), logged as an acquisition under
  `system_audit_log`, with column grants on the two realm tables' `(id, email)`.
- **An operator's own credentials, and a way back in without an authenticator** (task 144; §12.5.6's
  task-144 row). **`POST /auth/admin/session/recovery` judges the recovery code before the password** and
  admits a locked account, releasing the lock — swap those two and the lock stops ending password guessing
  while every spec asserting a success stays green; `recover-admin-sign-in.use-case.spec.ts` records the
  hashes the hasher was asked about to hold the order. A-19's four writes re-authenticate, **the
  confirmation of a re-enrolment included**, under one `admin-reauthentication:<ip>:<account>` window that
  feeds no lockout — keyed on the account id, so a test drain by address misses it. A re-enrolment stages
  `admin_account.staged_totp_secret` (sealed) beside the factor in force and promotes it under the row's
  lock. `identity.admin_recovery_code` is the one realm table `esg_app` may `DELETE` from, and codes exist
  only once A-19 issues them. `AdminRealmGuard` writes `adminSessionId` beside `adminAccountId`, for the
  password change that spares the session asking, and `@AuditAction` gains a third target, `operator`.
- **Support access is folded from log rows, and consent is the database's** (task 67.9; §12.5.6's task-67.9 row).
  A request, its grant or decline, an end from either realm and every read under a grant are each one row in
  `audit.support_access_log`, and a request's state — awaiting, active, declined, lapsed, ended, expired — is computed
  from those rows against the clock, so nothing expires by a job. **The platform insert policy never admits a grant or
  a decline**, and the organization insert policy admits one only for the bound organization with the bound member as
  actor, so no defect above the database can grant on an organization's behalf — and, since task 282, a row naming a report
  only where the report is that organization's. **A read under a grant runs the
  organization's own `ReportService` and `WizardService`** inside a READ ONLY transaction bound to that organization,
  which `SupportAccessGrantedReads` lends to the request context — an admin-realm request has none — after writing the
  access row on its own connection; a failed access write refuses the read. **A guard named in `@UseGuards` is built in
  the controller's own module**, so `SupportAccessModule`'s `@RequiresAdminRole` needs `AdminSessionService` exported
  from `AdminModule`, not the guard — a missing export fails `openapi:emit`'s preview boot silently; boot with `abortOnError: false` to see why. **The migration's `down` is lossy and lifts `FORCE ROW LEVEL SECURITY` for its one
  DELETE**: without it the owner deletes nothing and says so quietly.
- **A-18 publishes a provider's behaviour and never touches its secret** (task 67.11; §12.5.6's task-67.11 row). Its
  three writes are each a `ConfigurationPublisher.publish` **carrying the revision the operator read**:
  `expectedRevision` refuses any other in force, under a transaction-scoped advisory lock on the slot, because a slot's
  first publication has no row `FOR UPDATE` could lock. `publish` answers `{ id, revision }` since, and the version's id
  is each write's audit target, which A-08's log names by provider. The reading comes from `config.entry_*` directly
  rather than the cache, and the store adapter calls `ConfigurationStore.poll()` after a publication, so this replica's
  S-01 changes at once. **The secret's standing comes from `PROVIDER_ENVIRONMENT`** — held, and the setting — which task
  154 re-points at OpenBao; the e2e suites get Google's secret from `apps/api/.env`, which `ConfigModule` loads, so the
  secret-missing refusal is a unit spec's. **`setCredentialPassword` is an upsert** (UC-09's alternate flow): a
  social-only account holds no `identity.credential` row, so a reset inserts one rather than refusing it as a dead link.
- **A-17's routes are the realm's and its behaviour is `platform/notification`'s** (task 67.10; §12.5.6's task-67.10
  row). The controller sits in `AdminModule` beside A-18's and calls `CategoryConsoleService`, which the notification
  module exports on the HTTP side. **It may not live in the notification module**: that would import `AdminModule` for the guard while `AdminModule` imports the notification module for the invitation email on the worker — a module cycle `no-circular` refuses, and one only the `MODE=worker` boot shows. **The preview is a POST that writes nothing**, so it declares no audit action and is
  named in `ADMIN_REALM_POST_READS` (`src/testing/route-permissions.ts`), which the audit gate reads and refuses to let
  name a route that does not exist. The rules a publication and a revert both obey are `publicationRefusal`; a
  category's example values are `contracts/notification-specimens.ts`, a `Record` over the vocabulary, and
  `category-wording.service.spec.ts` renders every category in every locale with them.
- **An account in setup reaches only what `@AdmitsAccountInSetup` marks** (task 155; §12.5.6's task-155 row).
  `AuthGuard` reads the account's status and setup deadline in the same identity join as the session, and refuses
  every other route with `account-setup-required` — so **a route added later is closed to a setup account by
  default**, which is the direction the rule wants, and the route-matrix e2e's in-setup actor proves it per row. A
  lapsed deadline answers `authentication-required`, as an expired session does; a *null* deadline is a moved
  legacy account and never lapses. **The first password's proof is the session's own `created_at`** within 15
  minutes: an account holding no password can only have signed in through a provider, so that timestamp is the
  provider sign-in. **The confirmation link's grant is a password-reset token** with a 15-minute life, spent by
  the public `POST /auth/account-setup/password`, which then issues the session. The account row's shape is
  `infrastructure/persistence/identity/account-row.ts`, shared by the four identity adapters that map the whole
  row — a column those adapters read goes there once, not into four copies. The guard's identity join is the
  exception by design: it reads the two columns it judges, beside the session, and never maps an account.
- **A route marked `@AdmitsVisitor` admits no session and any session** (task 223; §12.5.6's task-223 row (6)) — the
  cookie banner's answer, which a visitor gives with none and a member with theirs. `AuthGuard` admits a request with no
  bearer as nobody's, resolves one that comes as everywhere, and still refuses a bearer it cannot resolve; neither the
  setup refusal nor the acceptance refusal applies. **Not `@Public()`**, which never reads a bearer: the route needs to
  say whose answer it was. The route-permission table's seventh kind, `visitor`, admits every actor in the matrix.
- **An account owing an acceptance of the terms reaches only what `@AdmitsPendingLegalAcceptance` marks** (task 195;
  §12.5.6's task-195 row). `AuthGuard` reads the latest acceptance per document in the session's own statement
  (`legal-acceptance.queries.ts`, the one spelling S-43's store reads too) and refuses an account whose version of the
  terms or the privacy notice is absent or not `@easyesg/i18n`'s `LEGAL_VERSIONS_IN_FORCE` with
  `legal-acceptance-required` — after the setup refusal, never for an account in setup — so **a route added later is
  closed to it by default**, and the route matrix's owing actor proves it per row. **Moving a version in
  `@easyesg/i18n` sends every account to S-43**, which is the decision, not a side effect. **A suite whose account is
  made outside registration** — by SQL, or through a provider's flow — and then touches a gated route gives it the
  acceptance with `recordLegalAcceptance` (`test/support/signed-in-account.ts`); registration carries
  `LEGAL_ACCEPTANCE`, which `registerFreshAccount` sends.
- **Social sign-in matches on `(provider, subject)`, never email** (task 24; §9.1 calls the
  email-match variant an account-takeover path). `openid-client` 6.8.7 is a plain static import —
  ESM-only, and on `module: nodenext`/Node 26 `require(esm)` loads it, the OQ-48 revisit, proven for
  Node and Jest alike. No passport middleware (§12.5.6's task-24 rows, the recorded deviation from
  the task row). Provider behaviour is config-store data (kind `identity_provider`, scope per
  provider — enable/disable with no redeploy); client secrets are env
  (`AUTH_SOCIAL_*_CLIENT_SECRET`, missing ⇒ that ONE provider unavailable, logged, never
  boot-fatal). The completion use case returns outcomes and throws AFTER commit — the
  unverified-registration path must commit account + challenge while answering 403. The social
  throttle key is per (IP, provider), the account being unknowable before the exchange, so suites
  sharing a stack share ONE §12.5.6 window; every e2e suite that completes a provider flow drains
  `attempt_key LIKE 'social-sign-in:%'` for that reason. `test/support/oidc-provider-stub.ts` is a
  minimal Authorization Server those suites (and the browser suite, by relative import) drive a
  real code flow against; `AUTH_SOCIAL_ALLOW_INSECURE=true` is what lets discovery hit its http
  issuer, and is never set in production.
- **`identity.membership` is `identity`, not `core`** (25.1 — §7.1's one permitted cross-schema
  FK). `MEMBERSHIP_ROLE` is `editor` / `viewer` /
  `organization_administrator` (CA is not a role — actors.md); FR-59's removal is a `status` change
  and **no runtime role holds `DELETE`**, so the row leaves only on the cascade from its account or
  its organization. Two `SELECT` policies, because AD-2's binding is *derived from* this table and a
  single policy would answer the pre-tenant lookup with zero rows forever (architecture.md §7.6) —
  and the self-select one is narrowed to *no organization bound* since task 130, because the unconditional form bypassed FR-60. `core.capture_field_change` is attached with
  `last_active_at` ignored; `identity.session.active_organization_id` is task 21's expand half.
- **`@RequiresRole` composes `SetMetadata` with `UseGuards`** (25.2), so a route cannot carry the
  metadata and miss the gate; `@RequiresAccount` is for the member-of-nothing, whom `@RequiresRole`
  refuses by definition. `MembershipStoreRepository` is the first repository that actually extends
  `TenantRepository` — every statement runs on the request's `QueryRunner` and none names an
  organization. `wouldLeaveNoAdministrator` is one domain predicate shared by the role change and
  the removal, because FR-60's lockout arrives by both; since task 130 it counts the bound
  organization's administrators only. Three refusals with three resolutions: 401
  `authentication-required`, 403 `membership-required`, 403 `insufficient-role`.
- **`AccountMembershipStore` opens its own transaction and binds only `app.current_user`** (25.3);
  `selectActiveMembership` is the pure function `AuthGuard` resolves an active organization with,
  so a stale or revoked preference is a unit spec rather than an integration test, and
  `GET /memberships` projects its answer as `active` per row (30.1). `organization_directory_select`
  makes the tenant root readable across memberships **only while no organization is bound** — see
  the tenancy note below before touching it.
- **`AuthGuard` closes the surface by default** (28.1): an `APP_GUARD` registered before
  `TenantTransactionGuard`, resolving token → session → memberships → `selectActiveMembership` into
  the request context, with `@Public()` the only exception and each use carrying its reason.
  `AccessTokenVerifier` is a sibling port on the same adapter. There is no e2e identity fixture: `test/support/signed-in-account.ts` signs actors in for real.
- **An invitation has one live link, ever** (26.1): a resend rotates the token and restarts the
  seven days on the same row (OQ-55's precedent for the third token kind, which is why the endpoint
  is `POST …/email` rather than `…/resend`); the email language is the invitee's account locale
  where one exists and the inviter's negotiated locale otherwise, resolved at issue and stored; and
  both collisions are refused — an active member, or a pending invitation, the latter by the partial
  unique index `invitation_pending_address_key` over `(organization_id, lower(invited_email)) WHERE
  status = 'pending'`. Two things follow from that index, each restated at its call sites because they read as tidyable: **`GET /invitations` lists lapsed invitations too**, since the
  collection must publish exactly what the index constrains or an administrator gets a 409 on a row
  they cannot see; and **nothing in 26.1 consults the clock** — expiry is derived at the point of
  use. `TenantRepository` gained a `protected get runner()`, because `writeOutboxEvent` needs the
  request's `QueryRunner` and an `EntityManager` cannot express P-8. **The seat precondition is the
  seat gate** (below), checked in the use case through the entitlement port since task 54.2, not by
  `EntitlementGuard`. **Since task 141** (13 Sep 2026) the two write routes share **one window over both**, keyed `invitation-mail:<organization>:<address>` at 5 per 15 min; without it they are an authenticated mail amplifier bounded only by task 71's edge limit. The address is the key because the
  mailbox is what is rationed — keyed per invitation id, a revoke-and-reinvite cycle would buy a fresh
  budget every time. A **success** spends it, like sign-in; a collision-refused issue rolls its own
  row back with the request and costs nothing, because no mail left (§12.5.6's task-26.1 row).

**A cleanup that deletes from a table with no `DELETE` policy removes nothing and says so quietly**
(task 26.1, and the stronger form of the memberships note above). `DELETE FROM identity.invitation`
as **`esg_migrator`** reports `DELETE 0`: `FORCE ROW LEVEL SECURITY` subjects the owner to its own
policies and there is no `DELETE` policy at all, so binding a tenant does not help — a bound
organization is not the missing part. The symptom is an unexplained `409` a few tests later. Clean up the way the product does (revoke), or drop the parent row and let
the cascade do it — referential actions bypass row security by design.

- **Acceptance is a second controller at the same path prefix** (26.2), because
  `InvitationsController` is `@RequiresRole(OA)` at the class and the invitee is by definition not a
  member — `preview` is `@Public()`, `acceptance` is `@RequiresAccount()`. Two policies, both keyed
  on a **third transaction-local binding, `app.current_invitation`** (the presented token's
  SHA-256, hex): `invitation_bearer_select` on `identity.invitation` and
  `organization_invitation_select` on `core.organization`, the latter because S-03 names the
  inviting organization to a signed-out visitor. `InvitationBearerStoreRepository` is the only
  binder; it hashes the raw token, and no route accepts a hash. Acceptance is **one transaction** —
  consume, grant, point the session — and it returns an outcome, throwing after the commit.
  **Registering with a live invitation for the same address creates a verified account and sends
  no challenge** (FR-3's third route, §12.5.6): one optional field on `POST /auth/register`,
  validated with `invitationIsAcceptable` and `emailIdentityKey`, the same two functions acceptance
  uses. `RequestContext` gains `sessionId`, for one reader. Both bearer routes are throttled
  (§12.5.6): accept per (IP, account), preview per IP.

**A store may need its own transaction because the request's is bound to the WRONG tenant**
(task 26.2 — the third and sharpest reason an identity store opens its own). The acceptor is signed
in and may already hold an active organization, so `TenantTransactionGuard` has bound the one they
are *currently* in, not the one inviting them. On the request's transaction the invitation read
returns zero rows and the membership insert is refused — both presenting as "the link is invalid".

**`app.current_org IS NULL` is NOT the right conjunct when the binding IS the capability**
(task 26.2). `organization_directory_select` needs it because its qualifying condition — being a
member — is true on every ordinary request. `invitation_bearer_select`'s is *knowing the token*,
which no ordinary request does; adding the conjunct buys nothing and breaks the bookkeeper accepting
their second client's invitation with a tenant already bound.

- **S-16's list is a union read model** (131): `identity/access` computes members and pending
  invitations as one CTE and applies the filter, the order and the window to the merged set, with
  the standing derived from `now()` in the same statement. It is the first route to opt into §6.8's
  compact list format — `@UseInterceptors(new ListQueryInterceptor())`, and **the `new` is
  required**: passing the class makes Nest inject its `(bounded, maxOnPage)` primitives and the
  application does not boot.
- **The seat gate** (task 142, through the entitlement port since task 54.2; §12.5.6's task-54.2 row (2)).
  **A seat is an active member or a pending invitation, lapsed ones included**, counted by one
  statement (`persistence/identity/seat.queries.ts`) that the issue gate, the acceptance gate and
  `GET /access/seats` all call — `test/seats.e2e-spec.ts` holds it equal to `GET /access`'s
  unfiltered total. **Both gates count after their write and pass the count to `ENTITLEMENT_PORT`
  as `held`** under `org.seats.max`; the port compares it with the plan's ceiling and counts
  nothing itself. The issue counts its own insert under a transaction-scoped advisory lock, so two
  invitations at the last seat cannot both commit; the acceptance moves no count, so it refuses only
  an organization already over its ceiling, asks about the **invitation's** organization from its
  use case — the session is bound to the acceptor's current one, which `EntitlementGuard` would read
  — and it **throws inside the bearer transaction on purpose**: the consume and the grant must roll
  back, and a seat refusal is not a guess, so it must spend no throttle budget. A deny is 409
  `entitlement-quota-exceeded` with `limit` and `used` from the decision. `GET /access/seats`
  answers `allowance` only where the port answers a ceiling; with the null implementation there is
  none and no seat block is reachable. The configured `seat_allowance` artefact and its fail-closed
  503 were deleted with task 54.2 (row (1)).
- **`EntitlementGuard` and `@RequiresEntitlement`** (task 54.2; §12.5.6's task-54.2 row (3) … (5)):
  applied by the decorator at the route, never as an `APP_GUARD`, so it runs after the tenant binding **and after
  the role gate** — put `@RequiresEntitlement` above `@RequiresRole` on a method, since the lower decorator's guard
  runs first; a viewer refused by role is never told about the plan. Its key is a constant in the seam's own module,
  or `{ byBody, keys }` where a body field chooses it (the export's format), read before validation.
  The gated routes are `POST /reports` (`org.reports.max`), `POST /entities` (`org.entities.max`)
  and `POST /reports/{id}/exports` (`report.export.pdf` or `report.export.xlsx` by the format
  asked), **enumerated in `src/testing/entitlement-seams.ts`**, which a hermetic spec holds equal to
  the decorated surface. A ceiling denied is 409 `entitlement-quota-exceeded` with `limit` and
  `used`; a switch denied is 403 `entitlement-not-granted`; `allow_with_warning` admits the request
  and adds §6.8's `WARNING` message. Organization creation and the manual reminder are not seams. A suite needing a
  deny or a warning overrides `ENTITLEMENT_PORT` through `Test.createTestingModule` — `test/entitlement-seams.e2e-spec.ts`
  scripts one, `test/seats.e2e-spec.ts` uses `src/testing/fake-entitlement.ts`'s ceiling — because the shipped null
  implementation never denies.

**Reporting core**

**The taxonomy registry** (task 33.1 — FR-65, FR-66; AD-3, AD-4): three `config/seed` artefacts
and `TAXONOMY_REGISTRY` in the port surface — no table, no migration, no code per artefact, which is
what task 16's store being generic is for. `vsme-taxonomy.2026-05-01.json` carries 143 reportable
elements over B1–B11 and C1–C9 with their kinds, period types, presentation order and dimensions;
`vsme-waste-classification.2026-05-01.json` is the EU List of Waste (973 members) that B7's axis
draws its domain from; `reporting-taxonomy.vsme.json` says which version a new report pins.
**OQ-45 closed here** — a version is EFRAG's own `YYYY-MM-DD`, and the config scope for
`vsme_taxonomy` *is* that version, so registered versions coexist forever as DR-4 requires.

Five things about it that are load-bearing:

- **The artefacts are extracted, never authored.** `tools/extract-vsme-taxonomy.mjs` regenerates
  them from EFRAG's published package; a hand edit is discarded by the next release. A correction
  belongs in the extractor. It **asserts rather than defaults** — an unmapped XBRL item type, a
  concrete element reaching no presentation role, an explicit axis resolving no members, a
  reportable element resolving no module, or measurement guidance that stops partitioning into unit
  lists and the four intensities' prose (task 91.4) each fail the run
- **`pinFor()`, never `max(registeredVersions())`.** The date EFRAG publishes a release and the date
  this platform adopts it are different facts, so adoption is a separate effective-dated entry. It
  answers `null` rather than guessing, because a report pinned to a version invented at a call site
  is what DR-4 exists to prevent.
- **Every method takes the version it is asking about.** Two registered versions coexist by design
  (task 33.3) and a report pinned to the older one must resolve *its* elements years later; a
  convenience overload answering "the current elements" is the shape that silently re-reads an
  archived report against a taxonomy it was never authored under.
- **An element belongs to `modules`, not to a module** (task 36.4). Eight disclosures are presented
  in **B3 and C3** — one shared hypercube, `EstimatedGreenhouseGasEmissions` over
  `ReportingScopesAxis` — so `TaxonomyElement.modules` is a list and a reader asks
  `modules.includes(…)`, never `[0]`. Kept as a scalar (the first presentation role met), all eight file under Comprehensive alone and B3 serves 9 elements of 17 with **every assertion green**, because no count can see a relation recorded as a scalar. `section`, `order` and `parent`
  stay singular and the extractor fails the run if a shared element's placements disagree about
  them. The facade emits such an element under **every** group, because a short `cThree` is the same
  defect one layer up.
- **`unitCodes` is what the standard ADMITS; `unit_code` on a row is what it holds** (task 91.4).
  UX-14's two branches are the list's `length` — 27 elements admit one unit and 13 admit several —
  and **empty means EFRAG states none**, which is not the same as the element taking no unit: the
  role reaches 42 elements of which 38 state a *unit list*, out of 78 quantitative ones — the other
  four are the intensities, whose guidance is a ratio in prose. B3's fuels and self-generated
  electricity are the other two of the 40, in the MWh the Digital Template heads their rows with (OQ-22;
  the extractor's `TEMPLATE_UNITS`). It is on `DisclosureFieldDto` and
  deliberately **not** on `DisclosureValueResponseDto`, for `origin`'s reason one direction over: a
  stored value has no business restating the taxonomy's answer.

- **A malformed element is dropped; a malformed version fails whole**, which is the opposite split
  from the NACE classifier's and deliberately so. There, one bad row must not remove 995 good ones
  from a picker. Here, a partial taxonomy would let a report be authored against one shape and
  re-read against another. Both paths log at `error`, and
  `modules/platform/taxonomy/taxonomy-artefact.spec.ts` asserts the shipped artefacts produce no such
  line — a fail-soft design is only safe when a gate reads the log.

**The typed facade over that registry** (task 34.2 — AD-3, T-3), in `packages/vsme` — the
disclosure store is element-keyed, so `DISCLOSURES.bThree.grossScopeOneGreenhouseGasEmissions` is
what buys back the compile-time typing a generic store never had. Two rules about it, and both are
DR-4's:

- **`packages/vsme/src/generated/<version>.ts` is written once and never edited.** A report pinned
  to `2026-05-01` must still read against *that* version's elements after a newer one registers, so
  a taxonomy change is a **new file**, never an edit to the old one — the same append-only shape the
  label catalogues use. The vocabulary those files are written against lives beside them in
  `packages/vsme/src/shape.ts`, hand-written, so changing what a descriptor *means* stays one edit
  rather than one per registered version.
- **Regenerate, never hand-edit.** `pnpm facade:generate` writes it from
  `config/seed/vsme-taxonomy.<version>.json`, and `pnpm facade:check` regenerates and then
  `git diff --exit-code`s the result — so a hand edit fails the gate exactly as a stale file does.
  The generator asserts rather than defaults, like the extractor above it: an unmapped disclosure
  kind, an axis the version does not declare, an element carrying more than one axis, or an
  identifier that would carry a digit each fail the run with a message.

**The reporting period** (task 31.1 — UC-56; FR-21, FR-45, FR-66): `core.reporting_period` with
`GET/POST /api/v1/periods` and `GET/PATCH /periods/{id}`, reads open to every member and writes
`@RequiresRole(OA)`. Four things about it are load-bearing:

- **It is the first table carrying a legal date**, so §7.9's `<field>`/`<field>_tz` pairing is real
  and the invariant gate's rule finally fires. **`::text` on every date column in the repository**:
  the driver maps `date` to a JavaScript `Date`, so `2026-12-31` read in a zone behind UTC comes back
  as the 30th — NFR-34's exact failure, reintroduced at the boundary meant to uphold it.
- **The pin is `TAXONOMY_REGISTRY.pinFor({ on: periodStart.date })`** — never `max(registeredVersions)`,
  and never *today*. A backfilled 2025 period must pin what was in force then, and every assertion
  about the pin passes either way, which is why the fake registry records what it was asked.
- **Two periods for one entity may not overlap** (`EXCLUDE USING gist`, `'[]'` bounds because
  `period_end` is a day *inside* the period), and the **prior-period link is maintained**: creating a
  period repoints the neighbour that should now follow it, or a backfilled year leaves its successor
  with a null prior forever and FR-45's comparatives are silently absent.
- **An entity holds each fiscal year once** (task 186, reversing 31.1; §12.5.6's task-186 row), by
  `reporting_period_fiscal_year_unique` — and **the use case judges the year before the dates**, through
  `holdsFiscalYear`, so a repeat that also overlaps answers `period-fiscal-year-taken`. The store
  translates the key's violation by its name (`violatesUniqueIndex`, `sql-state.ts`), for the request that loses a race.
- **The entity snapshot is taken here and referenced by the period**, not by the report (§7.2 as
  amended, §12.5.6). Its payload is assembled in SQL with `to_jsonb`, so it is a consistent read of
  the same transaction.

**Never `{ ...stored, ...patch }` with a DTO** (task 31.1). A class field declared `foo?: T` is an own
property set to `undefined` under `useDefineForClassFields`, so the spread *erases* fields the patch
never named rather than leaving them. Merge field by field, and compare an optional-nullable to
`undefined` rather than coalescing — `null` usually means *clear this*, which `??` would silently
undo. The repositories' `if (value === undefined) continue` loops are the pattern, and a fake must model them the same way.

**`returnedRows` is one module now, in `persistence/`.** `UPDATE`/`DELETE ... RETURNING` answer
`[rows, count]` where `SELECT`/`INSERT` answer rows. Import it rather than writing another (task 31.1 gathered four copies into it).

**The lock** (task 31.2 — UC-57, UC-58; FR-22): `locked_at`/`locked_by` on the period,
`core.period_reopening`, and `POST /periods/{id}/{lock,reopening}` plus `GET /periods/{id}/reopenings`.
Four things to know before touching it:

- **The lock is not a role gate.** Read as a role gate (UC-57 names the Reporting Contributor), an administrator's correction would be ordinary editing in the trail, against UC-58's rule that an amendment must look like one. It refuses **every** write and reopening is the
  only route through it (§12.5.6's task-31.2 row; FR-22 amended). `LockReportingPeriod` never sees a
  role, which is what makes that structural rather than remembered.
- **A `BEFORE UPDATE` trigger enforces it too** (P-4), raising SQLSTATE `45001` — class 45 is left to
  applications, so the repository can answer it as a domain conflict rather than a 500. It compares
  **row images** (`to_jsonb(NEW) - 'locked_at' - 'locked_by' - 'updated_at'`), not a column list, so
  a statement that cleared the lock *and* moved the dates is refused and a column added later is
  covered the day it is added.
- **`DELETE` is deliberately not covered.** Covering it made one locked period render its whole
  **organization** undeletable through the cascade, and a row that ceases to exist has not been
  amended — the history lives in `core.field_change`, which a deletion cannot reach.
- **The reopening is a row, never columns**, so a second amendment cannot overwrite the first
  (UX-72), and it is immutable by grant like `core.entity_snapshot`. The record is written **before**
  the unlock: there is no ordering in which the lock is gone and the reason was never captured.

**The report** (task 31.3 — UC-17, UC-18; FR-24 … FR-32, FR-66, FR-177) — in
**`core/disclosure`**, which §17.5 gives FR-24 … FR-32 and §7's component table already listed
`core.report` under. `GET/POST /api/v1/reports` and `GET/PATCH /reports/{id}`. Five things to know:

- **The pin is copied from the period, never resolved a second time.** `pinFor()` is asked once, at
  period open (task 31.1); the report's `INSERT ... SELECT` takes the two strings from the period's
  own row, so they never pass through the application. Re-asking the registry agrees in every case
  but one — an adoption registered in between — and in that one it gives a filing **two disagreeing
  pins with nothing failing**, which is DR-4 defeated by its own mechanism (§12.5.6's task-31.3 row).
- **`esg_app` cannot write either pin, and that is a privilege rather than a convention.** `GRANT
  UPDATE (scope, status, updated_at)` and nothing else — see "Withholding a column" below.
- **The period lock is the only writer of `open` and `locked`.** Storing the lifecycle on the report
  makes those two true in two places, and the cost is paid in `ReportingPeriodStoreRepository`'s own
  transaction: `lock`/`reopen` move every report inside the period. `ready_to_file` (task 41.3) and
  `filed` (task 47) are **read, never stored** (`statusAsRead`): readiness from the last run, and `filed` from the mark,
  its own columns, which a lock leaves alone — so a filed report reads `filed` over the lock, and **the report answers
  `locked` beside its status**, which is what a client takes read-only from (§12.5.6's task-47 row (o)).
- **A deleted report is hidden by row security, not by a filter** (task 192; §12.5.6's task-192 row). `deleted_at`
  marks it, and `report_not_deleted` — restrictive, `FOR SELECT`, `TO esg_app, esg_worker` — leaves it out of every read
  those roles make, the joins and the worker's sweeps included, so a read written later needs no clause. Two things
  follow. **The deletion is `core.delete_report(uuid)`**, `SECURITY DEFINER`, because a policy hiding a row refuses the
  update that hides it (the new row fails it — measured); it locks the row, checks the lock and the exports, and marks.
  **A role the policy does not name sees deleted reports**: `esg_admin_ro` bypasses row security, so the console
  register's count filters `deleted_at IS NULL` itself — a new reader in another role must be named in the policy or
  filter the same way. The one-report-per-period key is a partial unique index over reports not deleted.
- **A `BEFORE UPDATE` trigger refuses a locked report's every write but `status`**, so a scope change
  inside a locked period is refused below the application as well as above it (P-4). Row comparison,
  not a column list, exactly as task 31.2's.
- **A disclosure write stores what it admits and names what it refuses** (task 218; §12.5.6's task-218 row). Each
  value meets `domain/value-refusal.ts` on its own, the store's computed-figure guard is caught per value, and the
  answer is `{ stored, refused }`; where nothing was stored, `ItemsRefusedError` answers as the first refusal with all
  of them in `refused`. The derivation inputs follow the same rule, and a calculator line's own refusals
  (`isLineRefusal`) name the line. **That extension is how autosave tells an item's refusal from the report's**, so a
  new per-value check belongs in `valueRefusal` and a new line refusal in `isLineRefusal` — thrown anywhere else, it
  names no item and holds the reporter's whole queue.
- **A write judged by the report holds it** (task 302; §12.5.6's task-302 row). `ReportStore.holdReport` is
  `findReport` under a `FOR SHARE` lock kept until the transaction ends, so a change of scope, a period's lock or a
  deletion waits for the save, and a later save reads what they left; both of S-07's writes read through it. **Since
  task 303 the guard trigger takes the same lock** (§12.5.6's task-303 row), which is what orders the calculator's
  writes against a period's lock, and any table given the guard. Three things follow: a new write judged by a report's
  **scope** takes `holdReport`, the guard asking only about the lock and the archive; one that also changes
  `core.report` must not, since two would deadlock; and `test/report-write-order.e2e-spec.ts` is how an order is
  tested — hold one side open, on something that is not the report, and read who waits on whom from PostgreSQL.
- **What an archive refuses holds the entity** (task 304; §12.5.6's task-304 row). `core.report_entity_archived` takes
  `FOR KEY SHARE` on it, so whatever asks it holds it, and `hold_archived_entity` makes a change of the entity's status
  take `FOR UPDATE`, which waits for that; an edit of the record takes neither. **Never a stronger hold on the entity**:
  an edit goes on to write its periods, and a save holding its report would close a circle. New work under an entity
  reads it through `holdEntity`, a new report its period through `holdPeriod`, which holds the period against its lock.
- **The scope drives what a report holds** (task 78; §12.5.6's task-182 report-authoring row (10), (11) and its task-78
  row). `scopeAsks` over an element's **modules** decides: a write to an element no module of which the scope asks is
  refused per value, 409 `conflict` (`valueRefusal`), and the step read for such a module is refused 409 too — the eight
  elements B3 and C3 share stay writable. Lowering touches no answer; `ChangeReportScope` rewrites B1's
  `BasisForPreparation` to the scope's option in the same transaction **only where B1 holds a row**, because any stored
  record key reads as *B1 opened* (task 180.2), and the write admits that field only as the scope's option
  (`statesBasis`). A suite wanting a generic B1 field must not use the basis. **Since task 79.1** the report serves
  `comprehensiveAddedAt`, the trail's latest Basic-to-Comprehensive change of `scope` (the task-30.3 row's rule: read
  from `core.field_change`, never a column), and each module summary `comprehensiveAnswered` — the answers only the
  Comprehensive scope asks, which C3's figures shared with B3 are not. **Since task 79.3 a row has modules of its own**: `ReportingScopesAxis` is C3's target axis (`disclosure_axis_shape`'s `targets`), so `modulesAskingRow` (`domain/target-rows.ts`) gives the base and target years to C3 alone and the undimensioned row to B3 — the write's scope check, each module's count and `comprehensiveAnswered` all read it, so a Basic report refuses C3's years of a B3 element. C3's step shows B3's row marked `answeredIn`, and a derivation `along` the axis is worked out at each year. A new reader of a value's modules asks `modulesAskingRow`, never `element.modules`. **Since task 79 (C4 … C9)** three more things hold. **A derivation input is judged by `inputRefusal`** (`domain/input-refusal.ts`): an input none of whose figures' modules the scope asks is refused on a Basic report, 409, as a C answer is — `WriteDerivationInputs` now reads the pinned taxonomy for it — and **an input may be a yes or a no**, its formula's (`inputAnswerOf`: `any_affirmed`, C8's four thresholds), stored `1` or `0` and refused otherwise; `writeDerived` writes `value_boolean` for that one derivation and `value_numeric` for every other. **Which members a choice offers can be narrower than its domain** (`disclosure_offered_members`, `OFFERED_MEMBERS`): the option resolver narrows per element after its per-domain cache, and `valueRefusal` refuses a member outside the list — C7's rights. **Since task 258 it refuses a member outside the field's domain on every choice** (`domain/admitted-members.ts`; §12.5.6's task-258 row): a shipped domain admits its own members, and the country domain the 256 ISO 3166 codes B8's country axis carries — wider than the picker's registered countries, because a site abroad pre-fills `country:RO`. A suite writing a choice writes a qualified member of its domain. **The registry orders a module by the presentation tree** (`platform/taxonomy/domain/presentation-order.ts`): section, then each element after the one it belongs to, never `order` alone (§12.5.6's task-79.6 row (4)). **Since task 80.1 a rule may ask a yes** (`is_true`), so a follow-on applies only after its question's yes, and two rules over one element are a conjunction — C6's and C7's *other* specifications are two each. A cause names each driver's module (`moduleResolver`), because a driver is no longer always B1's, and **each field says whether it `drivesApplicability`** — governs another field on its own step (`domain/step-drivers.ts`) — which is the browser's cue to read the step again, the verdict staying here.
- **The writes admit the editor**, which is the opposite of the split `EntitiesController` and
  `PeriodsController` carry — master data is OA-owned (D-2), a report is the Contributor's workspace
  (UC-18, FR-26). A create route the RC could not reach means the author cannot start their report.
- **A row of a list stands where something is answered in it, and `domain/standing-rows.ts` is the one judge** (task 313;
  §12.5.6's task-313 row). A stored row holding nothing makes no row of a list any more, so the step read, the calculator's
  sites, a finding's `position`, the exports and `record-provenance` all ask it, and a new reader of rows by `ordinal`
  must. `POST /reports/{id}/rows/removal` clears a row's whole axis in every module, stored and given by the record alike,
  and stores *nothing* rather than deleting, since the record's default would otherwise come back. **A site with invoice
  lines stands whatever B1 holds, and its removal is refused** (409), asked through `contracts/site-lines.port.ts` rather
  than the calculator's module, and answered in both modes, `esg_worker` reading `core.calc_source` for it. **A row is numbered by
  its place** (`domain/list-rows.ts`); its `ordinal` stays its key in the store and on the wire.


**Validation**

- **The rule set in force is configuration, and a lock pins it** (task 41.1; §12.5.6's task-41 row). `VALIDATION_RULE_SETS`
  reads `config/seed/validation-rule-set.vsme.json` as at a day — today in the period's zone — or by the revision a lock
  recorded in `core.reporting_period.locked_rule_set_revision`, which a reopening clears; the lock refuses with 503
  `validation-rules-unavailable` where no set can be read. **The store refuses a set the package's reader would not read,
  or whose message key some locale does not word**, through the kind rule — read from the committed catalogues'
  leaves (`app/messages/committed-catalogues.ts`), because the seed loader starts no ICU engine and `translate()`
  answers nothing before it is initialised. The period's lock trigger leaves the pin out of the row it compares; a new
  column of the lock's own must be added to that exclusion and to `report-snapshot.e2e-spec.ts`'s bookkeeping list.
- **An archived entity's report is read-only, refused by the database** (task 214; §12.5.6's task-214 row). The shared
  report-scoped guard, `core.refuse_locked_disclosure_write()`, raises SQLSTATE `45002` where the report's entity is
  archived, ahead of the lock's `45001`, and `refuse_archived_write` on `core.report` refuses a change of scope; every
  store whose table the guard watches reads both codes through `persistence/core/report-write-refusal.ts`, and a new
  one must too. `core.delete_report` answers `archived`. A validation run, an export and the filed mark are not
  guarded, and stay so.
- **A run replaces the report's run and findings** (task 41.2): `core.validation_run`, one row per report, and
  `core.validation_finding` hanging off it, deleted and written again in the request's transaction. Both sit inside
  the lock and are exempt from its trigger (182/21), carry `DELETE` grants and policies and no `UPDATE`, and cascade from
  the report. **The scope is `core/disclosure`'s** (`WizardService.evaluationScope`: applicability, modules and
  sections omitted, the report's scope), and a read drops a finding whose element has left it (182/26).
- **A value row holds answers only** (182/17): the write admits `ok`, `nil_return` and `not_available`, a cleared field
  is a row holding nothing in `ok`, and every reader judges an answer by its content through the package's
  `isAnswered`. Since task 42.1 the step read projects a field's stored answer kind only — an unanswered field reads
  `ok` — and `GET /reports/{id}/validation/rules` answers the rules a run would read, with the report's scope, for the
  browser's inline verdicts (`RunValidation.rules`, the run's own two reads; §12.5.6's task-42 row (1)).
- **A rule's message is three leaves** (task 42; row (2)): `happened`, `consequence`, `action` beneath the key the rule
  names, in every locale — `isWordedAsFindingInEveryLocale` refuses anything else at publication, the seed included,
  and since task 42.4 `committed-catalogues.spec.ts` holds the whole `validation` namespace to it, so a message no seeded
  rule names yet cannot ship in one sentence.
- **The entity's record answers a field a rule may read** (task 210; §12.5.6's task-210 row). `RunValidation` widens
  the report's scope by `withEntityFields` — `entity:idno` under B1 — in the run, the read and the browser's rules alike,
  and a run adds the IDNO the entity holds as a row (`REPORTING_ENTITY_RECORD`, the query the Excel export writes it
  from), so the seeded `b1-entity-idno` is an ordinary `required` rule. Its name is `ENTITY_FIELD_NAMES`', a
  `contracts/` port `platform/localization` answers beside the disclosure labels, read by `NameFindings` and by a
  notice's field list; the Excel export notes its finding on the template's identifier cell. A new field the record
  answers is a member of `@easyesg/validation`'s `ENTITY_FIELD`, which `typecheck` then asks a name, an input and an
  anchor of.
- **A finding names its field, in the HTTP process only** (task 42.2; §12.5.6's task-42 row (e)). `NameFindings` adds to
  each finding and each field it relates to the field's label and a member's, from the catalogue of the version the
  report pins, and the modules presenting it in the scope the run read; the service composes it after the run or the
  read, and it is not provided in `MODE=worker`, so the day's sweep (51.2) runs and stores exactly as before. A country
  member is left to the browser to word by its ISO code.
- **A report's last activity is derived on read** (task 256; §12.5.6's task-256 row): `lastActivityAt`, on the report
  reads beside `updatedAt` and on the period reads' report in its place, is `lastActivityOf`
  (`persistence/core/report-last-activity.ts`) — the latest of the row's own change and its answers', derivation inputs'
  and invoice lines'. **No answer moves `core.report.updated_at`**, so a reader asking *when was this report worked on*
  reads `lastActivityAt`; a new table holding a reporter's work joins the expression or the time stops seeing it.
- **`GET /reports` and `GET /periods` carry the last run's summary** (task 42.2; row (f)): `validation:
  { modulesComplete, modulesCounted, outstanding } | null`, joined by `validationSummaryOf`
  (`persistence/core/report-validation-summary.ts`) beside `readyToFileOf`, from the same run rows. Its DTO has a file of
  its own (`disclosure/dto/report-validation-summary.dto.ts`), because the report and period DTOs each read it and
  declared in either it made an import cycle.
- **The roll-up is the run's, and readiness is read from it** (task 41.3; §12.5.6's task-41 row (2), (h)). A run stores
  the report's counts on `core.validation_run` and a row per module (`core.validation_module`) with its outstanding
  fields; the read answers them as the run left them, unfiltered. **`ready_to_file` is never written**: the report and
  period reads join `readyToFileOf` (`persistence/core/report-readiness.ts`) into a `readyToFile` flag, and the DTOs
  turn it into the status through `statusAsRead`. Anything that decides on a report's status — the reminder, the lock
  — must keep reading the stored one.
- **FR-164's and FR-165's notices are raised by a check that is a validation run** (task 51.2; §12.5.6's task-51.2
  row). The day's sweep (`validation.report_notice_sweep`) reads the open periods of active entities **unbound** —
  `NOTICE_DIRECTORY`, on the `DataSource`, through the `*_worker_directory_select` policies — and schedules one
  `validation.report_notice_check` per period owing one; the check binds its organization through `TENANT_WORK` and
  runs `RunValidation` on the worker, stored with no person, which is why the wizard's read, the prior period's values
  and the run are registered in both modes. **A write withdraws the outstanding notice** (`ClearOutstandingNotice`,
  composed in `WizardService.write`) when nothing the last run listed is left, and **a lock withdraws both**
  (`LockReportingPeriod`) — the keys are `contracts/report-notices.ts`'s, which all three spell from. A notice's
  field list and due date are params the notification module renders per reader (`NoticeParamsService`).
- **A pinned version's figures are held by `version-pinned.spec.ts`, one in each of `core/calculator` and
  `core/validation`** (task 201, NFR-87; §12.5.6's task-201 row). They re-evaluate every run and report kept in
  `config/version-pinned/` against its own kept set, through `ReadCalcRun` and through `ValidationRuleSetCatalog.pinned`
  with the interpreter, over `testing/kept-versions.ts`'s history double, and require exactly the recorded results and
  findings. So **a change to the factor-set reader, the calculator's arithmetic or the interpreter that moves an earlier
  version's figure fails `pnpm test`** — which is the point, not a fixture to refresh: a moved figure is a restatement
  unless the change to the code is itself a decision. A seed edit to either artefact fails it too, until the new version
  is kept beside the old (`config/version-pinned/README.md`).
- **NFR-39's and NFR-40's budgets are held by `test/maximum-population.e2e-spec.ts`** (task 213; §12.5.6's task-213
  row). `test/support/maximum-population.ts` answers a Basic report through the step reads, every list at the
  template's 100 rows with the prior year alike, and adds every factor-set source at each of the 100 sites; the suite
  times twenty validation runs and twenty calculator runs and fails `pnpm e2e` on a p95 past 2 s or 1 s. Two things to
  know. **The builder refuses to shrink**: an answer the api refuses fails the suite, so a new write refusal that
  catches a generated answer is fixed in the builder's answer, not by skipping the field. And **one run leaves about
  44 MB in the test stack's change trail**, which nothing may delete, in a tmpfs of half the Docker VM's memory — run
  `pnpm test:down` when a suite reports *No space left on device*.

**Export**

- **The worker composes the document through the HTTP tier's own reads**, registered in both modes since task 44 —
  the report store, the latest calculator run, the label resolver beside the step reads. A read added to
  `ComposeReportDocument` must be registered on the worker too, and `esg_worker` must hold `SELECT` on what it reads:
  the worker's boot proof says the graph resolves, and only the export suite says the role can read.
- **A permissive policy the worker cannot evaluate blocks the whole table** (task 44). `core.organization`'s
  invitation-bearer policy reads `identity.invitation`, which `esg_worker` holds no grant on, and PostgreSQL checks
  every table any applicable policy names — so every read of the organization failed with `permission denied for table
  invitation`, from a query naming no invitation. The policy is scoped `TO esg_app` now; a new permissive policy that
  reads another table should name the roles it is for.
- **No transaction is held across a render**: the job composes in one `TENANT_WORK` unit, prints and stores outside
  any, and settles the record in a second. A render may take its full 60 s deadline.
- **The record is settled once by its policy, not by code**: `core.export_artifact`'s update policy admits only a
  `requested` row, so a second job for an export reads nothing and writes nothing. Its requester and its versions are
  stamped by a trigger; the application is granted only the four columns a request states.
- **The export suite runs against real services** — the test stack's renderer, its storage emulator and veraPDF.
  `pnpm test:up` builds the renderer image only when it is absent, so a changed renderer needs `docker compose -f
  infra/compose/docker-compose.test.yml --env-file infra/compose/.env --env-file apps/api/.env.test build renderer`.
  It reads each file with PDF.js in a child process (`test/support/pdf-file.ts`) and hangs Chromium from outside the
  renderer (`test/support/renderer-container.ts`); on a one-CPU Docker VM it takes about three minutes, one of them
  the hang case waiting out the renderer's deadline.
- **The worker needs `RENDERER_URL` and `OBJECT_STORAGE_*`**, and refuses to start without the storage endpoint and
  keys. `.env.example` carries the dev stack's, `.env.test` the test stack's.
- **Where a value goes in the Excel file is the map, and the map is generated** (task 46): a cell, a dropdown's string
  or a yes/no question wrong is fixed in `tools/extract-vsme-template-map.mjs` and the map regenerated, never by
  editing `config/seed/vsme-digital-template-map.<version>.json` or by a branch in `report-workbook.ts`. Publication
  refuses a map naming a cell the template computes, so a target the extractor gets wrong fails at seed rather than in a
  filed workbook. An answered element the map places nowhere throws; since task 80.3 the map places every element of the
  taxonomy, which `digital-template-artefact.spec.ts` holds for each registered release. **A row a step shows and another
  module answers is written from its own module** (`answeredIn`, task 80.3): C3's step carries B3's reporting-year figure,
  and `ReadReportContents` hands the workbook every step's fields, so a new step that shows another module's row needs
  nothing more, and a reader of `fields` that is not the workbook must make the same cut.
- **A computed figure is written exact; a reporter's rounds** (§12.5.6's task-46 row (10)): a calculated or derived
  figure is stored with no unit, and the template's formulas compute from it, so rounding it in the cell would make B3's
  total disagree with the platform's. The digits a reader sees are EFRAG's cell formats, which the PDF prints to through
  `figure-precision.ts` and the `elements` places in `presentation_precision`. **That rule is `core/disclosure`'s since
  task 211** (`domain/figure-precision.ts`): the step read serves each field the places it chooses, so S-07 rounds to
  what the files round to, and `WizardService.step` is its third reader.
- **The Excel suites read every file in LibreOffice Calc** — the test stack's `calc` service (`infra/compose/calc`),
  run once per file with no network, with Calc's own defaults: the export names the platform as its writer, so Calc
  computes the template's formulas on open. `pnpm test:up` builds the image only when it is absent; a changed one needs
  `docker compose -f infra/compose/docker-compose.test.yml --env-file infra/compose/.env --env-file apps/api/.env.test
  build calc`. **Calc's reading is the raw value**, not the cell's display — what the PDF prints is held to EFRAG's
  formats by the golden corpus (`config/golden-reports/`), whose expectation includes the template's own status per
  section.

**Metering**

- **FR-105's stream is `audit.metering_event`, written on the action's own transaction** (tasks 62.1, 62.4; §12.5.6's
  task-62 row). `METERING_STREAM` (`contracts/metering.port.ts`) is a `TenantRepository` over the request's runner or
  the worker's `TENANT_WORK`, so an event commits with what it counts, or not at all — the opposite of
  `SYSTEM_AUDIT_LOG`'s own connection, on purpose. Two actions so far: `report.first_value_saved`, composed into both
  `WizardService` writes once they stored something, and `report.export_completed`, recorded where `runExportAttempt`
  settles the record. **Recording twice records once**: the writer takes an advisory lock on `<action>/<subject id>` and
  appends only where no event carries the key — a unique index cannot, since one on a partitioned table must include
  `occurred_at`. **The segment is read in the insert** (the actor's `locale`, the entity's `legal_form`, the report's
  `scope`), so a caller passes ids, never attributes. **Monthly partitions through December 2028**, sealed by
  `audit.enforce_append_only`, and kept a quarter ahead and cut to the month past 24 by the worker since task 262
  ("Audit" below). Events cannot be deleted,
  by the owner either, so suites leave theirs in the test stack: key them by fresh ids, never fixed ones — and a suite
  counting a period takes one no other run writes into (`adoption-metrics.e2e-spec.ts` takes a year of its own).
- **Since task 62.5 the funnel's and the firings' events too** (§12.5.6's task-69 row): `report.module_reached` from the
  wizard's writes, `report.module_completed` and `report.ready_to_file` from `RunValidation` on either tier, and
  `validation.rule_fired` only where the run's `evaluatedBy` names a person — `runEvents`, pure — and
  `support.request_received` with the module a member names, by `recordForOrganization`, after the request's own commit.
- **A-06 reads it as `esg_admin_ro`** (task 69): `AdoptionMetricsModule`, HTTP only, imported by `AdminModule`, whose
  `AdoptionMetricsController` serves `GET /admin/metrics` and its CSV under `metrics.read`; the export writes
  `admin.metrics.exported` itself, a read being invisible to `AuditInterceptor`. Thresholds are the
  `adoption_metric_thresholds` artefact; the plan is `ORGANIZATION_PLANS`, none for every organization until 54.4.

**Audit**

- **The append-only stores are kept ahead and cut by two database functions, which the worker may only call** (task 262;
  §12.5.6's task-262 row). The nightly `audit.partition_upkeep` (05:30 Chișinău) runs `PartitionUpkeepStoreRepository`,
  which calls `audit.make_partitions_ahead()` and `audit.drop_expired_partitions()` — `SECURITY DEFINER`, owned by the
  migrator, executable by `esg_worker` alone, task 200's shape. **The stores, each one's step and its retention are
  `audit.partition_plan()`'s**, in the migration; no TypeScript constant states them. Four things to know:
  - **A new partitioned append-only store joins the plan in its own migration.** The schema-invariant gate refuses a
    partitioned table carrying `no_mutate` that the plan does not name, and any partition of one not sealed as
    `audit.seal_partition` seals — so a partition made by hand is followed by its `CALL`.
  - **A row in a default partition is a finding, never moved.** A range the default holds a row in cannot be made, and
    is counted `refused`; the default's rows are counted by `ANALYZE`, since forced row security with no policy hides
    them from the owner's own `SELECT`, and served per store as `easyesg_audit_default_partition_rows`. **The test
    stack's metering default holds rows by design** — `adoption-metrics.e2e-spec.ts` writes into a year past 2100 — so
    the handler warns there and the gauge reads above zero.
  - **Retention is a whole partition's, DETACH then DROP**: one is cut once its upper bound is its store's retention
    behind now. A store with none in the plan — `core.field_change`, the support access log, the monitor's openings —
    is never cut, and **no row kept longer than 24 months may be written to the system audit log**: the six-year
    data-subject record is a store of its own, `audit.data_subject_request` (task 196), which the plan names with
    `interval '6 years'`.
  - **`test/partition-upkeep.e2e-spec.ts` changes the catalogue in the owner's rolled-back transactions**, so it runs
    alone. `ANALYZE`'s `reltuples` is written in place and survives the rollback, harmlessly — the next night counts
    again.

**Push**

- **AD-15's socket is the api's own, a Nest gateway on its HTTP server** (task 147; §12.5.6's task-147 rows).
  `platform/push` owns `POST /session/socket-ticket`, the Redis ticket store, `SocketAdmissionService` and
  `SocketGateway` (`@WebSocketGateway`, in `gateways/`, this module's addition to the anatomy — a gateway is a transport
  adapter, as a controller is). **The upgrade is judged before the handshake** by `TicketWsAdapter`, a `WsAdapter`
  subclass that adds `ws`'s `verifyClient` to the gateway's server: origin, ticket, then the ticket spent and its
  session re-read through `REQUEST_IDENTITY_STORE`, so every refusal is an HTTP status on the upgrade response. Three
  things to know:
  - **`configureHttpApp` sets the adapter, and an application built without it does not start**: Nest falls back to
    Socket.IO's adapter, which is not installed, and the gateway fails to initialise. Every suite and the real bootstrap
    go through `configureHttpApp`; a new one must too. An upgrade on a path no gateway serves is ended by Nest's adapter
    with no answer at all.
  - **The ticket store is its own lazily connected Redis client**, never BullMQ's; a replica that never saw a ticket
    never opened a connection, and is dropped rather than asked to `QUIT`.
  - **The socket is the replica's; its count is Redis's.** `RedisSocketPresence` keeps each account's live connections
    in a sorted set, updated by one atomic script that prunes a dead replica's entries, adds the new one and pops the
    oldest past ten; each popped connection is published on its own replica's channel, which closes it (`4001`). It
    touches Redis only from a replica's first socket, and **fails open** — a Redis failure leaves the connection
    uncounted, logged. **A removal waits for its connection's registration** (the gateway keeps that promise per
    connection), or a connection closed at once is removed before it is added and stays counted; and **a failed removal
    is retried on every heartbeat** until it lands. Any client frame closes (`1008`) and `ws` refuses payloads over 1 KiB, per connection.
    `test/push-socket.e2e-spec.ts` listens on `127.0.0.1` itself, since an upgrade needs a real port, and proves the
    cap across replicas with a second application in the same process.

- **The frames are the worker's hints, and a suite that writes owes their cleanup** (task 148; §12.5.6's task-148
  row). A write that changes S-16's list or a reader's unread count hints through `PUSH_HINTS`, in the service layer
  after its use case succeeded: an outbox row, `push.hint`, on the request's own transaction — or, for a request
  bound to no organization (a first acceptance), in its own transaction after the change committed. The worker's
  `PushHintHandler` publishes it on Redis; the worker's own writes — an in-app delivery, a withdrawal — publish
  through `PUSH_PUBLISHER` directly. Every api replica holding a socket hears them (`RedisPushFeed`, subscribed from
  its first socket) and sends `frameOf`'s three fields to the connections `hintReaches`. Three things to know:
  - **An api e2e run has no worker, so every hint a suite's writes commit stays in the outbox**, and
    `outbox.e2e-spec.ts` names it as a stray. A suite that issues, resends, revokes or accepts an invitation, changes
    or removes a member, or reads or dismisses a notice calls `deleteHintsOf({ owner, organizationIds })` in its
    `afterAll` — eight suites do. Deleting them in the outbox suite instead is the sweep that file was corrected for.
  - **The api declares the events again**, in `contracts/push.port.ts`, because it may not import
    `@easyesg/contracts`; `events:check` loads that file directly and fails when it and the catalogue disagree, so
    it must keep no runtime import.
  - **The notification module provides its own `PUSH_PUBLISHER`** on the worker rather than importing
    `PushModule`, which would close a module cycle through the session module.

**Notification**

**The store is the worker's, and nothing else writes it** (task 50.1.1; §12.5.6's task-50.1 row). The
`notification` schema — `notification.notification`, one row per notice, and `notification.delivery`, one per
recipient and channel — is written by `NotificationStoreRepository` on the worker, as `esg_worker`, each statement
in a short transaction of its own bound to the job's organization (`app.current_org` only; nobody is acting).
`esg_app` reaches them only through 50.1.2's centre, below — its reads and its read state. Five things to know:

- **FR-167's deduplication is `notification_open_key`**, a partial unique index over
  `(organization, category, subject, recipient_scope) WHERE state <> 'cancelled'`, and `open` inserts against it
  with `ON CONFLICT … DO UPDATE`, which moves an open notice's latest raise forward and answers it. **The conflict target restates that predicate as a literal**: PostgreSQL infers a
  partial index from a predicate it can prove when planning, so a bind parameter there works under the driver's
  custom plans and fails the statement under a generic one (*"no unique or exclusion constraint matching the ON
  CONFLICT specification"*, measured with `plan_cache_mode = force_generic_plan`). The ordinary reads bind the state
  as a parameter and use the index either way — measured with `enable_seqscan = off`.
- **What is owed is derived from what is recorded, every run.** `DeliverNotification` writes in-app, then sends
  each email and records it once the provider accepts, then marks the notice delivered — so a job run again after
  any failure completes the work rather than repeating it, and the email's idempotency key is the notice and the
  recipient. A raise folded into an open notice delivers **the notice as recorded**, to the recipients it adds.
- **A redelivered job finds its notice by its own id first**, which is what keeps a job for a *cancelled* notice
  from joining the open one a later raise created — the case 50.1.3's cancellation makes reachable.
- **`application` says which application the notice's link opens** (task 165; §12.5.6's task-165 row), `web` or
  `console`, and it is **written at open and never in the `DO UPDATE`** — a fold adds recipients and moves
  `last_raised_at`, and rewrites nothing the notice says. Every caller already had the value: it is what
  `NOTIFICATION_DELIVERY` makes `deep_link` absolute against, so a link stored as `/invitation` no longer needs
  its category read to say where it leads (NFR-109). `esg_app` may read it, beside the other twelve columns the
  centre sees; `sealed_link` stays withheld.
- **Cleaning up needs `deleteNotificationsOf`** (`test/support/notification-store.ts`). Neither table has a
  `DELETE` policy the owner meets — task 163's are `TO esg_worker` — or a parent to cascade from, so a plain `DELETE`
  as the owner removes nothing under `FORCE`; the helper lifts `FORCE` inside the transaction that deletes and restores
  it before committing.

**NFR-109's retention is each table's `DELETE` policy, and the purge only asks** (task 163; §12.5.6's task-163 row).
The worker's nightly `platform.notification.retention_purge` (04:00 Chișinău) runs `NotificationRetentionStoreRepository`,
whose three statements are bare `DELETE FROM`s — notices, cancellations, then `notification.ended_organization` — each
removing what its policy `TO esg_worker` admits: a platform notice sent more than a year ago, or any row of an
organization whose record was deleted more than a year ago. Three things to know before touching it:

- **An organization's end is written by its deletion**: `notification.record_organization_end`, an `AFTER DELETE`
  trigger on `core.organization`, upserts the id and the moment, so **every suite that deletes an organization leaves
  a row there** — harmless, being inside its year, and the latest end wins for a fixed id deleted twice.
- **Nothing in the purge may read a row**: a `WHERE` or a `RETURNING` brings in the worker's `SELECT` policies, which
  see a notice only under its organization's binding, so a purge that read would delete nothing, quietly. The count is
  the command's own (`query(…, [], true).affected`). And it must run **unbound**, since each policy holds only then.
- **A period is changed in a migration, never in code** — the policies carry it, and no TypeScript constant states it.
  `notification-retention.e2e-spec.ts` seeds each table either side of its year and fails on a permissive policy, a
  dropped unbound check or a dropped trigger, each measured.

**OQ-52's sweep is a function the worker may call, and nothing else it may do to an account** (task 200; §12.5.6's
task-200 row). The nightly `identity.lapsed_account_sweep` (04:30 Chișinău) runs `LapsedAccountStoreRepository`, which
calls `identity.reclaim_lapsed_accounts()` — `SECURITY DEFINER`, owned by the migrator, executable by `esg_worker` alone
— and the worker holds no `DELETE` on `identity.account`. Three things to know before touching it:

- **The predicate is stated twice**, in the function's SQL and in `accountHasLapsed`, and
  `lapsed-account-sweep.e2e-spec.ts` is what holds them equal: it seeds either side of each edge from
  `UNVERIFIED_ACCOUNT_TTL_MS` and asserts the function deletes exactly what `accountHasLapsed` calls lapsed. Move the
  window in both, in one change — the suite fails on either alone, on a dropped status arm and on a setup arm measured
  from registration rather than its deadline, each measured.
- **`interval '7 days'` is not 168 hours.** A timestamp less a day is reckoned in the session's time zone, so across a
  clock change in Chișinău seven days is 167 hours (measured on PostgreSQL 18). A SQL window that mirrors a millisecond
  constant is spelled in hours.
- **Another way to delete an account is another function, never a grant.** The function is what keeps a live account
  out of the worker's reach; registration's reclaim stays the request tier's own (`AccountStore.deleteAccount`).

**The centre is the request tier's, and it reads only the bound recipient's rows** (task 50.1.2; §12.5.6's
task-50.1 rows (8) … (11)). `GET /notifications`, `GET /notifications/unread-count`, `POST
/notifications/{id}/{read,dismiss}` and — since task 50.2.1 — `POST /notifications/read`, every unread notice at
once, run on the request's own transaction through `NotificationCentreStoreRepository`,
whose statements name neither recipient nor organization. Three things hold that true, and each has cost a
reading to see:

- **Three restrictive policies `TO esg_app`**, not `TO PUBLIC`: a delivery is visible and writable when it is
  `app.current_user`'s, a notice when it has a delivery that is. Naming the role is the deliberate exception to
  task 12's default — the worker binds no user, and a restrictive policy on every role would hide from the
  dispatcher the deliveries it has to see.
- **An UPDATE that reads a column is also filtered by the SELECT policies**, so the update policy only matters
  for a blanket statement that reads nothing — which is why `notification-centre.e2e-spec.ts` issues one. A test
  written only with `WHERE` clauses cannot tell the update policy from its absence.
- **`read_at` and `dismissed_at` are write-once**, by `notification.keep_read_state`; the store writes each with
  `COALESCE(…, now())`. Dismissing never writes `read_at`. **Mark all reuses the `centre` clause** the count
  reads, so the two cannot describe different sets, and writes `COALESCE` too: a mark from another tab landing
  inside the statement keeps its time rather than tripping the trigger. The wording is resolved in
  `NotificationCentreService` from `notification.<category>.in_app.{title,body,action}` and, since task 50.2.1, the
  category's name from `notification.<category>.name` (§12.5.6's task-50.2 row (3)); a key with no entry leaves the
  member absent.

**What the provider reports back, and the address it refuses** (task 51.4; §12.5.6's task-51.4 row; FR-170,
FR-171, NFR-107). `EmailChannelService` owns both ends, because it is the one caller of `EmailPort` — a second
caller would be a second place to forget them. Four things to know:

- **A hard bounce needs evidence about the ADDRESS, not a 5xx.** The adapter classifies onto `EMAIL_FAILURE`'s
  two members, and only a *rejected recipient* carrying a 5xx reply is permanent: `535` is *authentication
  failed*, so a reply-code check would have suppressed every address a mistyped SMTP password was written to,
  with no `DELETE` grant to undo it. The two mistakes are not symmetric — a real bounce read as transient costs
  eleven retries and a visible failed job. **`sendMail` resolves when some recipient was accepted**, so the
  resolved path is read for `rejected` too, or a refusal would be recorded as an acceptance.
- **`notification.suppressed_address` carries no `organization_id` and no RLS**, like `audit.outbox_event`: a
  bounced mailbox is undeliverable for every tenant. The worker writes it, `esg_app` only reads it, and S-16's
  read is a correlated `EXISTS` from rows the tenant already owns, so an administrator learns nothing about a
  mailbox they do not hold. The key is `suppressionKey`'s — lower-cased — and a `CHECK` says so, so a writer
  that skips it is refused rather than trusted.
- **A hard bounce must not throw**, and that asymmetry is NFR-107. The channel records `bounced` and returns, so
  the job succeeds; only a transient failure throws, and only a throw retries. `DELIVERY_RETRY` (`queue/retries-with.ts`,
  the retry every job takes that declares none) is eleven attempts on an exponential backoff from a minute — about 17 hours, inside the 24 the
  requirement fixes, where a twelfth would put it past 34.
- **A suite that suppresses an address must clear it** (`clearSuppressedAddresses`). Nothing cascades: the table
  hangs off no notice and has no organization. Left behind, it silences unrelated cases on the next run — ask *what does this suite create that it does not remove?*

**A person's preferences follow the person, so they bind no tenant** (task 52.1; §12.5.6's task-52.1 row; FR-163,
UC-168). `GET`/`PUT /account/notification-preferences` are `platform/notification`'s routes on the account's prefix,
under `@RequiresAccount()`, and work with no organization bound. What to know:

- **`notification.preference` holds switch-offs only, with no `organization_id` and no RLS** — `identity.account`'s
  shape, not the rest of this schema's. What confines a statement to one person is the account id every statement
  names, which `NotificationPreferencesService` takes from the session; nothing on the wire names an account.
- **The read is `dispatchChannels`' answer, not the artefact's**, so read and send cannot disagree, and **the write
  replaces only the pairs the read offers**: a stored switch-off for a channel a category stopped travelling on stands
  and holds again when the channel returns. A pair the read does not offer — a mandatory category above all —
  refuses the whole write, which is what makes *a mandatory category cannot be disabled* true of every client.
- **What may be switched off is one predicate, `mayBeSwitchedOff`** (task 52.2.1): not mandatory in code *and*
  classified `optional` in force. The preferences' read and write and dispatch all ask it, so a category an operator
  publishes `transactional` is locked everywhere at once. `NotificationCategoryCatalog` runs on both sides for it.
- **Dispatch reads the preference at the send** (task 52.2.1), as `esg_worker` through `NOTIFICATION_OPT_OUTS` — the
  preference repository's second face — and records a switched-off channel as a delivery with the outcome
  `opted_out` *before* sending anything, so a redelivered job never decides twice. **The centre reads only
  `delivered` in-app rows**, and `delivery_read_state_delivered_only` refuses a read or dismissed marker on any other
  row, so a notice a person chose not to receive can never be marked read. A new outcome must keep both true.
- **FR-169's one-click unsubscribe is two public routes and a footer** (task 52.2.2). `POST
  /account/notification-preferences/unsubscribe/preview` reads and `…/unsubscribe` switches one pair, idempotently;
  both take a token `HmacUnsubscribeTokens` signed on the worker, and `@Public()` is safe because the token names one
  account, category and channel and nothing else. `DeliverNotification` signs one into every email of a category
  `mayBeSwitchedOff` allows, and `renderEmail` carries it in both parts — `notification.unsubscribe.footer` in the
  plain part, `notification.email.unsubscribe` as the HTML part's link (task 225) — or throws, since an optional
  email without its unsubscribe is the FR-169 breach. **The token is dotless on purpose** (`~`-separated):
  it is a path segment of S-38's address, and `apps/web`'s proxy reads a dotted path as a file.

**The profile's two new languages are the database's to default** (task 52.3; §12.5.6's task-52.3 row).
`identity.account` gained `email_locale` and `export_locale`, both `NOT NULL`, and `account_language_defaults` — a
`BEFORE INSERT` trigger — starts each at the account's `locale` wherever an insert names none. So registration, a
provider sign-up and every suite that seeds `INSERT INTO identity.account (email, locale)` keep working; **an insert
that must differ names the column**. `email_locale` is the language every message is written in: the recipients adapter
and the invitation's language read it, never `locale`, which is the interface's alone.

**A cancellation outlives its notice, and every job carries its outbox row's time** (task 50.1.3; §12.5.6's
task-50.1 rows (12), (13)). `NotificationPort.cancel()` names the raise's key and writes an outbox event on the
producer's transaction; `NotificationCancelledHandler` applies it. Four things hold the ordering, and each has a case
in `notification-store.e2e-spec.ts` that fails without it:

- **`notification.cancellation` keeps each key's latest cancellation time**, moved forward only, even where no
  notice was open — one to three worker replicas take jobs in either order, and a raise dispatched after the
  cancellation that came after it must open nothing.
- **The comparison is between outbox times**, `occurred_at`, which the dispatcher puts on every job as
  `occurredAtMicros` beside `organizationId` — epoch **microseconds**, because the column holds them and two rows a
  millisecond apart must still order; `EpochMicros` is an ordering value and never reaches the wire. A handler that builds a job by hand in a test must carry both;
  `outbox.e2e-spec.ts` is what fails if the dispatcher stops.
- **A notice's `last_raised_at` is its latest raise, a fold included**, and a cancellation closes only a notice
  last raised no later than it.
- **`open` and `cancel` take one advisory lock per key** before reading, so whichever runs second sees the other's
  commit. A race cannot be shown absent by running it: the suite takes the lock itself, under
  `notificationKeyLockName`, and shows both operations waiting. A dispatch already sending when a cancellation lands
  finishes the recipients it is sending to.

**The first producer is UC-175's reminder** (task 50.3; §12.5.6's task-50.3 row). `POST /reports/{id}/reminders`,
an Organization Administrator's, in `core/disclosure` — `SendReportReminder` reads the report and the membership on
the request's transaction through its own narrow `REMINDER_PARTIES` adapter and raises `reporting.manual_reminder`
there, so a refusal raises nothing. Three things to know before touching it:

- **Each press is its own notice**: the subject carries a fresh id, because FR-167 folds a repeat raise into an open
  notice whose content is fixed when it opens — a shared key would lose the second note.
- **The category is optional and publishes `in_app` alone** until task 52.2's one-click unsubscribe; its email
  wording is authored and exercised by `report-reminder.wording.spec.ts`, and 52.2's row publishes the channel.
- **The note's two sentences are an ICU `select` on `noteGiven`**, whose spellings are `REMINDER_NOTE`'s — two copies
  of one vocabulary, bound by that same spec. The year travels as text, since ICU would give a number a separator.

**The four address notices reach the record from their own events** (task 50.1.4; §12.5.6's task-50.1 rows (14) …
(17)). Verification, a reset and both invitations keep their producers, events and handlers; each handler names its
link's path and hands the notice to `NOTIFICATION_DELIVERY` (`DeliverLinkNotice`), which retired
`NOTIFICATION_EMAIL_PORT`. Four things to know before touching them:

- **Each issuance is its own notice**: its subject is the job's key and its id `noticeIdFor(key)`, a name-based UUID
  where the key — a store's natural key — is not one. Changing the namespace in `domain/notice-id.ts` would give
  every earlier issuance a second notice; the spec pins it as a literal.
- **Two paths per link**: `deepLink` carries no secret and is kept in the clear; `linkPath` carries the token and is
  made absolute, sent, and kept only in `notification.notification.sealed_link` (`identity.encrypted_secret`). So
  **the worker holds `SECRET_ENCRYPTION_KEY`**, and a store built in a test takes a cipher — use
  `notificationStore(worker)` from `test/support/notification-store.ts`.
- **A platform notice lives under `PLATFORM_ORGANIZATION_ID`**, the nil UUID, which `core.organization` refuses by
  `CHECK`; the worker binds it, the tenant tier never can. Clean up a platform notice by its subject
  (`deleteNoticesAbout`), never by organization — every suite's platform notices share that id.
- **A recipient without an account is recorded by address** (`recipient_address`), and exactly one of address and
  account names each delivery; an in-app delivery is always an account's. **They go by email only** (row (20)):
  `DeliverLinkNotice` ignores an in-app channel on their category and skips, with a warning, one naming no email — a
  centre could show a notice whose token it cannot act on, and A-17 refusing in-app for them is task 67.10's.

**An email is two parts from one reading of the catalogue** (task 225; §12.5.6's task-225 row; FR-169 behaviour 4).
`readEmailParts` (`infrastructure/adapters/email/`) resolves every word once, and `composeEmailText` and
`renderEmailHtml` — React rendered to static markup, `templates/` — lay the same words out, so the plain part and the
HTML part cannot disagree. Three things to know:

- **A category's blocks are code's** — `EMAIL_LAYOUT`, a `Record` over the category vocabulary, so a category added
  without one does not compile; its words are `notification.<key>.email.*`. A template no category names takes the
  plain anatomy.
- **React 19 hoists a `<link rel="preload">` into the head for every `<img>` in a whole document**, which is a link
  element in a message UX-66 forbids. The ring mark carries `fetchPriority="low"`, React's own opt-out, and the
  renderer spec fails on any `<link>` — remove the attribute and it goes red.
- **The palette is copied from `tokens.css`** and held equal by `email-palette.spec.ts`; the mark is drawn by
  `tools/draw-email-mark.mjs` and reaches `dist` through `nest-cli.json`'s `**/*.png` asset, which the SMTP adapter's
  spec reads the bytes of. The footer's operator comes from `LEGAL_OPERATOR`, which `platform/legal` provides in both
  modes and which answers `null`, not an error, when A-21's artefact cannot be read.

### Withholding a column from the application

PostgreSQL grants `UPDATE` **per column**, and task 31.3 is the first place that matters: `GRANT
SELECT, INSERT, DELETE ON core.report TO esg_app` plus `GRANT UPDATE (scope, status, updated_at)`.
`INSERT` stays table-wide, because the withheld columns are *set* at creation and only then.

- **It composes with RLS rather than competing with it.** The policy decides which rows, the grant
  decides which columns. Both still apply.
- **Declare what is WITHHELD in `test/schema-invariants.e2e-spec.ts`** (`APP_IMMUTABLE_COLUMNS`),
  never what is granted. Declaring the granted columns is **inert in one direction**: a later column with no grant appears in neither the actual set nor the declaration, so `toEqual` passes while the application cannot write it, and the failure arrives in production as `42501`. Inverted, every column of the table is
  accounted for by one list or the other.
- **Adding a column to such a table means adding its grant in the same migration.** The gate is what
  tells you; without it the symptom is a write that worked in every test written before the column.

**An actor column into `identity` is a bare `uuid`, never a foreign key** — §7.1 permits one
cross-schema foreign key and it is not this one, and `ON DELETE SET NULL` would erase the attribution
FR-55 requires be retained. `core.field_change.actor_id` set the precedent at task 14;
`schema-invariants.e2e-spec.ts` is what catches a new one.

**A schema gate over a migration that did not apply is a false green.** A migration that fails to compile (a backtick inside a SQL comment is enough) leaves `db:invariants` passing, because the table is not there to fail on. Check the table exists before believing the invariants. 

**Not built yet, and do not assume otherwise**: no `billing` body beyond AD-5's null implementation (`billing/entitlement`, task 54.1 — bound in both billing modes until 54.5, `@Global` so the core reaches it by its token), `platform/metering` holding the stream's writer and A-06's reader (tasks 62, 69) but no usage counters (62.3), `platform/audit` holding
the log's vocabulary, the partitions' upkeep and the outbox's prune (task 279) alone.

**Read the module tree and `src/testing/route-permissions.ts` rather than a list here.** That table
is the surface, it is a gate, and it cannot go stale — which is exactly why enumerating controllers
in prose stopped being worth doing.

**Both entrypoints must boot, and only a gate that boots them can say so** — the rule and its story (task 28.1's `AuthGuard` as an `APP_GUARD`, found by CI) are the root `CLAUDE.md`'s, under "Closing a task". Two things here are the api's:

Two things came out of that and both are load-bearing:

- **The request pipeline is registered in HTTP mode only** — one conditional over the list rather
  than four guarded providers, because the next guard added is one somebody has to remember to
  guard. `main.worker.ts` builds an application context: no HTTP server, no controllers, no
  requests, so a guard there governs nothing.
- **`pnpm e2e:worker` runs the same `entrypoint-boot.e2e-spec.ts` the HTTP suite runs**, in worker mode — `billing-disabled.e2e-spec.ts`'s arrangement, for the same reason. Reintroduce the unconditional registration and it fails.

**`emit-openapi.ts` uses `preview: true`, and that is load-bearing.** `PersistenceModule` opens
connections at boot, so a full boot would make `openapi:check` require Docker. Preview mode builds
the module graph without instantiating providers and emits a byte-identical document, because
Swagger reads decorator metadata. Thirteen of the seventeen gates run with no database and it is worth
keeping that true. The accepted cost: emission no longer proves the DI graph resolves, so a missing
provider surfaces at startup instead of at the gate.

## Commands

**Running the worker in development: `pnpm --filter @easyesg/api start:worker:dev`.** It is
`start:worker` plus the two things a laptop needs and a container does not — a `prestart` build,
because the worker runs from `dist` and only `postbuild`'s `tsc-alias` rewrites `@api/*` there, and
`--env-file-if-exists=.env`.

**It is also the only way to see a verification link.** `EmailPort`'s development adapter writes the
message to the log rather than sending it, so nothing reaches an inbox — but the message is written
by the *worker*, since registration only enqueues an outbox row (P-8). With no worker running, the
row sits with `dispatched_at` null and nothing anywhere displays the token. Two further things about
that log, both deliberate:

- **The `log` line carries a pseudonym, not the address**, and the link is at **`debug`** (NFR-30 —
  the adapter's own header explains why `EMAIL_PROVIDER` has no default). Nest 11 enables `debug` by
  default, so the link prints with no extra flag; **nothing in this app reads `LOG_LEVEL`**, and
  setting it does nothing.
- **The raw token exists in exactly one durable place** — `audit.outbox_event`'s payload.
  `identity.verification_token` holds only its SHA-256 (OQ-54), which is why `verificationTokenFor`
  in the e2e helpers reads the outbox and why a token cannot be recovered from the token table:

  ```sql
  SELECT payload->>'email', payload->>'token' FROM audit.outbox_event
   WHERE event_type = 'identity.email_verification.requested' ORDER BY occurred_at DESC LIMIT 1;
  ```

  The event type is dotted — `identity.email_verification.requested`. Guessing underscores returns
  zero rows, which reads exactly like "nothing was registered".

Run boundary and lint checks from the **repo root**; they are workspace-wide.

| From | Command | Notes |
| --- | --- | --- |
| root | `pnpm lint` | One flat config at the root; this package has no `lint` script of its own |
| root | `pnpm boundaries` | dependency-cruiser over `apps/api/src` |
| root | `pnpm boundaries:prove` | Asserts each rule still **rejects** a real violation. Run after touching `.dependency-cruiser.cjs` |
| root | `pnpm openapi:check` | Regenerates the spec and fails if it differs from the committed one |
| here | `pnpm typecheck` | `tsc --noEmit`. **Not the same as `build`** — see below |
| here | `pnpm build` / `test` / `test:e2e` | |
| here | `pnpm start:dev` | HTTP mode. `pnpm start:worker` for `MODE=worker` |
| here | `pnpm db:migrate` / `db:revert` / `db:show` | Needs the Compose stack (`pnpm dev:up`) and `apps/api/.env`. Connects as `esg_migrator`, never as `esg_app` |
| here | `pnpm db:invariants` | §7's structural rules against the migrated database. Each proves its own rule bites |
| here | `pnpm test:e2e` | Runs against the **test stack** (task 174), which its pre-hook brings up, migrates and seeds. Runs the tenant-context probe and the schema invariants. **Two passes since task 268** (`test/run-e2e.mjs`; §12.5.6's task-268 row): every file that touches nothing global two at a time, then each file `test/suites-run-alone.mjs` names one at a time — DDL, a configuration publication, a delete with no `WHERE`, or a job or an assertion over every organization's rows or every database session. The runner refuses to start when a file that issues DDL, publishes, deletes unscoped or reads `pg_stat_activity`, itself or through a `support/` helper, is not named there, so a new one is added with its reason. **Before it judges it proves itself**: `test/prove-suite-marks.mjs` puts a fixture to each mark in `test/suite-marks.mjs`, and a mark with no fixture stops the run too (task 270). A file given by path runs alone, one worker. A worker is replaced once its heap passes 1 GB (`workerIdleMemoryLimit`; §12.5.6's task-47 row (p)) — one process for every file outgrew this host's ~2 GB default heap |
| here | `pnpm test:worker` | The same `AppModule` booted as `MODE=worker`, against the test stack (`pretest:worker` brings it up). The worker's boot proof — "Both entrypoints must boot" above |
| root | `pnpm migrations:check` | Apply → revert → apply → invariants on the test stack, then apply → invariants on the dev stack — never a revert over a developer's rows. Needs Docker |

**`build` does not type-check tests.** `tsconfig.build.json` excludes `*.spec.ts`, and ts-jest
compiles per-file without whole-program checking. `pnpm typecheck` is what covers them. A spec can
be broken while `build` is green.

## Where things live

```
src/
├─ main.ts · main.http.ts · main.worker.ts   one image, MODE picks the entrypoint (AD-1, §5.4)
├─ app.module.ts                             composition root — NOT in app/, see below
├─ app/          cross-cutting only: dto/ filters/ interceptors/ guards/ decorators/ constants/ interfaces/ messages/
├─ config/       ConfigService schema. Never process.env in business logic
├─ contracts/    the ONLY cross-context surface: ports, events/, types/
├─ modules/      core/(12) identity/(6) billing/(13) platform/(12) — 43, plus the four context modules: 50 `*.module.ts`, `platform/taxonomy` holding three (task 67) and `platform/metering` two (task 69)
└─ infrastructure/  persistence/ outbox/ queue/ adapters/ openapi/ observability/ configuration/ provisioning/
```

`app.module.ts` sits at `src/`, not in `app/`, because `app/` carries a rule that it may not import
`modules/**` — and a composition root imports every namespace module by definition. It is wiring,
not cross-cutting code.

Which module owns which FR: `architecture.md` §17.5 and §6.7. Each `*.module.ts` repeats its own
range in a header comment.

## Module anatomy

Required: `<name>.module.ts`, `controllers/`, `services/`, `use-cases/`, `models/`, `dto/`,
`types/`. Optional, only when the domain needs them: `providers/ gateways/ interfaces/ guards/ decorators/
errors/ validators/ constants/ consumers/ sagas/ domain/`. Tests colocated as `*.spec.ts`.

`use-cases/` is not optional where `use_cases.md` names a flow. Those classes stay **framework-free**
— no `@Injectable`, no TypeORM, no Express — and the check is that their tests run with no database,
no broker and no HTTP. `domain-free-of-frameworks` enforces it.

**Controllers call services; services call use cases** (added 20 Aug 2026, task 19 review). Each
layer holds one kind of knowledge: `controllers/` maps transport — routes, status codes, DTOs,
OpenAPI — to the module's service and nothing else; `services/` is the Nest-aware application seam
that orchestrates use cases and resolves ambient request context (the registration locale is the
worked example); `use-cases/` stays framework-free. A controller importing from `use-cases/` is the
violation. A service wrapping a single use case is the honest minimum, not the pass-through
CLAUDE.md warns against — the seam is the rule, and it is where a later task composes two flows
without the controller growing a second caller. `identity/account` is the template.

**No `@Injectable` means no `useClass`.** A framework-free use case has no constructor metadata for
Nest to read, so it is registered with `useFactory` + `inject` naming its port tokens. That is the
price of the constraint and it is the shape to copy — `identity/account/account.module.ts` is the
worked example. Inject the clock the same way (`() => new Date()`): OQ-52's seven-day window is
otherwise only testable by waiting a week.

**`testing/` holds test doubles shared by more than one spec** — `tsconfig.build.json` excludes it
so it never reaches `dist`, while `tsconfig.json` keeps it in the program so `pnpm typecheck` holds
a fake to the interface it claims to implement. A fake worth writing models **rollback**, not just
return values: `FakeAccountStore.run` restores its snapshot when the callback throws, which is what
lets a spec assert P-8's "all of it or none of it" instead of only that an error was raised.

**A property-based test is `fast-check`, beside the examples in the module's own spec** (task 212; §12.5.6's task-212
row) — `contracts/types/decimal.spec.ts` is the worked example. Two things to know before writing one. **The oracle is
a second calculation**: generate the operands' parts and compute the expected answer in the spec's own arithmetic, never
by calling the module. And **a property whose failure turns on one digit of a large value can shrink for minutes** —
the division property, with half-down rounding seeded, had not reported after five under Jest — so it takes
`interruptAfterTimeLimit`, past which fast-check stops shrinking and still reports the failure with the smallest case it
reached. The seed is fresh each run; a failure's seed and case go into the spec as an example.

**One behaviour per file; a vocabulary stays whole** (11 Sep 2026, task 132 —
`file-one-behaviour-api` in the `one-idea-per-file` skill; the folder skill does not reach this app — root `CLAUDE.md`, "One idea per file, one kind per folder"). A use
case, a service, a controller, a repository or a consumer is one file each. `<module>.errors.ts` —
the module's closed set of refusals — and a `dto/` file — one wire object with its parts — are
vocabularies and stay whole; a repository's private transaction adapter (`AccountTransactionAdapter`
beside `AccountStoreRepository`) is the same behaviour's second face and stays beside it. **No file
fails it since tasks 133 and 208.** The shape to copy is 133.2's split of `core/disclosure/use-cases/read-wizard-step.use-case.ts`: **`domain/` holds pure functions over data, each with its spec, and a collaborator that reads a port and keeps what it read stays beside the use case it serves** (task 208 moved the NACE search's matching helpers to `core/entity/domain/` the same way).

A module is a unit of ownership, not a URL prefix. Several own no routes at all
(`platform/configuration`, `billing/entitlement`); that is correct. **`core/comparatives` left
that list at task 34.3** — it still owns no table, which is the claim architecture.md's component
table actually makes ("— (reads across periods)"), and it now serves
`GET /reports/:id/prior-period` because comparability is computed from two pinned taxonomy
versions through `TAXONOMY_REGISTRY`, which no browser can ask.

## The request pipeline

Order is fixed by §6.2: **auth → tenant context → entitlement → audit**.

That order is normative; the *component kinds* in §6.2 are not, and cannot be. NestJS runs every
guard before any interceptor, and `EntitlementGuard` reads per-organization state, so the binding
must exist before it runs — §6.2's "TenantContextInterceptor" is therefore a **guard**,
`TenantTransactionGuard`. §6.2 and the §5 diagram were amended to say so on 19 Aug 2026 (task 11).

**`AuthGuard` must be registered BEFORE `TenantTransactionGuard`.** `APP_GUARD` order follows
registration order, and `AuthGuard` is what puts the organization in the context the transaction
guard reads. Registered after, it would bind nothing and every tenant read would throw.

**It is registered with `useExisting`, and `IdentityModule` re-exports `SessionModule` so it
resolves** (task 28.1). `SessionModule` is what can construct the guard — it needs the JWT secret
and the request-identity store — and `useExisting` resolves in the *registering* module's scope, so
without the re-export the application does not boot at all. That is the right failure: a guard the
composition root cannot resolve must not silently become no guard. `useClass` would ask Nest to
build a second one from `AppModule`'s empty provider scope.

**A route with no `@Public()` needs a session.** The three kinds of exemption are enumerated on the
decorator, and the one to know about is the admin realm: `/auth/admin/*` is public to the *tenant*
guard and not public at all. Swagger's `/docs` needs no marker — `SwaggerModule.setup` mounts
express middleware, not a Nest route, so no `APP_GUARD` runs for it.

**The guard opens its own transaction, and leaves `app.current_org` unset.** It runs before the
request transaction exists, and task 25.3's `organization_directory_select` is conditioned on no
organization being bound — so binding a tenant there would look like diligence and silently drop the
organization names it needs.

Traps:

- **The catch-all filter registers first.** Nest scans filters backwards from the last registered
  for the first matching `@Catch`, so a catch-all added last swallows every specific one.
- **`AuditInterceptor` registers last**, and since task 67.4 it exists (§12.5.6's task-67.4 row).
  Every successful admin-realm write that declares `@AuditAction({ action, target })` becomes **one**
  row in `audit.system_audit_log` — the operator, the action, the target, the time — written once the
  handler returns; a refusal writes nothing. `route-permissions.spec.ts` fails an admin-realm write
  that declares no action, and an action declared on anything else. Tenant mutations are not its
  business (`core.field_change` attributes them) and a use case writes explicitly only where no
  session-bearing request carries the event — sign-in (28.4), an invitation's acceptance, the
  provisioning CLI. Last-registered is *innermost*, and only the innermost interceptor sees the
  handler's raw return value — which is how it records a created row's id.
- **A guard that throws never reaches an interceptor.** `TenantTransactionGuard` opens a
  transaction, so the rollback cannot live only in a transaction interceptor —
  `ProblemDetailsFilter` rolls back, `TransactionInterceptor` only commits. The asymmetry is the
  design, not an oversight.
- **A named `DataSource` must carry `name` in its options** (`NamedDataSourceOptions`), even though
  TypeORM 1.1 removed it from `DataSourceOptions`. `@nestjs/typeorm` 11.0.3 resolves the shutdown
  token from the factory *result*, so without it `onApplicationShutdown` looks up the default token,
  fails to find it and throws before destroying anything — a failed SIGTERM, since `main.http.ts`
  enables shutdown hooks.
- **`rawBody: true`** on `NestFactory.create`. Webhook HMAC breaks if the body is re-serialised.
- **A request body's limit is per route, and every parser is `configureHttpApp`'s** (tasks 259, 261; §12.5.6's
  task-259 and task-261 rows). Four writes read past 100 KiB through a parser of their own, each sized from its DTO's
  bounds: the disclosure write (`VALUES_WRITE_BODY_LIMIT`, on its path), a reporting entity's create and save
  (`ENTITY_WRITE_BODY_LIMIT`) and A-04's mapping publication (`MAPPING_WRITE_BODY_LIMIT`), the last three bound to their
  method as well as their path so their prefixes' other routes keep the default. Every other JSON route reads up to
  `DEFAULT_JSON_BODY_LIMIT` through `app.useBodyParser`, A-03's draft save included, for which it is the bound. **The
  last call is not optional**: Nest adds its default JSON parser at `init` only where no layer named `jsonParser` is
  already on the stack, so the routes' parsers alone would leave every other route reading no body at all. A body past
  its limit is body-parser's `entity.too.large`, which `ProblemDetailsFilter` answers 413 `payload-too-large`; the
  parser's other refusals still reach it as unexpected errors. **A bound the limit is computed from is a named constant
  the validator reads too**, so moving one moves both; a DTO gaining a collection or a text bound that could pass its
  limit moves the limit in the same change, and `test/request-body-limit.e2e-spec.ts` holds each route's write at its
  bounds to it.
- **`app.use(...)`, not `MiddlewareConsumer.forRoutes('*')`** — the middleware must wrap the guards,
  and Express 5 changed wildcard path matching.

## Tenancy

Every repository over a tenant-owned table extends `TenantRepository`. It resolves the request's
`QueryRunner` from `AsyncLocalStorage` and **throws when there is none**.

The throw is the whole point. RLS returns **zero rows** when `app.current_org` is unset — it does
not error. So a bare `repository.find()` on a pooled connection succeeds and returns nothing, which
reads downstream as "this customer has no data" and survives review, staging and a demo.

Deliberate exceptions, each with a stated reason: `modules/identity/*` (runs before a tenant
exists), `platform/audit` and `platform/metering` (append-only, cross-tenant by design),
`infrastructure/persistence/admin-readonly.ts` (`esg_admin_ro`, `BYPASSRLS`, read-only, every
acquisition logged), `NotificationStoreRepository` (task 50.1: the worker's, holding no request
runner, so each statement opens its own transaction and binds `app.current_org` from the job — the
reserved platform id for a notice that belongs to no organization), `FactorSetUsersRepository` (task
37.3: the worker's first unbound read, the organizations with a run on a factor-set revision, under
`calc_run_worker_directory_select`, which holds only while nothing is bound), `ReportNoticeDirectoryRepository`
(task 51.2: the day's sweep, every open period of every active entity with its report, under the three
`*_worker_directory_select` policies, which hold only while nothing is bound — `report-notices.e2e-spec.ts`
proves the binding closes them) `RelationshipExpiryDirectoryRepository` (task 116.3: the night's expiry, unbound under `org_relationship_worker_*`), `advisorEditAudience` (task 121.2: a client's advisors, unbound on a connection of its own under the two `TO esg_worker` policies migration `1795910400000` adds), `RequestClientWork` and `RequestFirmWork` (tasks 118, 119: a `READ ONLY` transaction of their own bound to the other side, opened only for a relationship the bound read found), `ReportOpeningRecorderRepository` (task 248.1: the opening's rows in a transaction of their own, bound to the client and the officer, because the officer's request transaction is `READ ONLY` and narrowed to the named reports), `SharedCopyDirectoryRepository` (task 249.3: the nightly check's monitors, unbound under `org_relationship_worker_directory_select`), `RequestDeadlineDirectoryRepository` (task 251.1: the morning sweep's open requests, unbound under `monitor_report_request_worker_directory_select` and `org_relationship_worker_directory_select`; each client read again bound before anything is raised) and `WorkerTenantWork`
(task 37.3: `TENANT_WORK` on the worker, which opens a transaction bound to one organization and
holds it in a request context, so the tenant repositories and the notification port inside it find
it as they find a request's).

Tenant binding is `SELECT set_config('app.current_org', $1, true)` — a bind parameter, and
transaction-local. Never `SET LOCAL` (utility syntax, no bind parameter, forces interpolation into
the one value tenancy rests on) and never session-scoped (PgBouncer runs transaction pooling; it
would leak to the next borrower).

### A user-visible text ordering states its own collation

`architecture.md` **OQ-61**, closed 13 Sep 2026. `ORDER BY name` takes whatever collation the
cluster was initialised with, and nothing here pins one — `infra/postgres/init/init.sh` sets no
locale and the compose file passes no `POSTGRES_INITDB_ARGS`, so it is the image default. Wrap the
expression in `collated()` from `infrastructure/persistence/collation.ts`:

```ts
ORDER BY ${collated('name')}, id
```

- **It applies wherever a person reads the order** — names, addresses, titles. S-16's person column and its tie-break, entity names and organization names are its first sites.
- **Not to a `uuid`, a `timestamptz` or an integer rank.** Those are not collatable and `COLLATE` on
  them is a type error, so a tie-break on `id` stays bare beside a collated text key. The asymmetry
  is correct.
- **Measured, and the obvious fix does not work.** Under `C`, *Ștefan Țurcanu* sorts after
  `zoe@example.md` — a Romanian name below every ASCII value, which for this product is the failure
  that matters rather than the capitalisation. `lower()` corrects the case and leaves `ș` past `z`.
  `test/collation.e2e-spec.ts` pins all of it.
- **Nothing mechanical catches an omission on this machine.** The dev cluster is `en_US.utf8`, which
  agrees with ICU on every value the suite tests, so a missing `collated()` breaks only on a `C`
  cluster. What stands in is that the helper is the one spelling — imported, not remembered.

### The entity dimension (task 117.3)

A request may be narrowed to some of its organization's reporting entities: `app.current_entities`, a `uuid[]` literal
bound by `setTenantContext` beside the organization — **empty or unset narrows nothing**, which is every direct member's
request, and `{}` is a grant of nothing. `core.entity_in_scope(uuid)` is its one spelling, and each of the eighteen
tables an entity reaches carries one `RESTRICTIVE` policy `FOR ALL` calling it (§12.5.6's task-117 row (1)). Four things
to know:

- **Thirteen tables hold `reporting_entity_id` the database fills**: `core.inherit_reporting_entity`, a `BEFORE INSERT
  OR UPDATE` trigger, copies it from the parent named by the row's key, read under the writer's own policies — so an
  insert naming a parent the writer cannot see is refused by the entity policy's `WITH CHECK`, and **a suite seeding
  a child as the owner lifts `FORCE` on the parent too**, or the child is refused. The column is withheld from
  `esg_app` wherever its table has column grants (`APP_IMMUTABLE_COLUMNS`).
- **A table added under an entity, a period or a report owes the column, the trigger and the policy**:
  `schema-invariants.e2e-spec.ts` walks the foreign keys from `core.reporting_entity` all the way down and refuses a
  table it reaches without the policy.
- **`core.field_change` files new rows under their entity** and shows a row with none only for the
  organization-level tables (row (2)); its history before the dimension stays unfiled, being append-only.
- **Nothing but `AuthGuard`'s advisor entry binds an entity set today.** The worker's `TENANT_WORK`, the support grant's
  reads and every own-transaction binder bind none, and so read the whole organization, as before.

### Adding a tenant table

Four things in the **same** migration, or `pnpm migrations:check` fails the build:

1. `organization_id uuid NOT NULL` — except the tenant root, which is scoped by its own `id`.
2. `ENABLE ROW LEVEL SECURITY` **and** `FORCE ROW LEVEL SECURITY`. `ENABLE` alone is the shape that
   looks protected and is not: `esg_migrator` owns every table, an owner is exempt from its own
   policies regardless of `rolbypassrls`, and no probe run as `esg_app` can see the difference.
3. Policies reading `NULLIF(current_setting('app.current_org', true), '')::uuid`. The `NULLIF`
   matters — an empty context raises `invalid input syntax for type uuid` where an unset one
   correctly yields zero rows.
4. `WITH CHECK` on writes. `core.organization`'s permissive `INSERT` is a named exception for FR-13
   and the only one; copying it elsewhere lets a tenant write another tenant's rows.

**A table the binding is derived from cannot be scoped solely by that binding** (task 25.1, §7.6).
`identity.membership` is the case: `AuthGuard` reads it to *produce* `app.current_org`, so a policy
scoped to `app.current_org` answers that read with zero rows for every account, forever — and
presents as "this account belongs to no organization" rather than as an error. It carries a second
permissive `SELECT` policy on `app.current_user`, which `setTenantContext` already binds. Read only:
`INSERT` and `UPDATE` stay on the organization alone, so an account sees where it belongs from
anywhere and can change a membership only where it holds the context.

**A backfill run by `esg_migrator` sees zero rows** unless it sets `app.current_org` per
organization — `FORCE` applies to the owner too. A data migration that appears to update nothing is
this, not an empty table.

**A data step is an exported function, and it has a case** (task 164; §12.5.6's task-164 row).
`migrations:check` runs over empty tables and reverts only the latest migration, so a statement that acts
only on rows — a backfill, a lossy `down`'s delete — is otherwise never run against one. Put the step,
`NO FORCE`/`FORCE` pair included, in a function exported from its own migration file, call it from `up`
or `down`, and add a case to `test/migration-data-steps.e2e-spec.ts` that seeds the rows it must move,
runs it as the owner in a rolled-back transaction and asserts them. Removing the pair must fail the case.

**`SECURITY DEFINER` does NOT escape RLS here, and it looks like it should** (task 25.3). The
function runs as its owner, `esg_migrator` owns every table, and `FORCE` subjects an owner to its
own policies — so a definer function reading a tenant table returns **nothing**. `SET row_security =
off` does not help either: for a forced-RLS owner it raises rather than bypassing. Escaping needs a
role holding `BYPASSRLS`, and `CREATE ROLE` is cluster-level — it lives in `infra/postgres/init/
init.sh`, outside the migration ledger. `core.capture_field_change` is definer for a different
reason entirely: it *writes* as the owner so the application needs no INSERT grant, and its target
carries a permissive `WITH CHECK (true)`.

**`core.organization` carries a third policy, active only before a tenant is bound** (task 25.3).
It is what lets the switcher read the names of every organization an account belongs to. The
`app.current_org IS NULL` conjunct is load-bearing and measured: without it, a request bound to one
organization sees every organization its actor belongs to, which would put task 29's
registered address — and until task 175 its IDNO — outside the active tenant on every request. `tenant-isolation.e2e-spec.ts` has
the only test that would catch its removal.

Since task 28.4 (task 23's audit deferral) **every admin sign-in attempt is a row in
`audit.system_audit_log`** — the completed pair, and each way it fails (credential, factor, locked,
throttled). `SYSTEM_AUDIT_LOG` is the port (`contracts/`, because FR-159's writers are everywhere
and the log's owner is one module), `SystemAuditLogRepository` the adapter, and `AUDIT_ACTION` the
closed vocabulary written into `action` — which carries no `CHECK`, so that object is the only place
the spelling is true.

**The write takes its own connection, and that is the port's contract rather than the adapter's
preference.** Every interesting event is a *failure*, and a failure throws — so a write enlisted in
the caller's transaction would be rolled back by the very refusal it records, while every test
asserting a *successful* sign-in stayed green. It is `SignIn`'s throttle-counter shape, stated on the
port so a later "tidy" onto the request runner has to argue with it.

**A failed audit write is logged, never rethrown.** The caller is usually already throwing, and
turning a 401 into a 500 would tell the caller something false and hand a prober a way to
distinguish states by breaking the log. The opposite belongs to a *ledger* (DR-6), and conflating
the two is how a sign-in page starts 500-ing because a partition is missing.

**`subject` is a SHA-256 of the normalised address, never the address** (§12.5.6, project owner).
`actor_id` cannot answer for an attempt against an address matching no account, so without it the
row said only *a failed admin sign-in happened*. Build it with `auditSubject` — a second hashing
would be locally correct and globally useless, since the grouping is the whole point.

**A platform audit row is invisible to `esg_app` AND to the owner**. The SELECT policy compares `organization_id` for equality and a platform row's is NULL,
so nothing matches — and `FORCE ROW LEVEL SECURITY` subjects `esg_migrator` to its own policies, so
being the owner does not help. **`esg_admin_ro`'s BYPASSRLS is the documented route**, which is why
`DB_ADMIN_RO_USER`/`DB_ADMIN_RO_PASSWORD` now exist in `.env.example`: the e2e reads these rows the
way the console will, rather than through a path the product does not use. An insert that reports
`INSERT 0 1` followed by a `SELECT` returning nothing is this, not a failed write.

### Adding an append-only table

`CALL audit.enforce_append_only('audit.<table>')` **after** creating the table and all its
partitions. It does four things, and omitting any one is silent: revokes UPDATE/DELETE/TRUNCATE,
creates the row trigger, creates the statement TRUNCATE trigger, and seals every partition.

**Partitions do not inherit what you think they inherit.** Verified against PostgreSQL 18:

| | Propagates to partitions? |
| --- | --- |
| `BEFORE UPDATE OR DELETE ... FOR EACH ROW` trigger | **Yes** — PostgreSQL clones it |
| `BEFORE TRUNCATE ... FOR EACH STATEMENT` trigger | **No** — `TRUNCATE <partition>` succeeds |
| Row-level security | **No** — the partition reads `relrowsecurity = false` |

So each partition gets its own TRUNCATE trigger, and RLS `ENABLED` + `FORCED` with **no policy** —
deny-all on direct access, while parent queries keep using the parent's policies. Grant on the
parent only; a routed `INSERT` is privilege-checked there, so the application never needs to name a
partition. Add a partition in a later task and you must re-run the procedure — the invariant gate
fails the build otherwise.

### The outbox — the only way work leaves the request tier

`api` **never enqueues** (AD-10 rejects it as a dual write). It calls `writeOutboxEvent(queryRunner,
…)` on the request's own runner, so the effect commits with the state change or not at all. The
dispatcher on the worker is the sole queue producer (§6.7).

Five things about it that are load-bearing:

- **The key is a BullMQ job id, so it may not be empty, hold a `:` or be a bare number** (task 206; §12.5.6's
  task-206 row). BullMQ refuses the second and third — a three-part colon key only by a legacy exception its source
  marks for removal — and reads an empty id as none, giving the job a counter and skipping its duplicate check. Both
  writers refuse such a key where it is made (`queueable-key.ts`) and `outbox_event_key_queueable` refuses it at the
  table; separate a natural key's parts with `/`. **A row the queue refuses anyway is charged alone**: the dispatcher
  catches each enqueue, gives that row its attempt and `last_error` in the claiming transaction and dispatches the
  rest, and a failure outside the enqueue charges nothing — every claimed row returns to pending and is re-emitted.
- **Enqueue, then mark dispatched — never the reverse.** Both inside one transaction. A crash
  between marking and enqueueing loses the row silently; a crash between enqueueing and committing
  re-emits it, which is at-least-once. The idempotency key is BullMQ's `jobId`, so the duplicate is
  discarded — that is where "effectively once" comes from.
- **`RETURNING` requires `SELECT` privilege.** `esg_app` holds `INSERT` on the outbox and nothing
  else, which is why the table needs no RLS policy — so a `RETURNING` clause in the writer would
  force a SELECT grant and dismantle the guarantee.
- **The worker runs as `esg_worker`, not `esg_app`.** Set `DB_WORKER_USER`/`DB_WORKER_PASSWORD`
  locally; production containers just supply their own `DB_USER`. Running the worker as `esg_app`
  fails on the first poll, because `esg_app` may only INSERT into the outbox.
- **A dispatched row lives thirty days, and its finished job with it** (task 279; §12.5.6's task-279 row). The nightly
  `audit.outbox_prune` (06:00 Chișinău, `platform/audit`) removes the job first and then the row, through
  `audit.outbox_past_retention` and `audit.prune_outbox`, which hold the period; `esg_worker` has no `DELETE` here. So
  **nothing may read an old row as a record of what happened**, and a key that can be decided twice must carry the day,
  date or transaction it is for, never rest on a row from last month to refuse it. A row whose job is not done is kept.

**A suite that signs an actor in leaks an outbox row** (27 Aug 2026, review). `signInFreshAccount` registers an account, which emits an
`identity.email_verification.requested` row — and deleting the account does **not** take it, because
`audit.outbox_event` carries no FK to `identity.account` on purpose: an effect must outlive the state
change that caused it (AD-6). An unscoped `DELETE` in `outbox.e2e-spec.ts` once hid every such leak, so never sweep the outbox wholesale.

**`cleanupSignedInAccounts({ owner })` in an `afterAll` is the fix, and it takes no email list** —
the helper records what it registered in a module-level set, which is per-file because jest gives
each test file its own module registry. A suite therefore cannot pass the wrong addresses or forget
an actor added later. Call it from any suite using `signInFreshAccount`.

**An e2e response with no `x-correlation-id` did not come from this api** (14 Sep 2026; §12.5.6's
loopback row). supertest binds a server per request with a host-less `listen(0)` and then requests
`127.0.0.1`, so a local tool bound to the same port on `127.0.0.1` could receive the request (VS Code's helper once answered a sign-in route with `400 WebSockets request was expected`). `test/support/supertest-loopback.ts` makes that server listen on `127.0.0.1`, where
nothing else can take the port. It patches supertest's private `serverAddress` and `end`, because a `listen`
naming a host binds asynchronously and supertest reads the port synchronously — so defaulting the host in
`http.Server#listen` is the fix that looks right and crashes every request. If a status that fits no path
its request could take comes back anyway, read the response's correlation header before reading the code:
its absence means the answer was not ours.

**Re-running `pnpm e2e` exhausts the sign-in window, and it does not look like a throttle
problem.** These suites use fixed addresses, so three runs inside fifteen minutes spend §12.5.6's
five-attempt budget for each of them and the fourth reports `expected 201 "Created", got 429` from
inside `signInFreshAccount` — failures that read like a regression in whatever
you just changed. `DELETE FROM identity.auth_attempt` as `esg_migrator` between runs, or `pnpm test:down` so the next run starts a fresh test stack, is the fix. CI never sees it, because its stack is fresh.

**`pnpm e2e` seeds the configuration store itself, and that is `pretest:e2e`'s job rather than CI's** (30 Aug 2026, found by CI). `POST /entities` and `POST /periods` read the configuration vocabularies and fail with a flat `400`/`409` against an empty store; the story is the root `CLAUDE.md`'s, under "Closing a task". `pretest:e2e` runs `pnpm -w test:stack`, which migrates and seeds. **Do not add a seed step to a workflow instead**: the next job that forgets it is the same bug again.

Two things made that invisible. A developer's store is always already seeded from some earlier
command, so no local run could fail. And jest's default sequencer orders by file size, not
alphabetically — so "the seeding suite runs first" was never even reliably true; it just happened to
be, until the `BILLING_ENABLED=false` job, which is the one job that migrates without seeding, drew
the other order. 44 failures across two suites, none of them about the code they were testing.

The fix is the root `CLAUDE.md`'s own rule applied literally — *a script must be runnable on its own,
and if `pnpm x` needs what `pnpm y` produces that belongs in a `prex` hook, not in a CI step* — so
`pretest:e2e` now runs `config:seed`. **Do not add a seed step to a workflow instead**: the next job
that forgets it is the same bug again.

**A `new Date()` bound against a database-written column is a cross-clock comparison, and it fails
intermittently in the direction that looks like a broken feature** (9 Sep 2026, diagnosed from
`members.e2e-spec.ts`). Every audit and outbox column here defaults to `now()` — PostgreSQL's
*transaction start time*, on the **container's** clock. A test bounding one with `Date.now()` reads
the **host's**. Measured on this stack: the container runs **7–8 ms behind**, which is ordinary for
a Docker VM and not a misconfiguration.

So `WHERE occurred_at >= $since` with a host `since` can exclude the very row the next request
writes. FR-55's case there saw no audit row and read as *attribution is broken*.

****It fails in the full run and passes alone** — a warm process answers inside the skew, a cold one does not — so it reads as cross-suite interference, which it is not.

**`databaseNow(connection)` in `support/database.ts` is the fix**, and the rule is one line: *a bound
on a column the database wrote comes from the database's clock*.

Three suites assert `expiresAt > Date.now()` against challenge and invitation windows of minutes and days, where 8 ms is nothing: the hazard is the comparison, and only the window's size makes them safe.

**A refusal is asserted by what refused it, never by its SQLSTATE alone** (task 270). A missing grant, a policy and a
guard trigger raising `insufficient_privilege` all answer `42501`, so a case reading the code passes on whichever came
first — the shared-copy probe's `esg_app` arm passed on its missing grant under a name that claimed the
policy. `refusedByPolicy(table)` and `refusedByGrant(kind, name)` in `support/database.ts` carry PostgreSQL's own words.
**`rolledBack(connection, work)` is where such a case runs**: one transaction, always rolled back, that binds each side
in turn, so a case may end the relationship or withdraw the request its suite still needs. Two habits make it bite:
**one control per group**, the same statement admitted, and **one difference per case**, since a case departing from the
control twice is refused by either arm and proves neither.

**`outbox.e2e-spec.ts` still needs the table globally quiet for two of its tests**, and that is not
something scoping can fix: `dispatchBatch` polls every pending row regardless of tenant, because the
dispatcher is global by design (§6.7's single producer). Those tests assert the precondition rather
than manufacture it — a stray row fails them loudly and names the count, instead of being swept.

### Consuming from the queue

**Each queue has exactly one `@Processor`, and there must stay one per queue** — two since task 44.5: `OutboxConsumer`
on AD-10's `easyesg` queue, and `ExportConsumer` on `easyesg-export`, which document generation has to itself
(§12.5.6's task-44 row (5): measured, an export burst on the shared queue held an email behind it for the whole burst).
A BullMQ worker consumes every job on its queue and cannot subscribe to a name, so a second `@Processor` on one queue
does not divide the work — the two compete, each receiving jobs meant for the other and failing on them. Both are
`QueueConsumer`s; a module claims a job name by marking a provider `@HandlesJob('<event_type>')`, and it is found by
`DiscoveryService` so the module that owns the work owns its registration.

- The string must equal the `eventType` written to `audit.outbox_event` — both sides read one exported constant.
- **A job's queue and retry are its handler's to declare**, beside `@HandlesJob`: `@OnQueue(EXPORT_QUEUE)` and
  `@RetriesWith({ attempts, backoff })`. `JobPlacement` reads both for the dispatcher; a job declaring neither goes to
  AD-10's queue with the delivery retry (`DELIVERY_RETRY`, NFR-107's eleven attempts). A consumer refuses a job its
  queue's handlers did not claim, so one on the wrong queue fails loudly.
- A handler takes `(payload, context)`, never a `Job`, so it is testable without a queue. `context.jobId` **is** the
  outbox row's idempotency key, which is what §8.4's outbound calls need; `context.attempt` and `context.attempts` say
  whether this is the last attempt, which is how the export records its failure once.
- An unclaimed job name **throws**. An outbox row exists because a transaction committed a decision; dropping it
  silently is the loss the outbox exists to prevent. A failed job is visible and re-runnable.
- Consumers run on the worker entrypoint only, like the dispatcher, and the boot proof gives every job name to its
  queue's consumer (`entrypoint-boot.e2e-spec.ts`): add a new job's name there.

### Scheduling a daily job

**A scheduled run starts as an outbox row** (task 51.2; §12.5.6's task-51.2 row (1)), so P-6's *the outbox is the only
producer* stays literal. Put `@RunsDaily({ at: 'HH:MM', timezone })` beside the handler's `@HandlesJob`; the worker's
`ScheduleTicker` (`infrastructure/schedule/`) finds it, and from the slot until midnight in that zone writes the day's
row once (`writeOutboxEventOnce`, keyed `<job>/<day>`), which the dispatcher queues like any event. The handler reads
`occurredAtMicros` as the moment it runs *for*, so a retry after midnight still does the day it was scheduled. Three
things to know:

- **A day no worker runs is missed, not caught up** — NFR-93's heartbeat is meant to notice it.
- **An outbox key becomes a BullMQ job id**, so key with `/` — a `:` is refused by both writers and by the table (task
  206; "The outbox" above).
- **The ticker refuses to boot** on a slot it could not keep or a `@RunsDaily` no `@HandlesJob` routes, and the worker's
  boot proof asserts what it schedules — a deleted `@RunsDaily` otherwise resolves everything and starts nothing.

### Adding a configuration artefact

No table and no code. Add a `config/seed/<kind>.<scope>.json` file and read it with
`ConfigurationStore.get({ kind, scope, on? })` — that is what DR-3 and Open/Closed mean here.
(One named input since 28 Aug 2026: `kind` and `scope` are both free-form strings, so a positional swap would compile and answer "nothing registered" — root `CLAUDE.md`, "An application-boundary call takes one object".)

- **A seed never overwrites an operator's publication, and a suite never leaves the store other than it found it**
  (task 172). The loader keeps a slot whose version in force carries a `created_by`; a suite that publishes into a
  slot — a stub provider, a test category — snapshots it first with `test/support/configuration-slot.ts` and puts back
  the same payload **under the same publisher**, never the committed seed. Restoring the committed seed instead is how a configured Google provider was disabled by every run, while the suites shared the developer's store (before task 174). The browser suites
  do the same through `e2e/web/support/provider-config.ts`.
- **Two tables, and the split matters.** `config.entry_version` keeps every version, immutable once
  published; `config.entry_schedule` keeps only what is in force and carries
  `PRIMARY KEY (kind, scope, validity WITHOUT OVERLAPS)`. §7.9 states that key for "every
  effective-dated config table", but it cannot sit on a table holding superseded versions — they
  necessarily overlap.
- **Publish flips `version_id` on the slot; revert flips it back.** Neither deletes anything, which
  is why revert is safe under pressure and why the schedule needs no DELETE grant.
- **Revert moves one window — the one its target was published for** (task 37.2). Moving every later slot of the scope would put one window's factors in force for another.
  `config.entry_version.validity` records the window at publish, immutable like the payload; a version
  superseded before it was kept, in a scope of several windows, has none and a revert to it is refused.
- **What is in force is `ConfigurationStore`; a version by its revision is `ConfigurationHistory`**
  (task 37.2). A pin — a run's factor set — must read its version after a correction superseded it,
  and a superseded version is in no slot, so no cache of the schedule holds it. Cache the *validated*
  answer per revision in the consumer: a published revision cannot change, so the cache needs no
  invalidation (`FactorSetCatalog` is the worked example).
- **The store version is bumped by a trigger on the schedule**, not by the publishing code. A
  publish that forgot to bump it is a change no replica ever notices.
- **A statement-level trigger fires even for a zero-row statement.** An UPDATE that matches nothing
  still bumps the version, so check the slot exists before flipping it.
- Dates are **calendar dates** (NFR-34). Which factor set applies on 1 January must not change with
  the reader's timezone.

Task 27.2 adds the tenant second factor (NFR-95, UC-193 … UC-195): `identity.totp_credential` —
`account_id` as the primary key, the secret typed `identity.encrypted_secret`, and `confirmed_at`
which is what makes enrolment two steps — plus `identity.recovery_code`, ten single-use SHA-256
hashes per account. `GET /api/v1/account/totp` and `POST /api/v1/account/totp/{enrolment,
confirmation,removal,recovery-codes}` behind `@RequiresAccount()`, in `identity/account` because it
owns credentials. **"Enrolled" is `confirmed_at IS NOT NULL`, never "a row exists"** — a secret an
authenticator failed to capture must leave the account unchallenged. Enrol and disenrol require the
current password (§12.5.6); a provider-only account has no credential row and its session stands as
one. The **challenge** is not here: answering a factor happens during sign-in and is task 27.3's,
in `identity/session`. Action-noun routes rather than `DELETE` with a body, following
`POST /invitations/{preview,acceptance}` — `DELETE` with a body is unevenly supported through
proxies, which is not a thing to find out on the route that turns a security control off.

Task 27.3 folds the challenge into sign-in (UC-194, UC-195). `POST /api/v1/auth/session` now
answers **one of two shapes**, discriminated by `kind`: a session for an account with no factor —
unchanged, and most of them — or a sealed challenge for one that has it, completed at
`POST /auth/session/factor`. **The challenge is returned in the BODY, not a cookie**, because
OQ-33 gives the tenant session cookie to `apps/web` and AD-9 makes this api a back channel; the
admin realm's cookie-borne challenge is not copyable here. It carries `{accountId, issuedAt, kind}`
sealed under an HKDF key from `AUTH_JWT_SECRET`, lives five minutes, and is deliberately **not**
single-use so a mistype keeps the caller on the step. Factor failures count toward the **same**
`failed_attempts` as the password step (a separate budget would give 10^6 free guesses), and the
throttle key is `factor-challenge:<ip>:<accountId>` — keyed on the **account**, unlike sign-in's,
which carries the email. A test draining `auth_attempt` by address alone will miss it.

**The lock is read here as well as written** (27 Aug 2026, review). The factor step checks `locked_at` as well as incrementing `failed_attempts`; without the check `AccountLockedError` is unreachable here and S-01's lockout state is dead. Two things a reader should know before
editing it: the counter enters this step at **zero**, because the password success that produced the
challenge cleared it, and the window admits five attempts against a five-minute challenge — so **ten
failures is not a state this step can reach on its own**, and the throttle, not the lockout, is what
makes 10^6 unwalkable. The factor step spends its own key, not sign-in's.

Task 27.5 adds FR-7 (UC-10): `POST /api/v1/account/password` behind `@RequiresAccount()`, with
`terminateOtherSessions` **opt-in** because the requirement says *where the user elects it*. Two
things it does not share with FR-6's reset. It spares the **current** session — "other" is the
word, and the session id comes from the request context, never the body, or a caller could
nominate which session to keep. And it revokes with a fourth `revoked_reason`, `password_changed`,
added by migration rather than borrowing `password_reset`: the column exists so support can tell
the causes apart.

**Every route that asks for the current password behind a session shares one throttle key**
(`reauthentication:<ip>:<accountId>`, §12.5.6) — this route and task 27.2's three password-gated
TOTP routes. A settings screen has one budget, not one per control. It
is **not** wired to FR-4's lockout: the caller already holds a session, and a mistype must not sign
them out of every device. Two consequences for tests: the key carries the **account id**, so a
drain matching an email address misses it; and a suite touching these routes more than four times
must drain between tests.

**`admitAuthAttempt` is the window, and there is one of it** (27 Aug 2026, review). Spend a window
with `admitAuthAttempt(tx, { key, now })` — never by hand. Written by hand, the count-record-compare shape **records the attempt before deciding**, which inverts
§12.5.6's rule that a refused attempt is not recorded: recording it re-arms the window on every
request, so a hammering client's block never drains — and the client hammering an auth route is
usually its owner, retrying after a mistype. `auth-throttle.spec.ts`
pins the property, and it is the only test in the file that can tell the two versions apart: a
refused attempt still throttles, so "the sixth is refused" passes either way.

**A fourth TOTP route needed its own key.** `POST /account/totp/confirmation` takes a *code*, not a
password, yet it mints ten recovery codes, so it needs a window too. It is now `totp-confirmation:<ip>:<accountId>`, its own segment so a fumbled enrolment
does not spend what the password change needs.

**A service that resolves ambient context must forward ALL of it.** Dropping one (as `TotpService` once dropped `clientIp` while `PasswordService` kept it) silently coarsens a throttle key, and nothing fails, because a coarser key still throttles.

Task 27.6 adds FR-8 (UC-11, UC-12): `GET /api/v1/account/providers`,
`POST /api/v1/account/providers/{provider}` and `.../removal`, behind `@RequiresAccount()`.
**A link BEGINS on task 24's public challenge route, unchanged** — that route builds an
authorization URL and needs no actor — and only the redemption is new and authenticated.
`SOCIAL_SIGN_IN_INTENT.LINK` tells the web tier which completion to return to. Both operations take
the current password on 27.5's key. **BR-ID-4 is `isLastCredential`**, one predicate over the
password row *and* the provider identities, counted inside the same transaction as the delete.

**Task 28.3 makes the user-facing-text rule a gate too, and the split between the two halves is
the point.** `message-content.spec.ts` checks the **corpus** — every string in
`packages/i18n/catalogues` that can become a `title` or a `detail`, in all three locales,
hermetically. That is what establishes *every error body passes the rule*, because every body the
filter can emit is one of those strings on one of its three paths. `test/problem-documents.e2e-spec.ts`
checks the **envelope on the wire**, which no static check sees: the content type, the `type` URI,
NFR-90's correlation id in the body agreeing with the `x-correlation-id` header, its derivation from
an inbound W3C `traceparent`, and the negotiated `content-language`. Neither is the other's
substitute.

**The detector is `findInternalIdentifiers` in `@easyesg/i18n`, and its shape is a lesson.** Kebab-case as a proxy for a problem-type slug flags `sign-in`, `e-mail` and Romanian clitics (`s-a`, `v-o`, `acceptat-o`), none a defect. **Match
the actual vocabulary where one exists and a shape only where none does**: slugs are handed in from
`Object.values(ProblemType)`, and the surviving shapes (spec identifier, `SCREAMING_SNAKE`,
`schema.table`, `snake_case`, stack frame) each scored zero false positives against all three
catalogues. A term that is a single lowercase word is skipped — `ProblemType` contains `conflict` and
`internal`, and matching those flagged the English `problem.conflict.title`, which reads "Conflict".

**A message key without a catalogue entry is invisible, and `message-keys.spec.ts` is why that is
now a gate.** `ProblemDetailsFilter` reads `detail` from `exception.messageKey` for a `DomainError`
and from `problem.<slug>.detail` for a framework exception — so text authored under the slug is
**dead** for a domain error. A missing key makes `translate` answer `undefined` and the
filter omit `detail`: right failure, silent failure, and NFR-79's second and third parts gone. The
i18n parity harness cannot see it, because it compares the three catalogues to each other. **Adding
a `DomainError` means adding its key to all three catalogues in the same change.**

Task 28.2 makes the permission model **checkable rather than conventional**, in two halves that
prove different things and are worth keeping apart:

- **`src/testing/route-permissions.ts`** holds one table: every route on the surface and the
  permission it declares. `route-permissions.spec.ts` walks `@Module`/`@Controller` metadata from
  `AppModule` — no container, no provider, no database — and compares the whole computed surface
  with `toEqual`. That shape catches three mistakes with one assertion: a **new** route with no
  declaration, a route whose permission **changed** (`GET /members` moving from OA to any
  authenticated account is a privilege escalation that compiles and passes every other test), and a
  route **deleted** while its row stayed, which is how such a table normally rots into fiction.
- **`test/route-matrix.e2e-spec.ts`** drives every tenant route × seven actors over real HTTP and
  **derives** the expected outcome from that same table. One table, two claims: a declaration
  nothing enforces is a comment, and enforcement nobody wrote down is the surface someone
  remembered. The matrix catches a guard regression the hermetic table cannot see, where every declaration is unchanged.

**Adding a route means adding a line to that table**, and there is no default: `@Public()`, `@RequiresAccount()`, `@RequiresRole(...)`, `@RequiresAdminRole(...)`, `@AdmitsAccountInSetup()`, `@AdmitsPendingLegalAcceptance()` or `@AdmitsVisitor()` (`PERMISSION` in `src/testing/route-permissions.ts` names the seven kinds), at class or method level. The entitlement axis is
deliberately not checked here — `@RequiresEntitlement` has no guard until task 54, and annotations
nothing can verify decay before their reader arrives.

**The matrix asserts authorization and nothing else**, which is what makes it affordable: a refused
caller is refused before the body is read, so every request goes out with `{}`. It distinguishes on
the **problem type**, never the status — `401` means both "no session" and "wrong password".

### Adding a column that holds a secret

Since task 27.1 there is one mechanism and the database enforces it (§12.5.6's secrets-at-rest row).

- **Is it recoverable?** If the application only ever *compares* the value, it is a hash and none of
  this applies — `password_hash` and every `token_hash` are deliberately plaintext-by-design, and
  encrypting a one-way digest protects nothing while adding a key whose loss is catastrophic. If the
  application must *read it back* — a TOTP secret, a provider credential — it is a secret at rest.
- **Declare the column as `identity.encrypted_secret`**, never `text`. The domain's constraint is
  what makes plaintext unrepresentable for every writer, `psql` included; a `CHECK` you write
  yourself is a fourth copy of a pattern that must not drift.
- **Seal and open at the persistence boundary**, through `SECRET_CIPHER` — never in a use case. The
  domain type is the secret; that it is stored encrypted is the store's business, exactly as OQ-50's
  epoch-ms conversion is.
- **Classify it** in `test/schema-invariants.e2e-spec.ts` (`ENCRYPTED_SECRET_COLUMNS`, or
  `PLAINTEXT_BY_DESIGN_SECRET_COLUMNS` with the reason). A column named `%secret%` or `%password%`
  that is in neither fails the gate — which is the point, and the reason the gate exists rather than
  a review note.
- **`open` throws.** Do not catch it into a falsy value: a secret that will not open is a wrong
  `SECRET_ENCRYPTION_KEY` or a corrupt row, and answering "no secret" turns an operator
  misconfiguration into what looks like a mistyped code.

### Adding a table inside a filing

A tenant table with a foreign key into `core.report` or `core.reporting_period` is **inside a
reporting period's lock**, and FR-22 makes a locked period read-only. Attach the guard in the same
migration:

```sql
CREATE TRIGGER refuse_locked_write BEFORE UPDATE ON core.<table>
  FOR EACH ROW WHEN (OLD.<status or lock column> = ...) EXECUTE FUNCTION core.refuse_...();
```

— or add the table to `LOCK_GUARD_EXEMPT_TABLES` in `test/schema-invariants.e2e-spec.ts` with its
reason. The gate fails a table that is in neither (task 31.4).

**The risk it guards is not a trigger being removed; it is a table being added without one.** Task
31.4 declined a `core.report_snapshot` because FR-22's lock already carries the guarantee that a
locked period and an export cannot disagree — so the lock reaching every table inside a filing is
the argument that decision stands on, and it had to become a gate rather than a review property.
**Task 34's disclosure store is the case it was written for**: it hangs off `core.report`, and without the guard a locked period's values would stay editable with nothing failing.

Reachability is the **foreign key**, not a list of names, so a table joins the rule by being
modelled rather than by being remembered.

### Adding an audited table

Attach the capture trigger in the same migration and add the table to
`FIELD_AUDITED_TABLES` in `test/schema-invariants.e2e-spec.ts` — or to `UNAUDITED_TABLES` with a
reason. The gate fails a table that is in neither, because an unaudited table produces no error,
just a gap nobody can see later.

**And say whose its trail is** (task 282; §12.5.6's task-282 row (4)). `field_change_report_scope` is the one policy that
narrows the trail for a monitor's officer, and a table it does not name is shown to them whole. So a table a report
reaches is given an arm in that policy, and any other is added to `TRAIL_OUTSIDE_REPORTS` in the same suite; the gate
fails a captured table in neither, and one in the list that a foreign key joins to the report.

**"A table" means a tenant table anywhere, not a `core` table** (25 Aug 2026, task 25.1). It uses the same two clauses the RLS rule does: in `core`, **or** carrying `organization_id` — `identity.membership` is the first tenant table outside `core`.

```sql
CREATE TRIGGER capture_field_change AFTER INSERT OR UPDATE OR DELETE ON core.<table>
  FOR EACH ROW EXECUTE FUNCTION core.capture_field_change('organization_id', 'updated_at');
```

**The table needs an `id uuid` column, and nothing tells you so.** The function resolves the record
it is describing with `coalesce(after ->> 'id', before ->> 'id')::uuid`, so a composite primary key
with no `id` attaches cleanly, migrates cleanly and fails on the first write — a plpgsql body is not
validated at creation. §7.9's `uuidv7()` convention is load-bearing here, not merely conventional.

**Ignore a column the request path touches on every request.** `identity.membership.last_active_at`
is in the ignore list because `AuthGuard` writes it on a member's requests, and capturing that would
make the system's highest-volume writer a writer of its highest-volume audit table — to record that
somebody was present. FR-54 is about who changed a *value*. `AuthGuard`'s write is at a five-minute grain in its own short transaction (`MEMBER_ACTIVITY_STORE`; §12.5.6's last-activity row, 28 Sep 2026).

`TG_ARGV[0]` names the tenant column — `id` for the tenant root, `organization_id` everywhere else.
`TG_ARGV[1..]` are columns to ignore. The comparison is over `jsonb` row images, so no table needs
its own plpgsql.

**Two traps this function has already sprung**: a plpgsql body is not validated at creation, so a missing function inside it (`akeys(hstore(...))`) applies cleanly and fails on the first write; and backticks inside a SQL comment close the TypeScript template literal the migration is written in.

**Three layers deny, in this order**, and only the first two are visible in a normal test: privilege
(`esg_app` holds `INSERT, SELECT`), then RLS (no UPDATE/DELETE policy, so even the owner matches
zero rows and gets `UPDATE 0` rather than an error), then the triggers. To see a trigger fire you
must lift the first two — which `append-only.e2e-spec.ts` does inside a rolled-back transaction,
because a trigger that never fires looks exactly like one that was never created.

## Persistence — AD-14's five constraints

1. `synchronize: false` permanently. Migrations are **hand-authored SQL** in TypeORM migration
   classes; generated ones read RLS policies, grants and `uuidv7()` defaults as drift and revert them.
2. Every tenant query on the request's `QueryRunner` (above).
3. **Two `DataSource`s** — `coreDataSource`, `billingDataSource`, with `audit` entities on both so
   an outbox row commits in the same transaction as the billing state change. A **third**,
   `migration.data-source.ts`, runs the migrations and is not one of them: it connects as
   `esg_migrator`, a role the runtime never holds (§7.6, §7.7). **Two is the contexts; `core` holds two pools on the
   api since task 300** (§12.5.6's task-300 row). A connection held for a request's length — the guard's transaction, a
   read under a support-access grant — comes from `REQUEST_DATA_SOURCE`; a store opening a transaction of its own takes
   `CORE_DATA_SOURCE`, **and calls no other such store from inside it**. Put both on one pool and ten requests at once
   each hold a connection and wait for another none gives back. Every pool waits five seconds for a connection, then
   fails; `test/connection-pools.e2e-spec.ts` holds all three.
4. `numeric` stays a **string** (NFR-58). A `transformer` calling `parseFloat` is the failure mode.
5. `RETURNING old.*, new.*` is raw `queryRunner.query()` — not expressible in the query builder.
   **Per-field capture itself is a trigger, not an application function** (AD-14 amended 20 Aug
   2026): a function must be called, and a plain `UPDATE` would bypass it silently.

### Migrations — five things that cost time to rediscover

- **`migrations` is an explicit array, not a glob** (`persistence/migrations/index.ts`). A
  `*{.ts,.js}` glob also matches the emitted `.d.ts` files, and a history assembled by filesystem
  order is not reviewable. Adding a migration is two edits — the file and one line — and
  `index.spec.ts` fails if the second is forgotten.
- **Schema-qualify every object.** TypeORM's postgres driver does not set `search_path`, so an
  unqualified `CREATE` lands wherever the migration role's default points — `public`, here. That
  is a silent wrong answer, not an error.
- **The datasource module may export exactly one `DataSource`.** `CommandUtils.loadDataSource()`
  walks every export and refuses when more than one matches, so adding `export default` beside the
  named export fails with "must contain only one export of DataSource instance" — naming the same
  object twice.
- **`name` is gone from `DataSourceOptions` in TypeORM 1.1.** It was a 0.3-era `ConnectionManager`
  leftover; naming a connection is now `@nestjs/typeorm`'s `TypeOrmModuleOptions.name`. Every
  pre-1.0 example still puts it in the options object.
- **The ledger schema is bootstrapped by `init.sh`, not by a migration.** `MigrationExecutor`
  creates its table before executing anything and never calls `createSchema`, so a ledger schema
  created by a migration could never be created at all.
- **Storage is `timestamptz`; the wire is epoch-ms** (OQ-50, closed 19 Aug 2026). The conversion is at the row-to-DTO boundary (root `CLAUDE.md`, "Time is an epoch-millisecond integer"). `test/schema-invariants.e2e-spec.ts`
  fails on a naive `timestamp` column, and on a `date` with no `_tz` sibling (NFR-34).
- **`test/` is inside `tsconfig.json`'s program, and `rootDir` lives in `tsconfig.build.json`.**
  Three constraints meet here: `rootDir: ./src` in the base puts test/ outside the program
  (TS6059), omitting rootDir breaks ts-jest which demands one whenever outDir is set (TS5011), and
  a separate test tsconfig hides test/ from ESLint's project service, which discovers
  `tsconfig.json` only. Do not "tidy" this back.
- **`queryRunner.query()` returns a different SHAPE per SQL command, and nothing warns you.**
  `SELECT` and `INSERT ... RETURNING` give you the rows; `UPDATE ... RETURNING` and
  `DELETE ... RETURNING` give you `[rows, rowCount]` — TypeORM builds `raw` with a switch on the
  driver's `command`. So the identical `RETURNING` clause reads as `rows[0].id` after an INSERT and
  as `undefined` after an UPDATE, with no error where you wrote it: it surfaces later as a
  `TypeError` on a property of what should have been a row. Normalise with `returnedRows` (`persistence/returned-rows.ts`) rather than remembering which command you are in.
- **`EntityManager.query` and `QueryRunner.query` take their row type differently, and neither
  spelling works for the other.** `EntityManager.query<Row[]>(sql, params)` is generic and
  unoverloaded, so a trailing `as Row[]` is flagged by `no-unnecessary-type-assertion`.
  `QueryRunner.query` carries a `useStructuredResult` overload, so a type argument selects the wrong
  signature (TS2558) and the assertion is the only form. Same call, two spellings, each forced —
  `membership-store.repository.ts` and `account-store.repository.ts` are the two worked examples.
- **jest hands a test a *copy* of `process`**, so `process.loadEnvFile()` in a spec mutates a
  sandbox and real credentials never arrive — the symptom is a SASL error naming the password,
  which reads as a database fault. Load env before jest starts, as `db:invariants` does.

## Secrets are split per entrypoint

`AUTH_PASSWORD_PEPPER` (§9.1) is read by the **HTTP** tier and `EMAIL_PROVIDER` by the **worker**,
and each throws at boot when its own is missing. That is least privilege rather than tidiness: the
api hashes passwords and never sends mail, the worker sends mail and never hashes, and neither
should hold a secret it has no caller for. `AccountModule` splits its providers on `MODE` to make
it so, the way `OutboxModule` already splits the dispatcher.

**`UNSUBSCRIBE_SIGNING_KEY` (task 52.2.2) is held by both entrypoints**, each with a caller: the worker signs FR-169's
link into an optional email, the HTTP tier checks it when the link is followed. `HmacUnsubscribeTokens` throws at boot
without it (at least 32 characters). Its lifetime is its own — a rotation only makes links already sent unusable —
which is why it is not a label on any other secret.

`SECRET_ENCRYPTION_KEY` (task 27.1) joins the HTTP tier's list, and it is the one secret that is
**also** read outside the tier: **the worker holds it since task 50.1.4**, which gave it a caller — the
notification store seals the link a verification, reset or invitation email carried (§12.5.6's task-50.1
row (15)) — `admin:provision` seals with it, and `db:migrate` needs it only when
rows already hold a plaintext secret to convert — a fresh database needs none, which is why CI's
migrate step passes none. It is deliberately not derived from `AUTH_ADMIN_SECRET`: rotating a session
secret costs one forced refresh and no data, while rotating this one makes every sealed column
unreadable until re-encrypted, so one variable for both would make the cheap rotation silently
perform the expensive one.

Neither has a default, and `EMAIL_PROVIDER`'s absence is deliberate: the `log` adapter writes a
recipient address and a verification link into the application log, which NFR-30 forbids of a
production pipeline — so a deployment that has not chosen a provider fails to start rather than
logging personal data for months. `emit-openapi.ts` runs in `preview` mode and instantiates no
provider, so the hermetic gates still need no secrets.

## The two things called "contracts"

| | |
| --- | --- |
| `src/contracts/` | In-process **port** surface — ports, events, shared types. Imported by `modules/**`. This is what enforces DR-1 |
| `@easyesg/contracts` | The **wire** contract — generated OpenAPI client, for `apps/web` and `apps/admin`. `apps/api` *produces* it and must never import it |

Say "the port surface" or "the contracts package"; never the bare word. `contracts-is-a-leaf`
forbids `src/contracts/` importing `app/`, `modules/` or `infrastructure/` — it is the shared kernel
every context depends on, so anything it reaches for becomes a transitive dependency of `core`.

## Wire conventions

- **Success is enveloped, errors are not.** `GlobalResponseInterceptor` wraps in
  `ResultObjectDto`/`ResultListDto`; failures leave `ProblemDetailsFilter` as RFC 9457
  `application/problem+json`. Controllers return plain data and never build either.
- **Bypasses exist and are load-bearing**: explicit 204, `StreamableFile`/`Buffer` (FR-53 needs a
  byte-identical re-download), and anything already wrapped.
- **Never throw `HttpException` from domain or use-case code.** Throw a `DomainError` subclass with
  a registered problem type; mapping a domain failure to a status is an adapter concern.
- **Pagination** is the compact format, opt-in per handler via `ListQueryInterceptor`:
  `?filters=f,v1,v2|f2,v3&order=f,asc&page=1&onpage=25`. `onpage=-1` only on routes marked bounded.
- **Time**: instants are `EpochMillis`; anything whose answer changes with timezone is a
  `LegalDate` (see `contracts/types/time.ts`).
- **No user-facing text in code, and this tier is where it gets resolved.** DTOs and errors carry
  message *keys*; wording lives in the committed catalogues under `packages/i18n/catalogues`
  (OQ-43). The API
  resolves them server-side against the locale negotiated from `Accept-Language` (OQ-46), so an
  envelope message carries `key` **and** rendered `text`, and a problem document carries a
  resolved `title`/`detail`. **A missing key omits the member rather than falling back to the
  slug**, which would put an internal identifier on the wire; RFC 9457 makes every member optional. The rule itself is root `CLAUDE.md`'s, "User-facing text carries no internal identifiers".

- **This process pads every word it resolves when `EASYESG_PSEUDOLOCALE=1`** (task 51.3; §12.5.6's
  task-51.3 row). UX-94's +40% harness measures whether a layout survives translation, which needs the api's words padded too — otherwise a notice's wording and every question on S-07 are measured at Romanian length inside a padded screen. **Two paths, because there are two catalogues**: `app/messages/catalogue.ts` expands
  at `initialiseCatalogue`, and the disclosure catalogues expand in `pair()`, the one function all
  eighteen of them cross (`localization/constants/disclosure-catalogues.ts`). The flag is read once per
  process, so the browser suite runs **a second api** carrying it and points only the padded web server
  at it — padding the shared one would pad what `identity` and `admin` assert against. It says so at
  `warn` on boot; a padded process must never be mistaken for the real one while reading a log.

- **Every category's wording is a gate, not a habit** (task 51.3). `app/messages/notification-wording.spec.ts`
  holds every category registered in `config/seed` to what its published channels need — for `email` the
  parts `renderEmail` refuses to send without (`email.{subject,preheader,heading,intro,action,reason}`,
  task 225) and the words every email shares, `name` and `in_app.{title,body}` for `in_app`, `action`
  optional because the centre omits an absent member — and every `*_TEMPLATE` constant under `modules/` to
  the same email parts, in all three locales. A category is configuration and needs no deploy (AD-4), so one can arrive with no
  catalogue edit: `renderEmail` throws, but only on the worker, only when a notice is sent, and only for
  that recipient's locale. **A template is not always a category** — `PASSWORD_SETUP_TEMPLATE` has no
  artefact — which is why the constant is read as well as the seed.

- **`DomainError` takes a message key and params, never a sentence.** The key is passed to
  `Error` so logs and traces still identify the failure — that surface is developer-facing and
  stays untranslated on purpose.

- **Cross-tree imports use `@api/*`, never a `../../` climb** (added 20 Aug 2026, task 19
  review). `@api/*` maps to `src/*`; one level up (`../dto/x`) stays relative, because that is a
  within-module neighbourhood reference. Enforced by ESLint (`no-restricted-imports`, gitignore
  patterns) — and NOT `@/*`, because `tsconfig.boundaries.json` is one resolver shared by every
  workspace and `@/*` is apps/web's there (`~/*` is admin's). It also keeps `@api/contracts/…`
  (the port surface) visually apart from `@easyesg/contracts` (the wire package).

  **tsc does not rewrite aliases in emitted JS**, so the alias is carried by five surfaces, and
  each has a guard: `postbuild` runs `tsc-alias` so `dist/` holds plain relative requires (the
  image runs `node dist/main.js` with no runtime dependency — verified by grepping dist for
  `@api/` after build); both jest configs restate it as `moduleNameMapper`;
  `tsconfig.boundaries.json` carries it for dependency-cruiser, guarded by `api-no-unresolvable`
  — without that rule a dropped mapping would not fail the boundary rules, it would make them
  **silently stop matching** — and by the `controllers-not-to-use-cases` fixture, which violates
  through the alias on purpose; `nest start --watch` works because @nestjs/cli registers
  tsconfig-paths for the process it spawns (verified 20 Aug 2026, not assumed). The **TypeORM
  CLI and seed runner have no registration at all**, which is why the files they load — the
  migration datasource, every migration, `seed-configuration*` — are lint-banned from the alias:
  an `@api/` import there fails at run time in whichever environment migrates first.
- **A closed vocabulary is declared once, as an `as const` object with a derived union — never
  scattered string literals.** The rule and its two exceptions are root `CLAUDE.md`'s ("A closed vocabulary is declared once"), where it moved on 21 Aug 2026. Here, a contract surface is derived from the object, so a reordering is a diff `openapi:check` fails on; `ACCOUNT_STATUS`, `APP_MODE`, `ProblemType`, `LOG_EMAIL_PROVIDER` and `SESSION_REVOKED_REASON` are this package's instances, `MessageType` predates the rule; and the migration-SQL exception lands only here, paired with a `CHECK` constraint holding the same vocabulary — the object and the constraint are two copies changed together by hand.
- **The catalogue must be initialised before anything serves.** `use-intl` and every current
  FormatJS release ship ESM only, and this app is CommonJS (OQ-48), so `initialiseCatalogue()`
  bridges with a dynamic `import()` and is awaited in both entrypoints. Forgetting it does not
  crash — every message silently vanishes — so it logs once at error level. Jest needs
  `NODE_OPTIONS=--experimental-vm-modules` to execute that import, which is why the `test` script
  sets it.
- OpenAPI is **3.1** only because `document.factory.ts` calls `setOpenAPIVersion('3.1.0')` —
  `DocumentBuilder` defaults to 3.0 and nothing fails loudly if the call is removed.
- **Swagger UI is served at `/docs`** (raw document at `/docs-json`), mounted in
  `configureHttpApp` over the same `buildOpenApiDocument` output the CI gate diffs — one
  generator, two consumers, and `docs.e2e-spec.ts` asserts the served document deep-equals the
  committed contract so the two cannot drift. Outside `/api/v1` like `health`, so it is an NFR-16
  allowlist entry; whether the production edge exposes it is task 71's routing decision, taken
  there rather than behind a config flag here.

## Before you call it done

- **Load `nestjs-best-practices` and read it against the diff.** Not recalled — opened. The gates
  prove code runs; they say nothing about whether it belongs, and every finding a review has raised
  here was invisible to all seventeen of them.
- **Load the official NestJS skill the change reaches, too** (20 Nov 2026): `nestjs-feature` for a
  controller or DTO, `nestjs-data` for a repository, entity or migration, `nestjs-testing` for a
  spec, `nestjs-production` for configuration, logging, health, throttling, OpenAPI or shutdown,
  `nestjs-auth` for identity. They target Nest 12 and ESM; this app is Nest 11 and CommonJS, so a
  Nest-12-only API or a package §12 does not pin is declined by name — root `CLAUDE.md`, "Project
  skills", lists them.
- **Load `one-idea-per-file` too** (task 132) whenever a use case, service, controller, repository
  or consumer is added or grows — one behaviour per file, a vocabulary whole. The folder skill does
  not reach this app.
- **Record a rule considered and declined, with its id and reason, in the build-log entry** — root `CLAUDE.md`, "Project skills", says why.
- **Where the skill and the architecture disagree, the architecture wins** (root `CLAUDE.md`, "Project skills"). `error-throw-http-exceptions` is the standing example: it asks for `HttpException`, which this codebase forbids from domain or use-case code. Decline it by name rather than silently.
- **Measure the database claims, do not reason about them.** `EXPLAIN` the queries a task adds; at
  these table sizes the planner prefers a sequential scan, so confirm an index is *usable* with
  `SET enable_seqscan = off` rather than concluding it is missing.
- **Then the run the root file's "Closing a task" calls for**, and the build-log entry, which is half of what "finished" means. Never `pnpm gates` followed by `pnpm gates:clean`:
  the second wraps the first, so that is the same set paid for twice.

## Boundary rules

Ten, in `.dependency-cruiser.cjs`: `core-not-to-billing`, `billing-not-to-core`,
`api-no-unresolvable`, `controllers-not-to-use-cases`, `cross-cutting-not-to-modules`,
`api-not-to-contracts-package`, `contracts-is-a-leaf`, `domain-free-of-frameworks`,
`email-port-behind-notification`, `no-circular`.

**`email-port-behind-notification` is AD-11's one mail path** (task 49.2): nothing under `modules/` but
`platform/notification` may import `EmailPort` or the email adapters. A module that has mail to send
raises a notice through `NOTIFICATION_PORT`, or — since task 50.1.4, for a handler on the worker whose
producer held no request transaction — hands it to `NOTIFICATION_DELIVERY`, which the notification module
exports in worker mode. Either way it is recorded, and FR-170's delivery evidence and FR-171's suppression
have one place to live and reach every notice at once.

All ten have a fixture in `tools/prove-boundaries.sh` proving they reject a real violation. Keep
that true: if you add or edit a rule, add its fixture in the same change. A rule that matches nothing looks exactly like one that passes: dependency-cruiser matches npm dependencies by *resolved* path, so `^@nestjs` never matches `node_modules/@nestjs/...` (`domain-free-of-frameworks`'s first run). **And the config's `exclude` drops what it matches before any rule sees it** (task 202): unanchored, `(^|/)(dist|coverage)/` hid every package whose entry file sits under `dist/` — `bullmq` passed a use case for that reason — so it is anchored to the workspace's own outputs.

## Before you add a route

- It belongs to a module that already owns its FR range (§17.5). If it seems not to, that is a
  question, not a judgement call.
- The active organization comes from the **session** — never a path segment, header or token claim.
  An `{id}` in a tenant path is a second, contradictory source of tenancy.
- Nothing long-running in the request tier (AD-10). Long work is `202` + job id, enqueued **through
  the outbox** — `api` never enqueues directly.
- Gate it with one of the seven permission decorators — `@Public()`, `@RequiresAccount()`, `@RequiresRole(...)`, `@RequiresAdminRole(...)`, `@AdmitsAccountInSetup()`, `@AdmitsPendingLegalAcceptance()` or `@AdmitsVisitor()` — at
  class or method level, and **add its line to `src/testing/route-permissions.ts`**. The decorator
  applies its own guard, so there is no second thing to remember; the table is what makes the
  *choice* reviewable in one place instead of inferred from a decorator three directories away.
  Since task 28.2 a route declaring none fails `route-permissions.spec.ts`, so "closed by default"
  is a gate rather than a review property.
- Gate it with `@RequiresEntitlement(key)` or record why it needs no key. A gated route also takes its line in
  `src/testing/entitlement-seams.ts`, whose spec fails a decorated route the list omits and a listed one that is not
  decorated (task 54.2).
- **No `default:` on a request DTO's `@ApiProperty`/`@ApiPropertyOptional`.** openapi-typescript
  treats a property carrying a default as always present and emits it **required**, so the generated
  client obliges every caller to send a field the schema's own `required` list omits. State the
  default in the `description`, where a reader needs it, and apply it in the use case, where it can
  actually be applied. Gated hermetically by `src/infrastructure/openapi/contract-shape.spec.ts`,
  which walks every schema a `requestBody` points at (task 32.3). A default on
  a **response** property is a different claim and is untouched by the rule.
- A list handler returns a bare array and is annotated `@ApiListResponse(Dto, …)`. Annotating it
  `@ApiOkResponse({ type: [Dto] })` publishes a contract saying the body IS an array, while
  `ResultListDto` arrives — the generated client then reads `response[0]` where `response.objects[0]`
  is.
- Regenerate and commit the spec: `pnpm openapi:check` fails otherwise. It compares the working tree
  to the index, so **staging the regenerated files is what makes it pass** — the gate is "the spec
  in the commit matches the source in the commit", not "the spec is unchanged".
