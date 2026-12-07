# Release checklist — the items a gate cannot run

What a person checks by hand before a release, because no gate can. Each item names the requirement it verifies and
why it is manual. A release is not cut while an item below is unchecked or failed; a failure is a defect against the
named requirement, filed before the release goes out.

## The Excel export in Microsoft Excel (NFR-20, T-12)

**Why by hand.** NFR-20 requires the EFRAG Digital Template exports to open *"without a repair prompt in Microsoft 365,
current Excel and LibreOffice Calc"*. LibreOffice Calc is the automated gate (`apps/api/test/xlsx-export.e2e-spec.ts`,
task 46.2, run by `pnpm e2e` in CI); Microsoft 365 and desktop Excel cannot be driven on a Linux runner, because
server-side Office automation is unsupported there (`architecture.md` T-12). Naming what the gate does not cover is
part of the gate's deliverable, not a caveat on it.

**Produce the files.** On the release candidate, against a seeded environment, export the golden report
(`config/golden-reports/bakery-2026/`) to Excel once in English and once in Russian, and one FY2025 report — which pins
template `1.2.0`, the release with no Footnotes sheet — once in English.

**For each file, in Microsoft 365 (Excel on the web) and in current desktop Excel on Windows:**

1. It opens with **no repair prompt** and no *"We found a problem with some content"* bar.
2. **The formulas compute on open**: *Social Disclosures* D137 shows the turnover rate (5 ÷ 49, about 10.2%, for the
   golden report) and D143 the accident rate (4), not `-`. Excel honours the file's `fullCalcOnLoad`; a dash there means it did not.
3. **The dropdowns work**: on *General Information*, the legal form, the NACE code and the country cells open their
   lists, and the written values are entries of them (no invalid-data marker when *Circle Invalid Data* is used).
4. **The named ranges are intact**: *Formulas ▸ Name Manager* lists EFRAG's names, `Assets` among them, none newly
   `#REF!`.
5. **The template's own checks read as the report says**: the *Table of Contents & Validation* sheet's status column
   reads as `expected.json` says it does in Calc — every answered section `OK`, B1's identifier line `MISSING VALUE`
   (no scheme for an IDNO) — and B1's omitted-disclosures list names the omitted section.
6. **The notes are readable**: on `1.3.0`, the *Footnotes* sheet shows each footnote with the cell it explains chosen
   from EFRAG's list; on `1.2.0`, each noted figure carries a cell note that opens on hover.
7. **The file's properties** (*File ▸ Info*) name the export's language and the person who asked, and the application
   recorded is the platform.

Record the Excel build numbers checked, and the outcome of each item, in the release's notes.

## The legal documents and the operator they name, before the pilot (FR-205, NFR-5, NFR-23; task 75)

**Why by hand.** The terms of service, the privacy notice and the cookie policy are drafted in the repository and
published **provisional** (`architecture.md` §12.5.6's task-75 row (6)); whether they are lawful is counsel's judgement,
and the operating company's registered details are a fact only the owner holds (row (7)). Neither is a property a gate
can test. **This item binds the release that opens the pilot (task 48)** — until then each page says it is provisional,
and the operator named is the seed's temporary *EasyESG SRL*. **Version 1.0's approval was reported on 30 Oct 2026**
(project owner, task 226): `provisional` is `false` and the effective date stays 13 Oct 2026, so step 2 is done for it;
what step 1 also asks, and the reviewers' names, still go in the release's notes. A later version goes through both.

**Before that release:**

1. **Counsel has approved the three documents in Romanian, English and Russian** — the Russian by a Russian-speaking
   reviewer, each locale on its own (NFR-23) — and has said which locale's text binds, if any: the documents state none,
   by row (6). Counsel has also said whether Law No. 195/2024 requires a data protection officer for this processing; if
   it does, the contact A-21 holds is theirs.
2. **The approved text is in the catalogues** (`apps/web/src/messages/{ro,en,ru}.json`, namespace `legal`), and
   `packages/i18n/src/legal-standing.ts` gives each document its version, its effective date as a calendar day in
   Chișinău, and `provisional: false` — so no page shows *Versiune provizorie* any more. **A version moved here sends
   every account that accepted the earlier one to S-43 to accept again** (task 195), and a registration open across the
   release is refused and reloaded — which is what a changed text calls for, and nothing a release should do by accident.
3. **A-21 holds the operating company** — its registered name, IDNO, registered address and data-protection contact,
   not the seed's *EasyESG SRL* and IDNO `1099600012345` — and its change attribution names the operator who saved it.
   The terms and the privacy notice, read with no session, show the same four facts.
4. **What the privacy notice says of the deployment is still true of it**: the hosting region (NFR-27); the email
   provider's location — the notice states the pre-launch exception NFR-27's amendment allows, so if the pilot counts
   as production, that sentence goes or the provider moves; and the retention periods (FR-207 behaviour 7).
5. **The supervisory authority** the privacy notice names — the National Center for Personal Data Protection of the
   Republic of Moldova — is current, and counsel has said whether its address belongs on the page.
6. **The registration screen's sentence** opens both documents it names, in each locale.

Record the approval — its date and its reviewers — the versions and effective dates published, and the operator's
details as saved, in the release's notes.

## The help centre's starter library, before the pilot (FR-61, NFR-23; task 76)

**Why by hand.** The six help topics and six articles the store starts with (`config/seed/help-topic.*.json`,
`help-article.*.json`) were drafted in the repository by the people who built the product, not by the content team
(`architecture.md` §12.5.6's task-76 row (7)). Whether an article answers its question in the reader's own terms, and
whether its English and Russian read as written rather than translated, is an editor's judgement, not a property a gate
can test. The store already refuses what it can judge — no Romanian, a half-written locale, an internal identifier, an
HTML tag (row (3)). **This item binds the release that opens the pilot (task 48).**

**Before that release:**

1. **Each article says only what the platform does in that release** — the sections it names, the exports it offers, the
   way a period locks — read against the product, not against the article's memory of it.
2. **The content team has reviewed each topic and article in Romanian, English and Russian**, each locale on its own
   (NFR-23), and republished what it changed on A-03 (67.5). The loader keeps a version an operator published, so no
   later seed run undoes the review (task 172).
3. **No plan copy is published that names a plan the billing catalogue does not hold** — plan copy is 53.3's, keyed by
   the codes 53.1 creates.

Record the reviewers and the articles each signed off in the release's notes.

## Support requests and the privacy notice's version 1.1, before the pilot (FR-212, FR-205, FR-207; task 77)

**Why by hand.** A request to support is delivered to the address the `support_channel` artefact holds, seeded with
`ajutor@easyesg.md` (`architecture.md` §12.5.6's task-77 row (5)); whether that mailbox exists and a person reads it is a
fact about the operator, not the build. The privacy notice says what a request keeps as version **1.1, provisional** until
counsel approves it (row (11)), as version 1.0 was until task 226. **This item binds the release that opens the pilot
(task 48).**

**Before that release:**

1. **The support address is a mailbox someone reads**, and a request sent from S-34 on the release candidate arrives in
   it, in Romanian, with its reference in the subject and the reader's address as its Reply-To — so pressing *Reply*
   writes to the reader. A different address is published to the `support_channel` artefact, not edited in the seed.
2. **Counsel has approved version 1.1 of the privacy notice** in Romanian, English and Russian — what a support request
   keeps, why and for 24 months — and `packages/i18n/src/legal-standing.ts` gives it `provisional: false` and the date
   counsel sets. Every account that accepted 1.0 is sent to S-43 to accept 1.1 (task 195).
3. **The data-subject request check is in the runbook** (73.3): a request is acted on only once it is confirmed from the
   address registered on the account it concerns (FR-207 behaviour 2).
4. **The promise S-32 and S-34 make is one support keeps** (task 228; §12.5.6's task-227 row (5)): the `support_channel`
   artefact's working days, office hours and reply within 9 working hours are what the people answering work to, and
   its holidays — seeded for 2026 and 2027, **provisional** — are checked against the Labour Code's article 111 on
   legis.md and the government's decisions moving days off, with Chișinău's city day (14 October) kept or dropped as
   support's own office observes it. A correction, and each next year's days before that year begins, are published to
   the artefact, not edited in the seed; past the last listed year every weekday counts as working.

Record the mailbox checked, the reference of the test request, counsel's approval of 1.1, and who checked the holidays
against which text, in the release's notes.

## Monitoring access and the privacy notice's version 1.2, before the pilot (FR-218 … FR-220, FR-205; task 246)

**Why by hand.** A client's Organization Administrator may let a monitoring organization — a bank following its
borrowers — read a report as it is filled in, drafts included (`architecture.md` §12.5.6's task-246 row (1);
`design_spec.md` OQ-29). The privacy notice says so as version **1.2, provisional**, drafted by the people who built the
product; whether that wording is right in law is counsel's to say, and no gate can. **Monitoring access is built, tested
and live wherever the build is deployed, with no flag** (row (1)), so this item is the hold: **it binds the release that
opens the pilot (task 48)**, and no real client grants a monitor access before it is done.

**Before that release:**

1. **Counsel has approved version 1.2 of the privacy notice** in Romanian, English and Russian — that an organization the
   client's administrator approves reads the report it is shown as it is filled in, unfinished answers included, and
   cannot change it; the record of who opened it; and the basis given — and `packages/i18n/src/legal-standing.ts` gives
   it `provisional: false` and the date counsel sets. Every account that accepted an earlier version is sent to S-43 to
   accept 1.2 (task 195). 1.2 carries 1.1's support requests, so this item and the support item's second point are
   approved together.
2. **Counsel accepts or sets how long the record of openings is kept.** The draft says *without a time limit*, which is
   what the build does — `audit.monitor_report_opening` is append-only and nothing purges it (row (2)). A period counsel
   sets is a migration and a job, not a change of wording alone.
3. **Counsel says whether the notice must also name advisory firms.** A client's Organization Administrator has been
   able to let an advisory firm work in its reports since tasks 116 … 121, and no version of the notice names a firm
   among the recipients. Found while drafting 1.2 and not widened there (task 246's build-log entry); if counsel says
   it must, the wording joins 1.2 before approval rather than becoming 1.3 after it.

Record counsel's approval of 1.2, the retention decided and the answer on advisory firms, in the release's notes.

## The help centre's downloads, before the pilot (FR-61, NFR-23; task 234)

**Why by hand.** The nine files S-32 offers to save — the data checklist, VSME in one page and the energy worksheet, each
in Romanian, English and Russian (`config/downloads/`, written by `tools/write-help-downloads.mjs`) — were drafted by the
people who built the product, like the starter library above (`architecture.md` §12.5.6's task-234 row). The store
refuses a file whose digest differs from its artefact, and `help-downloads.artefact.spec.ts` holds the worksheet's factors
to the latest factor set the seed carries; neither can say whether a checklist asks for the right documents or whether a
page reads as written in its language. And the worksheet does not follow a factor-set publication made on A-05 after the
release (task 266). **This item binds the release that opens the pilot (task 48).**

**Before that release:**

1. **Each file says only what the platform does in that release** — the sections the one-page summary names, the
   documents the checklist asks for, the sources and units the worksheet lists — read against the product.
2. **The content team has reviewed each of the nine files in its language** (NFR-23), and any change is made in the
   generator's sources and the files written again, never edited by hand: the digest in the artefact must move with the
   file.
3. **The worksheet's factors are the factor set in force on the release candidate.** Until task 266 makes it follow a
   publication, a factor set published on A-05 after the release leaves the worksheet computing with the one before;
   whoever publishes one says so in its notes and regenerates the worksheet in the next release.

Record the reviewers and the files each signed off in the release's notes.
