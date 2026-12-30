# ESG Platform — Interface and Interaction Design Specification (MVP)

| Field | Value |
|---|---|
| Document ID | design_spec.md |
| Version | 1.0 |
| Status | Consolidated baseline |
| Date | 2026-08-17 |
| Consolidates | *ESG Platform Interface and Interaction Design Specification (MVP)* (primary source); *ESG Platform Use Case Register (MVP)* (UC identifiers); *ESG Platform Functional Requirements (MVP)* (FR identifiers); *ESG Platform System Actors (MVP)* (actor codes) |

---

## 1. Purpose and scope

### 1.1 What this document is

This is the canonical design specification for every human-facing surface of the ESG Platform: the tenant application, the administrative console, the generated documents, and notifications. It states what the interface must do and why, in terms that survive a change of framework, component library or visual identity.

### 1.2 What this document is not

It is not a visual style guide, a page-by-page mockup set, or a component library implementation. It defines the rules a mockup must satisfy and the contract a component library must fulfil. Pixel values, brand colour values and font families are deliberately absent from the source material and therefore absent here; they are supplied by the visual identity layer (§11.2) and swapped without touching this document — including, where required, by substituting the Moldovan state design system wholesale (§11.7).

### 1.3 Normative conventions

- Design rules carry the stable identifiers `UX-n` and use *shall*. They are citable from designs, backlog items and review checklists, and are not renumbered once assigned. All `UX-n` identifiers in this document are reproduced verbatim from the source specification.
- Screen identifiers are `S-nn` for tenant screens and `A-nn` for administrative screens, reproduced verbatim.
- Use cases are `UC-01 … UC-235`. Functional requirements are `FR-1 … FR-173`, `FR-177` and `FR-190 … FR-229`. Non-functional requirements are `NFR-1` … `NFR-93`, `NFR-95` and `NFR-106` … `NFR-111` (MVP) and `NFR-94`, `NFR-96` … `NFR-105` (deferred). Design decisions are `D-n`. Architecture decisions are `AD-1 … AD-15`.
- Actor codes are the letter codes `CA`, `RC`, `OA`, `PA`, `BO`, `SYS`, `VI`, `AD`, `MO`. There is no `ACT-*` scheme.
- Descriptive prose carries no obligation.

### 1.4 Scope boundary

MVP scope is the VSME Basic Module B1–B11 **and the Comprehensive Module C1–C9** (promoted 25 Aug 2026, `problem_overview.md` OQ-12 — Comprehensive is a report-level scope flag per D-A, additive over Basic and sold as its own plan scope, authored inside S-07 with the scope chosen on S-39), self-serve billing, and three live locales — RO (source), EN, RU (§9.1, OQ-1, resolved 18 Aug 2026).

Deliberately not designed for MVP: per-user density switching; user-configurable dashboards; in-product chat support; report collaboration with simultaneous multi-user editing and presence; commenting and review workflow on disclosures; notification assignment and escalation chains; right-to-left support for a fourth locale; native mobile applications; XBRL viewer surfaces (Phase 2); licensee portal surfaces and the buyer's benchmarking surfaces (Phase 2 relationship types). **Monitoring screens are MVP (UC-216 … UC-235, 17 Nov 2026) and are registered, not drawn:** S-44 … S-48 are theirs alone, and S-04, S-07, S-11, S-16, S-26 and S-37 are amended to serve the rest (OQ-28). Advisor screens are MVP (UC-196 … UC-211) and are specified here: S-40 (the client roster), S-41 (the request form) and S-42 (the consolidated client status board) are theirs alone, and S-04, S-16, S-17, S-22, S-26, S-37, A-09 and the organization switcher are amended to serve the rest of the group (§4.4). None has an artboard, so each is composed from the shared archetypes (`architecture.md` §12.5.6, 182/168), and a need those do not meet is added to the inventory first (UX-89).

Each deferred item is an addition to the screen inventory (§4.4) and the component inventory (§11.5) when its requirement is admitted, not a redesign of this specification.

### 1.5 Companion documents and precedence

This document is one of seven baseline files. Each register is owned by exactly one file:

| File | Owns |
|---|---|
| `problem_overview.md` | Problem statement, scope, closed scope decisions |
| `actors.md` | Actors `CA`, `RC`, `OA`, `PA`, `BO`, `SYS`, `VI`, `AD`, `MO` |
| `use_cases.md` | `UC-01` … `UC-235`, design decisions `D-1` … `D-18` |
| `functional_requirements.md` | `FR-1` … `FR-229` — MVP `FR-1` … `FR-173`, `FR-177`, `FR-190` … `FR-229`; deferred `FR-174` … `FR-176`, `FR-178` … `FR-189` |
| `non_functional_requirements.md` | `NFR-1` … `NFR-93`, `NFR-95` and `NFR-106` … `NFR-111` (MVP) and `NFR-94`, `NFR-96` … `NFR-105` (deferred) |
| `architecture.md` | `AD-1` … `AD-15`, `DR-1` … `DR-11` (consolidates *Architecture Overview (MVP)* and *System Architecture (MVP)*) |
| `design_spec.md` (this file) | `UX-1` … `UX-143`, `S-01` … `S-49`, `A-01` … `A-24` |

Where this document and any of those disagree, they win on their subject and this document is amended.

---

## 2. Design principles and rationale

### 2.1 The single design mandate

> **NFR-76** — a user with no sustainability training completes a first Basic Module report unaided, at ≥ 80 % task success within the target completion time.

Everything in this document is subordinate to that sentence. The platform's competitive position is not that it stores ESG data — a spreadsheet does that — but that it converts a standard written for accountants into a sequence of questions a company owner can answer. The interface is the product. A correct backend behind an interface that an SME owner abandons at module B3 has produced nothing.

### 2.2 Two structural facts

- **The work is intermittent.** A VSME report is assembled over weeks, in short sessions, by people whose day job is something else. Nothing may depend on a session being completed in one sitting, on one device, by one person.
- **The work is seasonal and deadline-bound.** Volume concentrates in April–May, peaking in the final two weeks of May (Art. 33(3), Law 287/2017). Under deadline pressure users do not read; they scan, guess and retry. Every screen shall be designed for the hurried, not the attentive, reader.

### 2.3 Principles

Each principle is stated with the consequence that makes it testable. A principle with no consequence is decoration.

| # | Principle | Consequence |
|---|---|---|
| P1 | **Ask, never quiz.** The user answers questions about their own business; they are never asked to interpret the standard. | Every field carries plain-language help authored at the reading level of a non-specialist (NFR-78). Regulatory citations are available on demand, never in the primary label. |
| P2 | **Never present what will be rejected.** Applicability is resolved before display, not validated after entry. | Conditional fields are shown or hidden live from B1 answers (UC-26, UC-28). The system never renders a field and then refuses its value on grounds the system already knew. |
| P3 | **A gap is an answer.** Absence is always an explicit, reasoned state. | Eight terminal states, never a silent blank (§6.4). "Not material", "not available" and "nil return" are first-class and carried into exports. |
| P4 | **Progress is never lost.** | Autosave without a save action, offline queueing, lossless resume across device and session (UC-35, UC-36), draft flush before logout (UC-06). |
| P5 | **State the consequence before the action.** | Every destructive, irreversible or entitlement-reducing action discloses precisely what changes, before it is committed (NFR-80). |
| P6 | **One finding, one destination.** | Every error, warning and notification resolves to the exact field, record or screen that fixes it (UC-39, UC-166). A message that says something is wrong without saying where is a defect. |
| P7 | **Compliance is legible.** | Version pinning, factor-set version, override attribution, change history and export provenance are visible to the user, not buried in an audit table (UC-34, UC-44, UC-47). |
| P8 | **Money is explained.** | Every charge shows net, VAT with rate and basis, gross, currency and — where a payment rail is unavailable — the reason it is unavailable (UC-112). |
| P9 | **Accessibility is structural, not remedial.** | WCAG 2.2 AA is a design input to the component contract (§10), not an audit performed on finished screens. It extends to the exported PDF (PDF/UA-1). |

### 2.4 Anti-goals

The interface shall not attempt: dashboard-first design (the primary object is a report in progress, not a metrics wall); gamification of compliance progress; AI-authored narrative content presented as the user's own disclosure; dense enterprise data grids as the primary tenant surface; or a mobile-first data-entry model (see §11.4).

---

## 3. Users, contexts of use and device assumptions

### 3.1 Actors as design inputs

Actor definitions are normative in *System Actors (MVP)*. This table adds only what design needs.

| Actor | Typical person | Frequency | Primary device | Domain expertise | Design consequence |
|---|---|---|---|---|---|
| **RC** Reporting Contributor | Owner, office manager, accountant, external bookkeeper | Weeks of intermittent sessions, once a year | Desktop / laptop ≥ 1024 px; tablet for review | None to low | The wizard is the whole product for this actor. Optimise for resumption and for answering without prior knowledge. |
| **OA** Organization Administrator | Owner or finance lead; often the same human as RC | Setup, then oversight; billing events | Desktop | Low on ESG, moderate on business admin | Administration is a *separate mode*, not a permission-filtered variant of the report. |
| **CA** Common Access | Any authenticated user | Every session | Any | — | Account, credential, membership and notification surfaces are identical for all actors. |
| **BO** Billing Operator | Internal finance | Daily, in queues | Desktop, dual-monitor | High | Exception-queue design, keyboard-first, information-dense. Opposite end of the density scale from RC. |
| **PA** Platform Administrator | Internal operations, content, translation | Campaign-shaped (a publish, a migration) | Desktop | High | Staged, reversible, previewable operations with explicit blast-radius disclosure. |
| **SYS** System | — | — | — | — | Has no interface, but *every* SYS use case terminates in something a human sees: a notification, a state change, an exception in a queue. Each shall have a named destination surface (§6.12). |

Three actors registered since — `VI` Visitor (24 Aug 2026), `AD` Advisor Administrator (11 Sep 2026) and `MO` Monitoring Organization Administrator (17 Nov 2026) — are defined in `actors.md` §3; their screens are §4.4's S-29 … S-34, S-40 … S-42 and S-44 … S-48.

### 3.2 Surfaces

| Surface | Audience | Auth realm | Device target | Design system relationship |
|---|---|---|---|---|
| **Tenant application** | CA, RC, OA | Tenant session | Entry ≥ 1024 px · full operation at tablet · full readability at phone | Canonical consumer of the design system |
| **Administrative console** | PA, BO | Separate realm, separate host, mandatory MFA | Designed for `wide` and `extra`; **operable at `medium` and `compact`** since 24 Sep 2026 (UX-77 as amended) | Same tokens and primitives, different density and composition (§12). **Romanian-only interface**, no locale segment in its URLs — amended 19 Aug 2026, `non_functional_requirements.md` NFR-23 and `architecture.md` OQ-42. Strings are still message keys, so this narrows how many catalogues the chrome ships in, not whether wording is configuration |
| **Generated document** (PDF, Excel) | External readers — banks, buyers, auditors | None | Print and screen reading | Separate print layer sharing tokens; typography and layout diverge deliberately (§11.8) |
| **Notification** (in-app, email) | All | Tenant session / none | Any, including phone | In-app uses the design system; email uses a constrained, client-tolerant subset (§6.12) |
| **External checkout** (acquirer, MIA) | OA | Provider-controlled | Provider-controlled | **Not designable.** The platform designs the hand-off and the return, never the payment page itself (§6.11) |

**UX-1** Every surface shall be reachable and operable without reference to any other surface. A user shall never be told to "ask an administrator" without being told who that administrator is.

### 3.3 Device and connectivity assumptions

Four named breakpoints, defined by capability rather than device. Values live in tokens; the source specifies no pixel values other than the `wide` entry threshold of 1024 px.

| Name | Capability | Tenant behaviour |
|---|---|---|
| `compact` | Phone | Full readability and review; wizard navigation collapses; sustained entry discouraged but not blocked |
| `medium` | Tablet | **Fully operable**, including data entry (NFR-77) |
| `wide` | Laptop ≥ 1024 px | **Optimised for sustained entry** (NFR-8): module list, field content and validation panel simultaneously visible |
| `extra` | Large desktop | Additional context, not additional density — comparatives and history gain space |

**Connectivity.** Assume intermittent, moderate-quality connections and mid-range hardware on 4G for the web-vitals budget (§8.5).

### 3.4 Language context

Interface language, export language and email language are selected independently (UC-14, UC-48; source cites FR-169). Romanian and Russian VSME labels are both platform-authored and carry no official EFRAG standing; **English alone is official at this version** — the `2026-05-01` package ships an empty Romanian label linkbase (`problem_overview.md` OQ-5, closed 31 Aug 2026). The interface says so at the point of export selection, not in a help centre. Three locales are live at MVP — Romanian as source, English and Russian each separately authored — resolved 18 Aug 2026; see §9.1 and OQ-1.

**UX-135** Every locale that distinguishes them shall address the reader in the **formal register**, on every surface, without exception — Romanian *dumneavoastră*, Russian *вы*. English has no T-V distinction and is unaffected. **Set 27 Aug 2026, project owner**.

One rule and not a per-surface judgement, because the surfaces do not partition: before it, Romanian was informal across the credential funnel and formal across the rest, and the two met inside a single viewport (S-01 rendered *"Intră în contul tău"* beside *"Continuați cu Google"*, the provider buttons belonging to another namespace). Formal was chosen because Russian was already formal in every namespace, so the change touched one file; because this is a statutory-filing product whose in-product surfaces were already formal; and because a split register is an inconsistency a reader sees crossing S-03 and S-01 (task 26.3). Accepted cost: formal Romanian is wordier, so the UX-73 +40 % expansion budget is measured against a longer source — a layout constraint to meet, not a reason to address the reader inconsistently.

**UX-143** *(Added 21 Dec 2026, project owner, task 287.)* The English wording writes ***organisation***, never *organization*, on every surface a person reads: the screens, the emails, the messages the api answers with and the exports. It is the spelling of the English around it — *centre*, *recognised*, *colour* — and the two were mixed until then, in one screen as often as between two. **EFRAG's published wording keeps its own spelling**, being quoted (NFR-24). Identifiers, addresses and these documents are not wording and are unaffected.

**UX-137** *(Added 12 Sep 2026, closing the name half of OQ-16.)* A person supplies a **given name**
and a **family name** (FR-9). The **display name is derived from them and never stored**, as
`given family` in all three locales — Romanian, English and Russian all place the given name first
in address. Where one part is absent the other stands alone; where both are, the account's email
address stands in. The **monogram** is the first character of each part present, folded to upper
case — one character where only one part is, and none where neither is, in which case the surface
shows its glyph rather than a letter.

**Derived rather than stored, and that is the rule's substance.** A stored display name is a third value free to disagree with the two parts it was built from; deriving it costs one pure function.

**One order, and the condition under which it stops being enough.** None of the three MVP locales reverses the order, so the rule states one; a locale that does (Hungarian, Japanese), registered by FR-63, amends **this rule**, not the schema, since the parts are stored separately.

**It is a presentation rule, so it binds every surface that shows a person**: S-05's greeting, the
account menu's monogram and name, S-16's member list, change attribution (§5's S-15 line), and the
notification and email surfaces that address a recipient. The report cover is **not** among them —
FR-15 makes the contact name printed there the reporting entity's own field, entered on S-13, and it is
not this account's name.

**Where it is built** (task 140, 12 Sep 2026, and since): the greeting, the account menu and S-16's list render the derived name; S-12's change history names each editor by it (task 84 — `apps/api/src/infrastructure/persistence/core/change-trail.repository.ts` l.131), and the report reminder names its sender by it (task 50.3 — `send-report-reminder.use-case.ts` l.71). **S-15's attribution line does not**: it still names the last editor by address (`apps/web/src/features/organization/profile/components/aside/profile-history.tsx` l.37), because the organization profile's wire shape carries only `email`; converting it is an API change first, since `core.field_change`'s `actor_id` is a bare uuid by design (§7.1 permits one cross-schema foreign key and it is not that one). Until it is converted the line names a person by address, which is UX-137's own fallback rather than a different rule.

---

## 4. Information architecture and navigation model

### 4.1 The object model as the user experiences it

```
User account  (personal: profile, credentials, language, notification preferences)
  └── Membership → Organization          ← exactly one is "active" per session
        ├── Reporting entity             ← one or many; most SMEs hold one
        │     └── Reporting period       ← pins template + taxonomy version, links prior period
        │           └── Report
        │                 └── Module B1 … B11
        │                       └── Disclosure field  ← the atomic unit of the product
        ├── Users & access
        ├── Plan, usage, billing account, invoices
        └── Notifications (scoped to the active organization)
```

**UX-2** The active organization shall be visible at all times on every authenticated screen, and shall never be inferred from a URL segment or a request header — it is a property of the session (UC-16).

**Amended 15 Sep 2026 (project owner, task 83) — at compact width the active organization is in the drawer.** Below the medium frame the global bar names no organization; the workspace drawer names it in full, with the switcher's control beside it. The band under the bar that `EasyESG Workspace.dc.html` draws at that frame was declined. **At compact width the organization is one tap away, not visible at all times.**

**UX-3** Switching the active organization shall return the user to the equivalent screen in the new organization where one exists, and to that organization's home otherwise. It shall never silently discard unsaved work; unsynced changes are flushed first.

**The equivalent screen, decided 15 Sep 2026 (project owner, task 83).** A screen belonging to the account rather than to an organization — its credentials — is the same in every organization and stays. A section's own screen — Home, Reports, Entities & periods, Organization, Users & access — is its own equivalent, where the role held in the new organization may open it. A screen for one record — a report, an entity, a period — and a form that creates one are equivalent to their section's screen, because the record belongs to the organization just left. Anything else, and a section the new role may not open, returns to that organization's home. **Whether the new role may open a section is the api's answer after the switch**, never a table of roles kept in a front end: the role is read from the membership on every request (AD-12). *(Scoped 28 Sep 2026, task 173: this sentence governs where a switch lands, which still probes the api. The workspace tier's locked sections, §4.2's amendment of that date, are the one place the tenant application marks sections by role — for what it draws, never for what it admits.)*

**UX-4** Every addressable state — a report module, a validation finding, an invoice, an admin queue filter — shall have a stable, shareable, bookmarkable address that restores the same state on load. Deep links are how notifications discharge P6.

### 4.2 Navigation tiers

Three tiers, and no fourth.

| Tier | Contains | Persistence |
|---|---|---|
| **Global** | Active organization switcher, notification centre, user menu (profile, credentials, language, appearance, write to support, sign out), help | Present on every authenticated screen |
| **Workspace** | Home · Reports · Entities & periods · Organization · Users & access · Plan & billing | Present outside the wizard; collapsed or hidden inside it |
| **Contextual** | Module list within a report; tab set within a record; step sequence within a flow | Scoped to the current object |

**Amended 10 Sep 2026 (project owner) — the workspace tier opens with `Home`.** `EasyESG Workspace.dc.html` renders the tier as a 52 px band of six items at every width, with **Home first and carrying the current-item underline** on the home artboard, abbreviated to `Home · Reports · Entities · Organization · Users · Billing` at the narrow width; the prototype's annotation caption omits Home and the artboards govern (OQ-10). Home is a tab as well as §4.3's hub, and the brand mark also links Home, which is not a duplicate: the tier states where the reader is and the mark does not.

**Amended 15 Sep 2026 (project owner, task 83) — at compact width the switcher is the drawer's.** Below the medium frame the global tier's organization switcher sits in the workspace drawer, beside the name it switches, and the bar carries neither. UX-2 records what that costs.

**Amended 21 Dec 2026 (project owner, task 287) — with no organization open, the compact bar shows *Help centre* and the account, and no menu.** On S-04, S-35 and S-37 reached before an organization is active, the drawer's sections lead nowhere and the bell belongs to no organization, so the compact bar carries what the boards draw: *Help centre* and the account's initials alone, which open the account menu. **Where the words do not fit beside the wordmark, *Help centre* moves into the menu the initials open**, and the bar shows the wordmark and the initials. Measured on the built screens, the words fit at 320 px in all three languages, so this holds below 320 px alone; below 360 px the help centre marks the link as current with an underline rather than its plate, whose inset does not fit. With an organization open the bar and its drawer are unchanged. *(`S-04-create-organization`, `S-35-organization-unavailable`, `S-37-choose-organization`)*

**Amended 21 Dec 2026 (project owner, task 288) — the account menu has two more rows, and signing out is its last.** Beneath the identity — the initials beside the name and the address — the menu holds *Profile*, *Credentials*, *Interface language* and ***Appearance***; below a rule, ***Write to support***; and below a second rule, *Sign out*, alone. Each row carries an icon. **Appearance** offers *Light*, *Dark* and *Automatic*, automatic being the device's own scheme and every account's answer until it chooses; the choice is kept on the account, so it follows the person to every device, and it is drawn on the signed-in screens alone — a screen read with no session follows the device, as before (OQ-14 as amended; FR-9). **Write to support** opens S-34 carrying the screen it was pressed on, as *Help centre* does (task 235). At `compact` the drawer carries both rows, since UX-76 lets no task be lost to a frame. The console's menu is unchanged. *(`menu-account`)*

**Amended 24 Sep 2026 (project owner) — on the two account screens the workspace tier is a rail, not the band.** S-27 and S-28 carry the chrome `EasyESG Identity.dc.html` draws for them: a left rail holding the workspace sections, a rule, then *Profile* and *Credentials*, the current one marked. That rail **replaces** the band on those screens rather than sitting beneath it, since both would draw the workspace sections and this table allows one workspace tier. It is still one tier, so the count stays at three. The rail follows the band's own rules: it carries what renders, so *Plan & billing* waits for its screens as it does in the band; below the compact boundary it is not drawn, and the chrome drawer (the artboard's *"top sheet"*) carries *Profile* and *Credentials* beside the workspace sections. The account menu names the two destinations *Profile* and *Credentials*, as the rail does. The screens' headings are unchanged. **Deferred, with the assumption stated:** the artboard's 64 px **icon rail** at the medium frame is not built — its glyphs come from the icon set only `packages/ui` holds (`architecture.md` §12.1), which would make it an inventory addition with its §8.1 states designed first (UX-89). Meanwhile the text rail holds at medium, where two short groups fit. If the icon rail is wanted, the rail moves to `packages/ui` with a compact variant, and this paragraph is what changes.

**Amended 21 Dec 2026 (project owner, task 289) — on a phone the two account screens carry a menu of the two.** Below the compact boundary the rail is not drawn and its account half was two presses away in the drawer; there, above the title of S-27 and S-28, a menu names the page the reader is on and opens to *Profile* and *Credentials*. **It holds those two alone**: Home, Reports and the other sections stay in the bar's drawer, so nothing is offered twice. The drawer keeps both account pages too (UX-76). *(`S-27-account`, `S-28-credentials`, whose rail is drawn at every width)*

**Amended 28 Sep 2026 (project owner) — the tiers stay in place; the screen scrolls beneath them.** On every authenticated screen the global tier stays at the top of the window, with the organization-switch notice and the support-access bar beneath it when they show, and only the region below scrolls. Where the workspace tier is drawn it stays in place too: the band beneath the global tier, and on the two account screens the rail, which runs from the band to the foot of the window and scrolls within itself only on a window shorter than its links. The screen and its footer scroll together. The footer still sits at the foot of a screen shorter than the window, and on the account screens it sits beneath the record, beside the rail.  In the wizard, which draws no workspace tier (UX-5), the region below the global tier scrolls and the module list keeps its sticky place within it. *(Amended 30 Sep 2026, S-07: the wizard draws a bar of its own in the workspace tier's place, and it stays in place as the band does; the module list stands beside the step, scrolling within itself only on a window shorter than its list, and the step scrolls.)* The region is a scroll container rather than chrome laid over a scrolling page, so nothing is ever drawn over the screen and a focused control cannot be hidden beneath the tiers (WCAG 2.2 SC 2.4.11). What it gives up: on a phone the browser's address bar no longer collapses as the screen scrolls, and the browser's own scroll restoration, which applies to the document, no longer returns a reader to where they were on a screen reached through its history.

**Amended 28 Sep 2026 (project owner, task 173) — a section the reader's role may not open is drawn locked.** For an editor or a viewer, *Organization* and *Users & access* stay in the tier — in the band, in the compact drawer and on the account rail — each as a Locked nav entry (§11.5): the name in the muted role and a lock, and nothing to follow. *Plan & billing* joins them when its screens arrive. *Entities & periods* is not locked: its reads are every member's and only its writes the administrator's. **Locked rather than absent**, the owner's choice between the two, so a member sees that the organization's administration exists and is not theirs, rather than a tier that differs by role without saying so; **and with no visible reason**, also the owner's — the lock is what a sighted reader is told, and a screen reader hears a short note after the name. UX-1 is not engaged, since nothing on the tier tells the reader to ask anyone; the screen behind the address still answers anyone who reaches it with its own permission state, which is unchanged. **Which sections are administration is the tenant application's to know**, marked once beside the sections themselves and read against the role the session's membership carries — `actors.md`'s Reporting Contributor line, *"no access to organization settings, the user list, or billing/plan screens"*, which the api's guards enforce. **What that assumes**: the mark and the api's guard move together — a guard loosened and left marked would lock a section that opens; one tightened and left unmarked would offer a section that refuses, which the screen's permission state still answers.

**Amended 28 Sep 2026 (project owner) — a section stays current on the addresses beneath it.** A section's records and forms lie beneath its address — an entity at `/entities/<id>`, its creation at `/entities/new`, its periods beneath the entity — and the tier marks the section on all of them, where it had marked it on the index alone and left a reader on the record with no section current. Where one section lies beneath another, the deeper one is current: *Users & access* at `/organization/users`, not *Organization*. The band and the compact drawer both follow it; the account rail is drawn only on the two account screens, beneath no section.

**UX-5** The wizard shall suppress the workspace tier and replace it with the module list, so that the user's only navigational choice inside a report is *which module*. Exit from the wizard shall be a single, always-visible, explicitly labelled control that states that work is saved.

**Amended 19 Oct 2026 (project owner): the wizard draws the footer the other signed-in screens draw**, beneath the step and beside the module list, scrolling with the step and resting at the foot of a short one — as the account screens draw it beside their rail (§4.2). The wizard's artboards draw none; the report's pages now read as the others do. Its legal links lead out of the product's work rather than through it, so the module list stays the only navigation *inside* a report.

*(The switcher has no `S-nn`; this amends UX-3's equivalent-screen rule and §4.5's UC-16 row.)*

- **Amended 6 Oct 2026 (project owner): an advisory firm's clients join the switcher (UC-205, FR-199; task 118.2).** The menu offers the organizations the account is a member of **and** the clients its firm holds an active, unexpired relationship with — within the staff member's scope, the Administrator being bound by none (182/144) — rather than a parallel menu, and the current one is marked as any is. **Choosing a client asks the server**, which verifies the relationship and sets the session's **one** tenant context to that client; an advisor session never holds two (D-15, UX-2 unchanged: the active organization is the client and is visible as such). A choice the server refuses (403 `advisor-access-refused`) leaves the session where it was and says why by the `standing` member, in three parts. **Where the switch lands** is UX-3's rule unchanged: the firm's screens (S-40, S-42) have no equivalent in a client, so the client's home (S-05); coming back, the firm's landing (OQ-26 (1): the firm's Home, under its own tier). **Inside the client the advisor holds an editor's rights over the entities the grant covers** (UC-205 step 4), so the role-locked sections of §4.2's amendment of 28 Sep 2026 — *Organization*, *Users & access* — are drawn locked as they are for an editor. Inside a client, the switcher's detail line names the firm, as the role line says *editor* for a member, and no banner is drawn (OQ-26 (2)).

### 4.3 Primary navigation flow

```mermaid
graph LR
    A["Sign in"] --> Z{"Account set up"}
    Z -->|no| Y["Complete your account<br/>S-36"] --> X
    Z -->|yes| X{"Terms in force accepted"}
    X -->|no| W["Accept the terms<br/>S-43"] --> B
    X -->|yes| B{"Memberships"}
    B -->|none| C["Create organization<br/>UC-49"]
    B -->|one| D["Home"]
    B -->|many, one chosen| D
    B -->|many, none chosen| E["Choose organization<br/>S-37"] --> D
    D --> F["Reports<br/>UC-17"]
    D --> G["Entities & periods<br/>UC-52…58"]
    D --> H["Organization<br/>UC-50, 51"]
    D --> I["Users & access<br/>UC-59…64"]
    D --> J["Plan & billing<br/>UC-65, 96…132"]
    D --> K["Notifications<br/>UC-165"]
    F --> W["Report wizard<br/>UC-18…46"]
    W --> V["Validation panel"]
    W --> P["Preview"] --> X["Export<br/>UC-41…44"]
```

**A recovery is the one detour** *(added 6 Oct 2026, project owner, task 190; `architecture.md` §12.5.6's task-190 row (1))*. A sign-in whose second factor was answered with a recovery code reaches S-28 before the branch's destination, which it carries: S-28 states the codes left (UC-195 step 3) and offers that destination as its way on. The diagram draws the ordinary path.

**UX-136** *(Added 10 Sep 2026, task 112; the second clause is the project owner's instruction, and the destination rule and both carve-outs are derived from §4.3 and task 25.4.)* **The diagram above is entered by an address as well as by a submission, and it is a gate in both directions.** A request for a screen that requires a session and carries none shall be answered by a way to obtain one, preserving the address as the return destination; a request for a screen whose completion **issues** a session, from a caller who already holds one, shall be answered by resolving the branch above — never by the form. Reason: served the form again, a signed-in reader who submits it silently replaces their live session — on the registration screen with a different account.

Two clauses bound it. **The destination is the branch, not the home screen** — a member of nothing sent to S-05 lands in an empty workspace stating that they belong to an organization no one can name, which is the failure S-04 exists to distinguish (§4.3, UC-49). And **issuing a session is narrower than the credential set**: password reset and set-password *recover a credential* and shall stay reachable to a signed-in reader, because a reset link is opened on whatever device is to hand and that device is frequently one already signed in (UC-08, UC-09). Confirming an address and accepting an invitation are likewise ordinary things for a signed-in reader to do (UC-03, UC-15) and are not gated.

**The first clause says *that* the gate answers and *what it must preserve*; it takes no position on how.** UX-38 governs the narrower case of session **expiry** (UC-07's precondition *"a session has expired through inactivity or timeout"*), where there is preserved context and queued work: re-authentication inline over the preserved context inside the wizard, and a redirect to sign-in carrying `?return=` elsewhere. This clause is wider, since a visitor who has never signed in reaches it too. **Where both apply, UX-38 governs.** **On S-07 it is met since task 92** *(amended 15 Sep 2026)*: a write refused for want of a session, or a step change or exit that finds the session gone, opens re-authentication over the step, and the step is never left. **Everywhere else the answer is a redirect to sign-in carrying `?return=`** (UX-38 as amended 5 Oct 2026): a reload or a typed address inside the wizard, the global tier's links from it (which no screen can intercept), and a cold `/home` or `/account/credentials` included.

**A session the api has ended counts as none, wherever this tier learns it** *(added 16 Sep 2026 with task 160)*. The browser's cookie outlives a session ended elsewhere — a reset, *sign out other devices*, an operator's action — until its access token falls due, and a reader in that window is holding nothing the api will honour. So the branch above answers *sign in* for it and the gate serves the form rather than turning the reader away; S-35, which says sign-in succeeded, is never the answer; and any request refused that way — a screen's own read, or since task 161 a save the reader has just made — sends the reader to sign in with the address kept, under the first clause, rather than drawing *try again later* or a refusal above the form *(extended 21 Sep 2026, project owner, task 161: reads and writes alike)*.

**It binds the administrative realm too, and each realm's destination is its own** *(added 16 Sep 2026 with task 113)*. The console has no membership branch and its destination is **A-01's exit** — a same-app `?redirect=`, and the operator's console home otherwise. The failure is the same one and slightly worse: served the form again, an operator holding a live console session re-runs the two-step handshake and rotates the sealed cookie underneath a session that was working. **A-01 has met the rule since task 113**, in both directions; `_realm`'s closed-by-default guard has met the first half since task 23. **Two things about the console's half are not the tenant app's**, because the realm cookie is the api's by `architecture.md` OQ-17 and unreadable here: the gate is a session probe rather than a cookie read, and a probe that cannot answer renders the form — the console's only way in may not depend on the api being reachable, and this gate spares an operator a mistake rather than refusing an attacker.

**A control that *offers* a session-issuing address is not a violation of this rule, and its wording may become one.** The public tier's *Sign in* and *Create an account* are session-blind by §5.1b's own requirement — *"they carry no session: nothing on them may read or imply an active organization"* — so a signed-in reader who presses one is answered by the branch, which is the right destination and needs no variant. What is not covered by that is a control offered as a **remedy** to a reader the screen already knows is signed in: S-03's unusable-invitation exit and the acceptance-problem callout both read *"Go to sign in"* to someone who has one, a breach of `CLAUDE.md`'s user-facing-text rule rather than this one. **Since task 114** each offers the remedy that fits the reader it has — S-03's entry says which — and the destination for a signed-in reader is this rule's branch, resolved for the session they hold.

**UX-6** The authenticated home screen shall answer three questions above the fold, in this order: *what needs my attention*, *where did I leave off*, *what is the state of everything*. For a single-entity organization this reduces to one resumable report and its completion state; the same template shall scale to a multi-entity organization without a different screen (UC-67).

### 4.4 Screen inventory (sitemap)

Screens are design containers; a screen may serve several use cases and a use case may span several screens. Identifiers are verbatim from the source. The archetype column refers to §4.6.

| # | Screen | Actor | Serves | Archetype |
|---|---|---|---|---|
| S-01 | Sign in / register / provider choice | CA | UC-01 … 05, UC-194, UC-195 | Focus |
| S-02 | Verify email · reset password · set password | CA | UC-03, 08, 09 | Focus |
| S-03 | Accept invitation | CA | UC-15 | Focus |
| S-04 | Create organization | OA | UC-49, UC-196 | Focus |
| S-05 | Home / organization overview | all | UC-16, 67 | Workspace |
| S-06 | Reports index | RC, OA | UC-17, UC-213 | Index |
| S-07 | **Report wizard — module step** | RC | UC-18 … 31, 37, 45, 46, 183 … 192 | Wizard |
| S-08 | Validation panel (in-wizard, persistent) | RC | UC-37 … 40 | Panel |
| S-09 | Carbon calculator | RC | UC-32 … 34, 215 | Wizard sub-flow |
| S-10 | Report preview | RC | UC-41 | Document |
| S-11 | Export dialogue and history | RC | UC-42 … 44, 48 | Panel + Index |
| S-12 | Field change history | RC, OA | UC-47 | Panel |
| S-13 | Entities index and entity record | OA | UC-51 … 55 | Index + Record |
| S-14 | Reporting periods | OA | UC-56 … 58 | Index + Record |
| S-15 | Organization profile | OA | UC-50 | Record |
| S-16 | Users & access | OA | UC-59 … 64, 175, 197, 198, 201 … 204 | Index |
| S-17 | Plan, entitlements and usage | OA | UC-65, 66, 209 | Status |
| S-18 | Plan comparison and selection | OA | UC-96 … 98 | Comparison |
| S-19 | Order, summary and confirmation | OA | UC-110 … 115 | Wizard |
| S-20 | Payment hand-off and return | OA | UC-116 … 121 | Focus + Status |
| S-21 | Payment instruments | OA | UC-118, 119 | Index |
| S-22 | Invoices and documents | OA | UC-132, 157, 209 | Index |
| S-23 | Billing account | OA | UC-108 | Record |
| S-24 | Subscription status and history | OA | UC-99 … 107 | Status + Index |
| S-25 | Enterprise request | OA | UC-153 | Focus |
| S-26 | Notification centre | CA | UC-165 … 167 | Index |
| S-27 | Profile, language, notification preferences | CA, all | UC-13, 14, 168 | Record |
| S-28 | Credentials and linked identities | CA | UC-10 … 12, UC-193 | Record |
| S-29 | Marketing home | VI | UC-177 | Content |
| S-30 | Legal documents (terms · privacy · cookies) | VI, all | UC-178 | Content |
| S-31 | Cookie choice | VI | UC-179 | Focus |
| S-32 | Help centre | VI, CA | UC-180 | Index |
| S-33 | Help article | VI, CA | UC-181 | Content |
| S-34 | Write to support | VI, CA | UC-182 | Focus |
| S-35 | Organization unavailable | CA | UC-16 (failure path) | Focus |
| S-36 | Complete your account | CA | UC-02, UC-03 | Focus |
| S-37 | Choose organization | CA | UC-16, UC-203 | Focus |
| S-38 | Unsubscribe from an email | CA | UC-173, UC-168 | Focus |
| S-39 | New report | RC, OA | UC-18, UC-56, UC-192 | Focus (inside the workspace chrome) |
| S-40 | Client roster | AD | UC-199, UC-200, UC-205 | Index |
| S-41 | Request access to a client | AD | UC-198 | Focus (inside the workspace chrome) |
| S-42 | Consolidated client status board | AD | UC-206, UC-207 | Index |
| S-43 | Accept the terms | CA | UC-01, UC-02 | Focus |
| S-44 | Monitored-client roster | MO | UC-219, UC-220 | Index |
| S-45 | Add a client | MO | UC-218 | Focus (inside the workspace chrome) |
| S-46 | Report requests | MO | UC-225, UC-226 | Index |
| S-47 | Portfolio progress board | MO | UC-228, UC-232, UC-233 | Index |
| S-48 | Combined figures | MO | UC-229, UC-232 | Index |
| S-49 | Review a migrated report | OA | UC-78, UC-79 | Focus (under the report's bar) |
| A-01 | Admin sign-in (MFA) | PA, BO | UC-68 | Focus |
| A-02 | Organization register | PA | UC-69, UC-214 | Index |
| A-03 | Content and translation console | PA | UC-71 … 74 | Editor + Publish |
| A-04 | Taxonomy versions, mappings, migration runs | PA | UC-75 … 79 | Editor + Batch |
| A-05 | Factor sets, thresholds, validation rules | PA | UC-80 … 82 | Editor |
| A-06 | Adoption metrics | PA | UC-83, 84 | Dashboard |
| A-07 | Support access request and audit log | PA | UC-85, 86 | Focus + Index |
| A-08 | Admin accounts and system audit log | PA | UC-87, 88 | Index |
| A-09 | Plan catalogue, entitlements, pricing, discounts | BO | UC-89 … 95, 208 | Editor |
| A-10 | Reconciliation workspace | BO | UC-137 … 140 | Exception queue |
| A-11 | Collections and dunning | BO | UC-141 … 144 | Exception queue |
| A-12 | Invoicing, credit notes, numbering series | BO | UC-126 … 136 | Index + Record |
| A-13 | e-Factura transmission exceptions | BO | UC-130 | Exception queue |
| A-14 | Refunds and chargebacks | BO | UC-145 … 147 | Exception queue |
| A-15 | Enterprise quotes and contracts | BO | UC-153 … 159 | Record |
| A-16 | Revenue, VAT export, billing audit ledger | BO | UC-160 … 164 | Dashboard + Index |
| A-17 | Notification categories and templates | PA | UC-176 | Editor + Publish |
| A-18 | Identity provider configuration | PA | UC-70 | Editor (built as Record) |
| A-19 | My credentials (operator's own password, second factor, recovery codes) | PA, BO | UC-212 | Record |
| A-20 | Accept an administrator invitation | PA, BO | UC-87 | Focus |
| A-21 | The platform operator (the legal documents' controller) | PA | — (what UC-178's documents name) | Record |
| A-22 | Support requests (marking what support has answered, exporting or erasing a requester's account data, and recording data-subject requests) | PA | UC-182 (the support half) | Index |
| A-23 | What readers search for (the help centre's searches) | PA | UC-236 | Index |
| A-24 | The platform's status (what S-32 reports) | PA | UC-237 | Record |

**Count:** 73 screens — 49 tenant (`S-01 … S-49`) and 24 administrative (`A-01 … A-24`). **A-23 and A-24 trace to UC-236 and UC-237 since 3 Dec 2026** (project owner, at Stage 4's close): each was built tracing to no use case of its own, against UX-7, and the owner chose a use case for each over a third exemption class. **A-22, 2 Dec 2026** (project owner, task 239; `architecture.md` §12.5.6's task-227 row (16) and task-239 row): the requests readers sent to support, each marked answered or closed, which S-34 reports to the sender and its median reply time is counted from — the number the task-227 row gave it, so the gap closes. **A-24, 1 Dec 2026** (project owner, task 233; `architecture.md` §12.5.6's task-227 row (10) and task-233 row): the platform's status, which S-32 reports, published by an operations administrator; A-22 remains the number task 239 gives its screen. **A-23, 1 Dec 2026** (project owner, task 232; `architecture.md` §12.5.6's task-227 row (9) and task-232 row): what readers search for, and the searches S-32 shows; the task-227 row names A-22 and A-24 too, which tasks 239 and 233 build, so the gap is a number given before its screen (A-24 since task 233). **S-49, 18 Nov 2026** (task 67.20; 182/43): the Organization Administrator's decision on a report a breaking taxonomy migration moved, which `use_cases.md` UC-79 required a place for. **S-44 … S-48, 17 Nov 2026** (project owner, OQ-28): the five monitoring screens; the other monitoring use cases are served by amendments to S-04, S-07, S-11, S-16, S-26 and S-37. **S-43, 23 Oct 2026** (project owner, task 195): the page an account owing acceptance of the terms or the privacy notice gives it on (`architecture.md` §12.5.6's task-195 row (2)). **A-21, 13 Oct 2026** (project owner, task 75): the controller the legal documents name became store data a Platform Administrator edits (task-75 row (7)). **S-39 … S-42, 6 Oct 2026** (project owner): S-39 *New report* closes OQ-21; S-40 … S-42 are the advisor firm's roster, request form and status board (OQ-26); amendments to S-04, S-16, S-17, S-22, S-37 and A-09 serve the other advisor use cases. **S-38, 23 Sep 2026**, task 52.2.2: FR-169's one-click unsubscribe needed a page, since a link that switched off on `GET` would be followed by the scanners that prefetch a message's links. **S-37, 15 Sep 2026**, task 83: §4.3's *Choose organization* became a screen of its own. **S-36, 14 Sep 2026**, task 155: provider registration gained its password and name steps. **A-20, 13 Sep 2026**, task 67.4: the invitee sets their own password and second factor on a screen A-01 cannot be, since A-01 admits only a credential that already exists. **A-19, 12 Sep 2026**, UC-212 and FR-80's amendment: its own screen, since A-08 is other people's accounts. **S-35, 25 Aug 2026**, task 25.4. **S-29 … S-34, 24 Aug 2026**, closing OQ-12, with the Visitor actor (`actors.md` §4) and UC-177 … UC-182 that UX-7 requires them to trace to; **UX-7 gains no exemption class**, because these screens now trace to use cases like every other, which is what the rule asks for rather than a way around it.

### 4.5 Use cases served without a dedicated screen

Three use cases are served by global-tier elements and inline patterns rather than dedicated screens:

| Use case | Destination |
|---|---|
| UC-06 — log out | User menu, with draft flush per UX-37 |
| UC-07 — re-authenticate after session expiry | Inline over preserved context, UX-38 |
| UC-16 — switch active organization | Global switcher, UX-2, UX-3 — and S-37 where the session has chosen no organization (OQ-6, amended) |

`SYS` use cases have no screen of their own and terminate in a destination named under UX-61.

**UX-7** No screen shall exist that is not traceable to at least one use case, and no use case with a human actor shall be without a screen, a named global-tier pattern or a **named exemption below**. **Amended 18 Aug 2026 (OQ-5) — two exemption classes, each exhaustively enumerated.** *Pattern-discharged:* **UC-35** (autosave in-progress report data) and **UC-36** (resume an in-progress report draft), both discharged by the draft-integrity pattern inside S-07 (UX-34 … UX-39) — they are continuous behaviours of a screen, not destinations, and inventing inventory entries for them would make the inventory describe things that are not screens. *Inactive at MVP:* **UC-122** (pay through the merchant-of-record checkout), registered as an adapter and inactive per D-8 and FR-114; it gains a screen when the rail is activated, not before. Any addition to either list is an amendment to this rule, not a note. The inventory in §4.4 remains the coverage contract.

> **Resolved 18 Aug 2026 (OQ-6) — UC-16 is split by behaviour, not assigned twice.** UC-16 is *View memberships **and** switch active organization*, which is two behaviours in one use case. **S-05 owns "view memberships"** — the list of organizations the user belongs to is screen content. **The global-tier switcher owns "switch active organization"** — changing session scope is a persistent global action available from every screen, not a behaviour of any one of them. A coverage audit counts UC-16 once, against both owners, with no double count.

> **Amended 15 Sep 2026 (project owner, task 83) — where the session has chosen no organization, the switch is S-37's.** The switcher names the organization a session acts for, so a session acting for none has no switcher to choose from: the global tier draws its empty state (UX-2). §4.3's *Choose organization* step is therefore a screen, S-37, and it owns *switch active organization* in exactly that state — after sign-in, and wherever a choice left stale by a removal is met. A coverage audit still counts UC-16 once, now against three owners of three behaviours: S-05 views the memberships, the switcher switches between them, and S-37 chooses where none is chosen.

> **Resolved 9 Sep 2026 (task 103) — an address that resolves to no screen is a pattern, not a screen.** Two surfaces answer a request that reaches no destination: **not found** (the address does not exist) and **not yet available** (the route is real and its screen has not shipped). Neither is a §4.4 row: UX-7 governs screens that serve use cases, and these answer when no destination applies, the same reasoning that keeps UC-06, UC-07 and UC-16 in the table above rather than in §4.4. They are defined as the `error — not found` and `error — not yet available` states in §8.1, drawn in the **Focus** archetype's centred column where the layout supplies none. **Two surfaces rather than one state with a flag**, because a wrong address is corrected by going somewhere real and a deferred one by waiting. It adds no row to §4.4; the neighbouring question, when a destination needs an `S-nn` row, was OQ-21, closed separately with S-39 on 6 Oct 2026.
>
> **Amended 21 Dec 2026 (project owner, task 287) — how *not found* is drawn.** The mascot with its magnifying glass stands beside the message, and above it on a phone; the heading is the larger of the product's page headings; **the way back is a button**, the column's width on a phone; and the page carries the identity screens' header and footer, so a reader who is lost can reach the help centre or change the language. *Not yet available* is unchanged. *(`not-found`)*

### 4.6 Page archetypes

Ten templates. Every screen is an instance of one; a screen that fits none is an escalation to design review, not a licence to invent — used once (24 Aug 2026), and answered by the tenth row below.

| Archetype | Purpose | Fixed elements | Notes |
|---|---|---|---|
| **Focus** | One task, no navigation | Single column, centred, one primary action | Auth, invitation, organization creation, payment return |
| **Index** | Find one among many | Filter, sort, empty state, row action, pagination or progressive load | Never the primary tenant surface; always has an empty state that teaches |
| **Record** | View and edit one object's attributes | Identity header, grouped fields, save/cancel affordance, change attribution | Explicit save, unlike the wizard. **Two forms since 29 Sep 2026**: a column of boxed groups, as wide as the workspace since 28 Dec 2026 (§11.1), and the **card** — the groups in one surface with the save in its foot bar and a side column beside it — which S-13 uses and the other Record screens keep until chosen for them |
| **Wizard** | Ordered progression with completion state | Step list, step content, progress, autosave indicator, exit | The report, the calculator, the order |
| **Panel** | Auxiliary context beside a primary task | Dismissible, non-modal, retains position | Validation, history, export |
| **Document** | Faithful preview of a rendered artefact | Page-shaped, paginated, print-accurate — the pages being the ones the document forces, each a sheet (amended 9 Oct 2026, task 43) | Report preview |
| **Status** | Current state of a long-lived thing | State name, what it means, what changes it, next date | Subscription, plan, entitlements |
| **Exception queue** | Work a human must resolve | Dense table, saved filters, bulk action, per-item resolution with mandatory rationale | Admin only; keyboard-first |
| **Dashboard** | Aggregate view | Figures with confidence marking, period filter, export | Admin only; never the tenant home |
| **Content** | Be read | Reading measure rather than the workspace grid — 64–70ch for prose, up to 100ch for wider blocks; heading hierarchy as the navigation; a peer strip where the page is one of a set; no primary action required; no chrome of its own beyond the public shell | The only archetype with no authenticated instance, and the only one §14.2 permits the framework to cache |

**UX-8** Each archetype shall define every state in §8.1 before any instance of it is designed.

**Resolved 24 Aug 2026 (OQ-17) — a tenth archetype, not a composition.** The nine had no template for a page whose job is to be read, which surfaced when `S-29`, `S-30` and `S-33` entered the inventory. **OQ-7's test decided it**: composing *Content* from *Document* would put one name on two state sets (Document's: loading, pending — async, partial; a reading surface's: ready, error — recoverable, error — not found). The eight states *Content* excludes are excluded because nothing on it is a task. **Derived from the delivered prototypes**, per OQ-10: the reading measures are the dominant values in `EasyESG Public Legal.dc.html` (70ch across thirty blocks) and `EasyESG Public Home.dc.html` (64ch), and the peer strip is the legal set's tab strip. Values are extracted through `packages/ui`, never copied as markup.

**Resolved 9 Oct 2026 (task 74.2, project owner) — Content below `wide`, and its states.** No delivered prototype draws a Content page below `wide`, and the legal set's *On this page* contents — a 240px column beside a 70ch text — do not fit there. **At `wide` the contents are a docked column beside the text; below it they are a closed disclosure above the text**, the move S-07's module list and S-08's panel make from the side to a control above. **The peer strip stays one row at every width** and scrolls sideways where its items do not fit, the current page scrolled into view. *Declined:* the contents open above the text, the whole list before the first paragraph; and no contents below `wide`. **The states pass** (UX-90; OQ-17's applicable subset — the prototypes carry no states artboard): **ready**; **error — recoverable**, the page's text unreadable — the frame stays, its heading and peer strip, so the reader still knows where they are and can reach a peer, and the text's place holds an error callout in NFR-79's three parts with its retry; and **error — not found** and **error — not yet available**, §4.5's two address states, which answer in place of the archetype (task 103), there being no page to frame. Its values are extracted through `packages/ui`'s `ContentShell`, never copied as markup. **Amended 30 Oct 2026 (project owner, task 226):** at `wide` the docked contents **stay in view while the text scrolls past them**, and a list taller than the window scrolls within itself, the text scrolling on with the page; the disclosure below `wide` is unchanged. The page keeps one scroll — the text is not a pane of its own — so the reader's find, the address of a section and the footer behave as on any other page.

**Resolved 18 Aug 2026 (OQ-7).** Two labels in the inventory are not among the nine: *Wizard sub-flow* (S-09) and *Comparison* (S-18). They are **compositions, not archetypes** — S-09 composes **Wizard**, S-18 composes **Index/Status** — and the rule is now stated rather than implied: **a composition inherits the complete state set of its base archetype and defines no states of its own.** That satisfies UX-8, which requires every archetype to define every state before an instance is designed: a composition has a full state definition, inherited. Adding two more archetypes was rejected — it would put two names on one state set, which is what OQ-4's validation-state finding shows going wrong elsewhere.

**What every screen shares since the design review, 21 Dec 2026 (task 286, project owner).** The review redrew the product on a private canvas, its boards named by screen; the board named beside each convention is one that shows it. The boards draw the at-rest state only, so the states are §11.5's, part by part. A screen takes these up in the task that redraws it (287 … 295), not before.

- **A grey page behind white cards** — a workspace or console screen stands on `surface.sunken` and its content on `surface.default` cards with a hairline and no shadow (UX-86). *(`S-06-reports`, `S-40-clients`, `A-02-organizations`)*
- **A list is a card** — the table's caption is the card's title; the search with its icon, the filters and the primary action stand on one row above the card; the pager and its rows-per-page stand inside it. *(`S-06-reports`, `A-02-organizations`)*
- **One labelled control per row, at one width, with the ⋯ in a slot of its own** — the control says what a reader would do next with that row, every row's is as wide as the widest, and the ⋯ keeps its place whether or not a row has one, so the controls line up down the list. *(`S-40-clients`, `S-44-monitor-clients`)*
- **A state pill is coloured by what it means**, never by the screen that draws it: blue is waiting on the other side, green is done or granted, amber is in progress or wants a look, red is overdue, failed or locked out, grey is ended or not started. *(`S-47-monitor-progress`, `S-40-clients`, `S-22-invoices`)*
- **A callout is coloured by what it means**: blue is information, green is a tool to use or a thing done, amber is a warning, red is an error; its icon stands in a white circle. *(`S-07-B3`, `S-12-change-history`, `S-22-invoices`)*
- **Dates and counts are body text.** The 19 px `numeric` role and larger are for a figure the reader came for, never for a date, a reference or a row's count. *(`S-06-reports`, `S-14-periods`)*
- **The way back and the breadcrumb share one bar** under the band, which stays in view as the page scrolls. *(`S-39-report-new`, `S-41-client-request`)*

**The one-card layout, 21 Dec 2026 (task 287, project owner)** — the Focus screens a person meets before their workspace: S-01, S-02, S-03, S-35, S-36, S-37, S-38, S-43, and S-04. **One measure for all of them, 560 px, since 28 Dec 2026** (task 309, project owner), where every screen but S-04 stood at 440. **The title and at most a sentence, then one white card holding everything the step needs, its details at the top and one primary button across its width at the foot;** whatever leads elsewhere — *Sign in*, *Sign out*, *Create another organisation* — stands centred beneath the card. The boards draw it for S-03, S-04, S-35, S-36, S-37, S-38 and S-43 and still drew the earlier card for S-01 and S-02; **the owner took S-01, S-02 and S-03's *Create an account* into it too**, so an invited reader crosses four screens in one look. Three things follow wherever they apply, S-01 and S-02 included:

- **The given name and the family name stand side by side** where the card holds both, and one above the other where it does not.
- **The password's rules stand in a shaded box** beneath the field (§11.5's requirement checklist, drawn once for every screen that sets a password), in two columns where the card holds two.
- **A provider's button is inside the card**, below a rule, on registration as on sign-in.

**The mascot is decoration, and it is named nowhere.** It stands on the card's top edge beside the title — with a team badge on an invitation, and worried, holding a clipboard, where something cannot be done — and beside the message on *not found*. It is hidden from assistive technology, carries no meaning the words do not, and never appears on a screen that works with a report's figures. *(`S-03-invitation`, `S-03-invitation-withdrawn`, `S-35-organization-unavailable`, `not-found`)*

### 4.7 Navigation elements per screen

*Added 6 Oct 2026 (project owner).* §4.2 says which tiers exist and §4.3 how a reader moves between screens. This section says **which navigation elements each screen carries**: the breadcrumb, the way back, and, for a list, its filters, search, sort and paging. Four rules decide every row of the table below, so a new screen is filled in by applying them, not by choosing again.

**UX-139 Breadcrumb.** A tenant or advisor page **below a workspace section's root address** carries the Breadcrumb (§11.5) in its Page heading — in the Back bar once the screen is redrawn (task 286, 21 Dec 2026): records, sub-pages, history, S-39's report creation, the calculator inside a report. The trail runs outermost first, each step named as its page names itself, and the current page is text, never a link. The following have none:
- a section's root: S-05 Home, S-06 Reports, S-13's index, S-15, S-16, S-17, S-26 — the workspace tier already says where the reader is;
- a Focus screen — one task, no navigation (§4.6);
- the wizard — UX-5's module list is its only navigation;
- the console — its records open in dialogues (§5.2), so no console page is ever below another.

The one Content page placed beneath another, the help article (S-33), takes *Help centre / <article>*.

**Where a prototype draws a trail it governs (OQ-10).** `EasyESG Commerce.dc.html` draws one on the order (S-19, a Wizard) and on the Enterprise request (S-25, a Focus screen), and the owner gave one to S-39's creation flow. So those three carry a trail although their archetypes otherwise would not. A **Panel** (S-08, S-11's dialogue, S-12 opened from a field) carries none: it sits beside the page it serves and closes back to it.

**UX-140 The way back.** Two controls, never confused:
- **↑ Up:** the Page heading's arrow, one level up the breadcrumb. It appears exactly where a breadcrumb does. **Amended 21 Dec 2026 (task 286, project owner): the arrow becomes the word.** `← Back` leads the Back bar (§11.5) with the breadcrumb beside it, and replaces the boxed arrow on every screen that draws one, each in the task that redraws it; S-33 and S-34 keep the breadcrumb alone. Where it leads is unchanged, and what a screen reader hears still names it.
- **↩ Back-to-context** (§11.5): returns to the place the reader came from. It appears on a screen entered from several places — the calculator, the preview, the export dialogue, field history, plan comparison, the cookie choice, write to support, the help article — where "one level up" would be the wrong answer.

A Focus screen offers **Cancel** where there is somewhere to cancel to; a first-use screen with nowhere to return (S-03, S-37, S-38) offers neither. The wizard offers its one **Exit** (UX-5): S-07 draws it as an arrow back to the reports, and it is still an exit, stating that the work is saved, not an up-step. A Panel offers **Close**, returning focus to the field or row that opened it.

**One arrow when a page has both a trail and several origins** (S-14's amendment, 30 Sep 2026, generalised): it returns to the origin when the address names one, and goes up the trail otherwise. The table writes this as *↩ to origin (↑ … if none)*. The browser's own back always works and is never the only way back.

**UX-141 Lists.** Every Index, Exception-queue and Dashboard screen states four things below:
- its **filter facets**, named from the data it shows;
- whether it has **text search**, and over what;
- its **default sort**;
- its **paging**: 25, 50 or 100 rows with 25 the default, every part of it in the URL (§5.2's rule, applied to the tenant lists too), or *not paged* where the api answers whole and the list says how many rows it holds.

A facet already named by a screen's spec or its amendments is copied here unchanged. One marked *(derived 6 Oct 2026)* was read from the screen's content and use cases on that date, and the task that builds the screen may challenge it. A challenge amends this table, not the task.

**UX-142 What every page has and the table does not repeat.** The skip link; on an authenticated tenant page, the global tier (organization switcher, notification bell, user menu, help) and the workspace tier (§4.2); on a console page, the console bar and its side navigation (below). Only what differs from these is listed per screen.

#### Tenant and public screens

Key. `<report>` is the report as the wizard bar names it, e.g. *VSME 2025 — Basic Module*. `↑` is the Page heading's arrow (one level up); `↩` is Back-to-context (where the reader came from). Where a page has a trail and several origins, the one arrow returns to the origin when the address names one and leads up otherwise (S-14's amendment, applied to the rest). Every page carries the skip link; the organization switcher and notification bell are the global tier's. Trail step names follow the prototypes where they draw the page (`EasyESG Commerce.dc.html` draws *Plan & billing / Compare plans* and so on). S-39's row follows its §5 specification and S-06's amendment of 30 Sep 2026.

| Screen | Breadcrumb trail | Back | Filters | Search | Default sort | Paging | Other navigation |
|---|---|---|---|---|---|---|---|
| S-01 Sign in / register / provider choice | — | Cancel → S-01 password step (factor step only) | — | — | — | — | Sign in and Register as two routes; reset-password link on the password label row; factor step has its own address (`/sign-in/factor`) |
| S-02 Verify email · reset · set password | — | *Back to sign-in* → S-01 (reset request only) *(amended 6 Oct 2026, project owner, task 203.5)* | — | — | — | — | Request a new confirmation link; success exits to S-04 or S-03 signed in where the reader registered, else to S-01; the waiting page goes on by itself *(28 Dec 2026, task 308)*; no cancel on a link landing |
| S-03 Accept invitation | — | — | — | — | — | — | Sign in and register are routes to S-01 carrying `?return=` back here; the unusable-link exit is the way out |
| S-04 Create organization | — | — *(amended 6 Oct 2026, project owner, task 203.5)*: no Cancel; a member leaves by the global tier | — | — | — | — | None on first use; create exits to S-05 |
| S-05 Home / organization overview | — | — | None (derived 6 Oct 2026) | — | Soonest deadline first; passed due dates marked | Not paged (derived 6 Oct 2026) | Workspace tier, Home current; filing rows → S-14 / S-07; resume → S-07; links to S-06, S-13, S-15, S-16, S-17, S-26 |
| S-06 Reports index | — | — | Entity · Fiscal year · Status (open, locked, ready to file, filed) | Yes: entity name, fiscal year (derived 6 Oct 2026) | Last activity, newest first | 25/50/100, default 25 | *New report* → S-39 at the filter row's end (hidden for view-only); row *Open*, the one labelled control, → S-07; row ⋯ a filed row's *Download the latest exported file* (editor or administrator) and Delete (administrator, consequence dialogue) (amended 19 Oct 2026, project owner; the labelled *Open* 21 Dec 2026, task 288) |
| S-07 Report wizard — module step | — (module list replaces it) | Exit → S-06 (states that work is saved) *(amended 6 Oct 2026, project owner, task 203.5)* | — | — | — | — | Module list: rail at wide, strip at 834, stepper + *All modules* drawer at 390; foot *Back: Bn* / *Next: Bn*; bar *Export*, *Review*, ⋯ at 390; opens S-08, S-09, S-10, S-11, S-12 |
| S-08 Validation panel | — | — | — | — | — | — | Dismissible panel beside S-07; each finding links to its field; *Check my report* |
| S-09 Carbon calculator | Reports / `<report>` / B3 / Carbon calculator | ↩ to origin (B3 step in S-07; ↑ B3 if none) | — | — | — | — | Site chips (All sites, each site); one source per screen with *n of N* at 390; open derivation is an address; *Import from a spreadsheet* beside *Add a source* — columns then values mapped, the unreadable rows reported before anything is added (FR-211, UC-215; `architecture.md` §12.5.6's task-204 row) |
| S-10 Report preview | Reports / `<report>` / Preview | ↩ to origin (S-07 module or S-11; ↑ report if none) | — | — | — | — | Contents list; page navigation; preview language choice; *Export* → S-11 |
| S-11 Export dialogue and history | Reports / `<report>` / Export | ↩ to origin (S-07, S-10 or the notification; ↑ report if none) | Format · Language · Taxonomy version (derived 6 Oct 2026) | None (derived 6 Oct 2026) | Newest first | 25/50/100, default 25 | Export dialogue is a panel (format, language); row *Download*; long job reports to S-26 |
| S-12 Field change history | Panel, no trail of its own — opened over S-07's field, S-13's record or S-15's attribution line *(amended 12 Oct 2026, task 84: there is no record-level page)* | ↩ to origin (focus returns to what opened it) | — | — | Timeline, newest first | — | Dismissible non-modal panel; close; step through entries |
| S-13 Entities index and entity record | Index: —; record: Reporting entities / `<entity>`; create: Reporting entities / Add an entity | Record and create: ↑ to Reporting entities (asks first if unsaved) | Standing (active, archived) | Yes: name, IDNO (prototype; derived 6 Oct 2026) | Standing, active first, then name | 25/50/100, default 25 | *Add an entity* at filter row's end; row *Open*, the one labelled control, and ⋯ with *periods* (amended 19 Oct 2026, project owner: a table's row actions are one menu; the labelled control 21 Dec 2026, task 288); record side column *Periods on this entity*, *Change history*, *Archive*; the record's and the create form's foot stays in view while the form is taller than the window |
| S-14 Reporting periods | Index: Reporting entities / `<entity>` / Reporting periods; record: … / `<period>`; create: … / New period | ↩ to origin (S-13 list or S-13 record; ↑ entity record if none — S-39 no longer leads here, 29 Dec 2026, task 312); record and create: ↑ to Reporting periods | Standing (open, locked) | None (derived 6 Oct 2026) | Fiscal year, newest first | 25/50/100, default 25 | *Open a period* at filter row's end; row *View*, the one labelled control — *Open* is a period's state — (21 Dec 2026, task 288; one menu from 19 Oct 2026); lock from the record's side column, reopen from the locked notice, both via consequence dialogues; unsaved-changes ask; row → S-07 |
| S-15 Organization profile | — | — | — | — | — | — | Save / discard; link to S-23 for billing; legal identity is S-13's |
| S-16 Users & access | People, Advisors, Monitoring, Support access: —; a firm's page: Users & access / Advisors / `<firm>`; a monitoring organization's: Users & access / Monitoring / `<organization>` | The two pages: ↑ to their tab | People: Role (administrator, editor, viewer) · Standing (active, invited, invitation expired); the other three none | People: name, email (derived 6 Oct 2026) | People: last activity, newest first; Advisors and Monitoring: waiting, granted, declined, newest first within each; Support access: newest first | People: 25/50/100, default 25 (paged by the api since task 131; *over the loaded list* corrected 6 Oct 2026); Support access and the openings: ten; the other two not paged | **Four tabs, each an address** (21 Dec 2026, task 289), a firm or a monitoring organization seeing *People* and *Support access* alone; People: dialogues `?panel=invite`, `?panel=remind[&person=]`, `?panel=role&person=` from the toolbar and the row; row ⋯ — a member's *change role*, *remind* and *withdraw access*, an invitation's *resend* and *withdraw* (amended 19 Oct 2026, project owner: a table's row actions are one menu; the role changed there and not in its cell since 21 Dec 2026, task 289); Advisors and Monitoring: row *Answer…* on a request → its dialogue, *Open* on a grant → its page; *Generate an access code* in the Advisors side column; a grant's change, a report named and *Revoke access…* on its page |
| S-17 Plan, entitlements and usage | — | — | — | — | — | — | Billing sub-nav (peer strip): Plan and usage · Compare plans · Subscription history · Invoices and documents · Billing account; links to S-18, S-24, S-25 |
| S-18 Plan comparison and selection | Plan & billing / Compare plans | ↩ to origin (S-17, entitlement gate or notification; ↑ Plan & billing if none) | — | — | — | — | Billing sub-nav; cycle choice; plan select → S-19; *Start trial*; *Request Enterprise terms* → S-25 |
| S-19 Order, summary and confirmation | Plan & billing / Compare plans / Order | Cancel → S-18 (discards an unpaid order, consequence dialogue) | — | — | — | — | Step list: 1 Plan and term, 2 Payment (no sub-nav); confirm → S-20, S-22 or S-24; S-23 to complete the billing account |
| S-20 Payment hand-off and return | — | Cancel → S-19 (hand-off) | — | — | — | — | Hand-off has no workspace tier; return outcomes lead to S-24, S-19, S-22 or S-21; *Retry*, copy reference, download proforma |
| S-21 Payment instruments | Plan & billing / Payment instruments | ↩ to origin (S-20, S-24 or notification; ↑ Plan & billing if none) | None, few rows (derived 6 Oct 2026) | — | Default first, then newest added (derived 6 Oct 2026) | Not paged, few rows (derived 6 Oct 2026) | Billing sub-nav; *Add* → provider via S-20; row ⋯ (set default, replace, remove; last-instrument consequence dialogue) |
| S-22 Invoices and documents | Plan & billing / Invoices and documents | ↑ to Plan & billing | Document type (invoice, proforma, credit note) · Status · Year (derived 6 Oct 2026) | Yes: document number, purchase-order reference (derived 6 Oct 2026) | Date, newest first | 25/50/100, default 25 | Billing sub-nav; row *Download*; purchase-order reference recorded inline; links to S-23, S-24 |
| S-23 Billing account | Plan & billing / Billing account | ↑ to Plan & billing | — | — | — | — | Billing sub-nav; save / discard; links to S-22, S-24 |
| S-24 Subscription status and history | Plan & billing / Subscription history | ↑ to Plan & billing | Event type (derived 6 Oct 2026) | None (derived 6 Oct 2026) | Newest first | 25/50/100, default 25 | Billing sub-nav; actions through consequence dialogues (cycle, upgrade, downgrade, units, auto-renewal, cancel, reactivate); S-18, S-19, S-21, S-22 |
| S-25 Enterprise request | Plan & billing / Compare plans / Request a quote | ↩ to origin (S-17 or S-18; ↑ Compare plans if none); Cancel → origin | — | — | — | — | Submit; the quote arrives by notification |
| S-26 Notification centre | — | — | Read state tabs: Unread · All; category (every category that travels in-app, from the reader's preferences, drawn once two do — task 37.3) | None | Newest first (toggle: oldest first) | 25/50/100, default 25 | Tabs *Unread*, *All*; *Mark all as read*; the notice's own button opens its subject (marks read), *Mark as read*, *Dismiss*; preferences → S-27 from the side column; bell opens the latest-notices panel |
| S-27 Profile, language, notification preferences | — | — | — | — | — | — | Account rail replaces the band (workspace sections, then Profile · Credentials); at compact the chrome drawer, and the account menu above the title (21 Dec 2026, task 289); section `#notifications`; save / discard |
| S-28 Credentials and linked identities | — | — | — | — | — | — | Same account rail and compact menu; each credential row opens in place, one at a time; two-step verification's opens as three steps (21 Dec 2026, task 289); exits to S-27 |
| S-29 Marketing home | — | — | — | — | — | — | A bar of its own since 24 Dec 2026 (*How it works* and *Topics* on the page; help, language, Sign in, Register); footer legal links; routes to S-32, S-30 |
| S-30 Legal documents | — | ↩ to origin (footer link from any screen) | — | — | — | — | Tabs: Terms · Privacy · Cookies (each addressable); *On this page* contents; cookie section → S-31 |
| S-31 Cookie choice | — | ↩ to origin | — | — | — | — | A banner on the first visit to any tenant screen, until answered (OQ-27); its settings panel from *Cookie settings* in every footer and from the cookie policy in S-30; links to the cookie policy |
| S-32 Help centre | — | ↩ to origin (a signed-in reader returns into the product) | Topic (what the reader is doing) · Module (B1 … B11, C1 … C9) (derived 6 Oct 2026) | Yes: article titles and text (derived 6 Oct 2026) | Most-read first when browsing; relevance when searching (derived 6 Oct 2026) | 25/50/100, default 25 | Browse by topic; most-read set; row opens S-33; *Write to support* → S-34 |
| S-33 Help article | Help centre / `<article>` | ↩ to origin (↑ Help centre if none) | — | — | — | — | *On this page* contents; *Read next*; module named at the top; *Contact support* → S-34; link into the product |
| S-34 Write to support | — | ↩ to origin (S-32 or S-33); Cancel → origin | — | — | — | — | Sent state shows the reference to quote |
| S-35 Organization unavailable | — | — *(amended 6 Oct 2026, project owner, task 203.5)*: sign-out is the global tier's account menu | — | — | — | — | *Retry* re-runs the post-sign-in branch |
| S-36 Complete your account | — | Exit (sign out) → S-01 on `/complete-account`; none on the link-path password step, which holds no session *(amended 6 Oct 2026, project owner, task 203.5)* | — | — | — | — | Step list: 1 Password, 2 Name and language, position stated; continues to the branch (S-04, S-05, S-35, S-37, S-43) or S-03 |
| S-37 Choose organization | — | — | — | — | — | — | Each organization is the choice itself; *Create another organization* → S-04; sign-out is the global tier's |
| S-38 Unsubscribe from an email | — | — | — | — | — | — | Success and already-off states link to S-27 notification preferences |
| S-39 New report | Reports / New report | ↑ to Reports; Cancel → Reports (same place) | — | — | — | — | One card (21 Dec 2026, task 288): company where there are several, year, scope; the company and the year ride the address (`?entity=`, `?year=`); standard and pins in the side card; create opens the year where it is not open yet, → S-07 *(29 Dec 2026, task 312)*; an administrator is asked the company's missing details beneath it (task 314) |
| S-40 Client roster | — | — | Relationship state: pending, active, revoked, expired, declined, ended (derived 6 Oct 2026) | Client name (derived 6 Oct 2026) | Client name, A to Z (derived 6 Oct 2026) | 25/50/100, default 25 | *Request access* → S-41 at the filter row's end; one control per row: *Enter*, its menu holding *End engagement*; *Withdraw request*; or *Ask again* → S-41 (task 293) |
| S-41 Request access to a client | Client roster / Request access | ↑ to Client roster; Cancel → Client roster | — | — | — | — | A choice of two ways, account email or access code, one field each (OQ-26 (3)) |
| S-42 Consolidated client status board | — | — | Client · Validation state · Overdue (derived 6 Oct 2026) | Client and entity name (derived 6 Oct 2026) | Soonest due date first, an overdue row first of all | 25/50/100, default 25 | *Export* at the filter row's end; a row enters its client, landing on its S-05 (OQ-26 (6)) |
| S-44 Monitored-client roster | — | — | Relationship state, S-40's six (task 245.3) | Client name (task 245.3) | Client name, A to Z (task 245.3) | 25/50/100, default 25 | *Add a client* → S-45 at the filter row's end; row ⋯ *End relationship*, *Withdraw request* or *Ask again* → S-45 (task 293) |
| S-45 Add a client | Clients / Add a client | ↑ to Clients; Cancel → Clients | — | — | — | — | — |
| S-46 Report requests | — | — | Answer: awaiting answer, report named (task 247.2) | Client name (task 247.2) | Soonest due date first, then client name A to Z (task 247.2) | 25/50/100, default 25 | *Ask for a report…* at the filter row's end; *Change…* and *Withdraw…* in each row's ⋯ (task 247.2, OQ-28) |
| S-47 Portfolio progress board | — | — | State: awaiting answer, not started, in progress, filed, overdue (task 250.1) | Client name (task 250.1) | Soonest due date first, then client name A to Z (task 250.1) | 25/50/100, default 25 | *Send a reminder…* and *Export to Excel* at the filter row's end; the client's report from each row, disabled where none is chosen; S-48 beside the title (task 250, task 251.2, task 293) |
| S-48 Combined figures | Two views, *By client* and *Totals* (task 293). Columns: the seven defaults, any numeric figure added or removed (task 250.2) | — | Year, one at a time, the latest by default; figures from: draft, filed (task 250.2) | Client name (task 250.2) | Client name A to Z, or any column, either way (task 250.2) | 25/50/100, default 25; *Totals* covers every row of the year and has no pager (task 293) | *Export to Excel* at the filter row's end; S-47 beside the title (task 250, task 293) |
| S-49 Review a migrated report | — (the report's bar names it) | ← to the report (S-07) | — | — | — | — | Two decisions, keep or put back, the second through `ConsequenceDialogue`; every state links to the report |
| S-43 Accept the terms | — | Exit (sign out) → S-01 | — | — | — | — | The documents owed, each a link to S-30; continues to `?return=` or the branch (S-04, S-05, S-35, S-37) |

#### The console: its navigation map

**The chrome** (§5.2, tasks 67.1 and 294): a top bar in the brand's green (wordmark, the operator's realm in words, account menu) over a light side navigation in headed groups, the current destination marked by a left rule and `aria-current`. From `medium` to `wide` the side navigation is its icon strip, and below `medium` the bar's menu control opens the same groups in a drawer (§11.5). There is no organization switcher, no notification bell and no workspace tier in the console. D-5: the console has no active organization.

**What each role sees (§5.2, owner 13 Sep 2026, code `consoleSectionsFor`).** An operator sees only their own realm's groups. The other realm's are not drawn; the realm guard, not the navigation, is the boundary.
- **Platform Administrator (PA)**: the four platform groups below (project owner, 22 Dec 2026, task 294), in place of the one *Platform* section.
- **Billing Operator (BO)**: the *Billing* group only.
- A group with no destination the operator may open is omitted. The navigation carries only what renders, so a destination enters it with its screen. **As built today, PA sees thirteen destinations (amended 3 Dec 2026 at Stage 4's close, which found eleven stated after tasks 233 and 239 had each added one); BO sees none**, so a BO has no side navigation at all until A-09/A-10 ship.

**The platform's four groups, in order** — `CONSOLE_DESTINATIONS`, amended 22 Dec 2026 (project owner, task 294) to the order the design review drew (`A-02-organizations`):

| Group | # | Screen | Label |
|---|---|---|---|
| *Organizații și suport* | 1 | A-02 Organization register | *Organizații* |
| | 2 | A-06 Adoption metrics | *Adopție* |
| | 3 | A-07 Support access request and audit log | *Acces de suport* |
| | 4 | A-22 Support requests | *Cereri de suport* |
| *Conținut și comunicare* | 5 | A-03 Content and translation | *Conținut și traduceri* |
| | 6 | A-23 What readers search for | *Căutări în centrul de ajutor* |
| | 7 | A-17 Notification categories and templates | *Categorii de notificări* |
| | 8 | A-24 The platform's status | *Starea platformei* |
| *Standard* | 9 | A-04 Taxonomy versions, mappings, migration runs | *Versiuni ale taxonomiei* |
| | 10 | A-05 Factor sets, thresholds, validation rules | *Factori și reguli* |
| *Administrare* | 11 | A-08 Admin accounts and system audit log | *Conturi de administrator* |
| | 12 | A-18 Identity provider configuration | *Furnizori de identitate* |
| | 13 | A-21 The platform operator | *Operatorul platformei* |

*Declined:* the one *Platform* heading over thirteen destinations, which had grown by appending each screen beside the one it served.

**Billing group, in order.** This is the artboard's order, which is also the inventory's A-id order. Nothing is built; the code's `billing` list is empty.

| # | Screen | Artboard label |
|---|---|---|
| 1 | A-09 Plan catalogue, entitlements, pricing, discounts | "Plans & pricing" |
| 2 | A-10 Reconciliation workspace | "Reconciliation" (queue-count badge) |
| 3 | A-11 Collections and dunning | "Collections" (badge) |
| 4 | A-12 Invoicing, credit notes, numbering series | "Invoicing" |
| 5 | A-13 e-Factura transmission exceptions | "e-Factura" (badge) |
| 6 | A-14 Refunds and chargebacks | "Refunds" (badge) |
| 7 | A-15 Enterprise quotes and contracts | "Enterprise" |
| 8 | A-16 Revenue, VAT export, billing audit ledger | "Revenue & VAT" |

The artboard's queue-count badges, environment chip, command hint and build line arrive with what they point at (§5.2); none is drawn today.

**Not in the side navigation:**
- **A-01 Admin sign-in**: Focus screen, no chrome. Reached at the administrative host, from the realm guard (`?redirect=`), after sign-out, and from A-20.
- **A-20 Accept an administrator invitation**: Focus screen. The emailed link A-08 sends is its only entry; no navigation reaches it.
- **A-19 My credentials**: the account menu's first item, for both roles (owner, 14 Sep 2026, task 151). It is never a navigation destination, because the navigation is drawn per realm and A-19 belongs to neither. It is also reached from A-01 after a recovery sign-in.
- The account menu holds A-19 and *sign out* only; no language row (the console is Romanian-only). The brandmark links `/`, which resolves to the operator's home.

**Console entry flow** (code `app/routes/index.tsx`, `_realm.tsx`, `console-home.ts`; §5.2 A-01 Exits):
1. The operator opens `/` or any console address. With no session, the realm guard sends them to **A-01**. From a deep address it carries `?redirect=`; from `/` it carries none, because the privilege level is not yet proven.
2. A-01 runs credentials, then the second factor. A same-app `?redirect=` wins; otherwise they land on the **console home**: **A-02 for a Platform Administrator, A-10 for a Billing Operator**. A-10's route exists but the screen is not built, so a BO lands on an empty address today (a consequence the spec accepts).
3. Lost authenticator or lock: the recovery sign-in, a third step in A-01's card, lands on **A-19** whatever `?redirect=` carried, with an arrival notice.
4. A live session arriving at A-01 is answered by its own exit (UX-136), by address as well as by control.
5. From home the operator moves by the side navigation. PA's usual chains:
   - A-02 record → *Request support access* → A-07's request form → a grant's read-only reports (60 minutes, countdown) → back to the A-07 log.
   - A-08 invite → emailed link → **A-20** → **A-01** with a notice → home.
6. BO's chains run A-10 → A-12 → A-16, with A-11, A-13 and A-14 routing to A-12 (the spec's Exits).
7. Sign-out from the account menu returns to A-01.

#### The console: each screen

Conventions for the console:
- **No breadcrumb anywhere.** Records and forms open in addressable dialogues (§5.2, task 170); the side navigation states where the operator is. This is decision 1's "not in the console".
- **No Page-heading up-arrow**, since there is no breadcrumb.
- **Skip link and the global bar** are not repeated per row. Dialogues close with their close control and Esc; a consequence confirmation opens over them.
- **Console lists** (§5.2 preamble): a row that opens something has a last column with a labelled *edit* or *view* button and, where it has its own actions, a ⋯ overflow menu whose every item also exists in the record. A paged list's footer shows position, rows per page 25/50/100 (default 25) and numbered pages, all in the URL. A list the api answers whole is not paged and states its row count beneath. Filter rows are symmetric.
- **A screen of several views draws them as tabs beneath its heading** (project owner, 22 Dec 2026, task 294): A-03 … A-08 and A-22. A view is an address, `?view=`, and the first view is the screen's own address, so an address from before opens the screen as it did. Only the open view is read, and moving to another drops what the one before held — its filters, its page, its dialogue. The page's title and description stand on every view.
- For unbuilt screens, the cell is `(derived 6 Oct 2026)` where neither spec nor artboard fixes it. For built screens, the cell is what the code does.

| Screen | Breadcrumb trail | Back | Filters | Search | Default sort | Paging | Other navigation |
|---|---|---|---|---|---|---|---|
| A-01 Admin sign-in (MFA) | — | — | — | — | — | — | Focus card, three steps: credentials → factor → recovery code. "Use a recovery code" from the factor step; "use another account" returns to credentials. Exits to console home, or A-19 after recovery |
| A-02 Organization register | — | — | None. "No saved filters" is the 13 Sep 2026 decision; search, sort and paging only | Name or IDNO of any entity, `?q=` | Name A–Z (`?sort`, `?direction`); sortable: registered, entities, reports, activity | 25/50/100, default 25, numbered pages | Record dialogue (`?selected=`): member list, *Show* phone, release a lock. Row: *view* + ⋯ (Request support access → A-07). Home for PA; Platform item 1 |
| A-03 Content and translation console | — | — | Three views: *Elemente*, *Texte fără traducere* (`?view=fallback`), *Limbi oferite* (`?view=locales`) (task 294) | Keys by name (artboard "Filter keys") (derived 6 Oct 2026) | — | — | Key list + editor per locale; publish flow preview → scope → confirm → progress → result → revert (UX-123). Fallback queue and EFRAG label diff are views here (derived 6 Oct 2026) |
| A-04 Taxonomy versions, mappings, migration runs | — | A migration run's page: ↩ to *Rapoarte și mutări* | Three views: *Versiuni și adoptare*, *Corespondențe* (`?view=mapping`), *Rapoarte și mutări* (`?view=runs`) (task 294) | — | — | — | Version list (Draft/Live/Closed) → mapping editor → dry run → migration run page with progress, result, revert (derived 6 Oct 2026) |
| A-05 Factor sets, thresholds, validation rules | — | — | Three views, a rule family each: *Factori de emisie*, *Praguri de aplicabilitate* (`?view=thresholds`), *Reguli de verificare* (`?view=validation`) (task 294); over each table *Toate*, its own groups and *Schimbate* (task 295) | The row's name and what it reads (task 295) | The groups' own order, a draft's new rows first | None, each set whole | A draft saved, published, given up or reverted (task 295); a publication and a revert each confirmed over how many organizations and open reports they reach (UX-123, task 296) |
| A-06 Adoption metrics | — | — | Period: from and to, two dates in Chișinău (`?from`, `?to`), the rolling 90 days ending today by default; segment: plan, interface language, legal form (`?plan`, `?locale`, `?legalForm`) (task 69) | — | Funnel by module B1 … B11 then *Review → filed*, in that order; top rule firings, most first | Not paged | Export CSV (logged). The four figures, then two views beneath them: *Parcursul pe module* and *Regulile declanșate* (`?view=rules`), each with its confidence mark; the period and the segment hold across both (task 294) |
| A-07 Support access request and audit log | — | Request form: Cancel → A-07 log. Opened from A-02's record (`?organization=`); grant: *Close the reports* | None in spec or code (log is page-only) | — | Log: newest request first | Log: 25/50/100, default 25, numbered. In-progress region not paged | Two views (task 294): *Acces în curs* — the request form, in progress (grant countdown), grants made with a request, reports under a grant (Back to reports / Back to modules) — and *Jurnal* (`?view=log`), the log. Dialogue per entry (`?entry=`, which opens *Jurnal*); row *view* |
| A-08 Admin accounts and system audit log | — | — | Roster: none. Log: operator, action, date range (`?operator`, `?action`, `?from`, `?to`) | — | Roster: address A–Z. Log: newest first | Roster: not paged, count beneath. Log: 25/50/100, default 25 | Two views (task 294): *Conturi* and *Jurnalul de sistem* (`?view=log`). Dialogues over the accounts: account record (`?selected=`), invitation form (`?panel=invite`). Row *view* + ⋯ on every row (suspend, reactivate, remove, release lockout, resend, revoke; on the operator's own row, *Datele de autentificare* → A-19). Log has no action column |
| A-09 Plan catalogue, entitlements, pricing, discounts | — | — | — | — | — | — | Plan matrix, price-version list (draft/current/superseded), *Discount codes*, publish flow (UX-123) (derived 6 Oct 2026) |
| A-10 Reconciliation workspace | — | — | State (unmatched/held/resolved), channel, candidate (found/none), received date range (derived 6 Oct 2026) | Payer, reference typed, amount (derived 6 Oct 2026) | Oldest received first (artboard) | 25/50/100, default 25 (derived 6 Oct 2026) | *Import bank statement*; keyboard j/k/m; saved filters (spec). Record dialogue per payment (derived 6 Oct 2026); row ⋯ (match, hold, return). BO home |
| A-11 Collections and dunning | — | — | Stage (notice 1, notice 2, final, suspended, paused), days overdue (derived 6 Oct 2026) | Organization name (derived 6 Oct 2026) | Next act date, soonest first (derived 6 Oct 2026) | 25/50/100, default 25 (derived 6 Oct 2026) | Saved filters (spec); notices-sent log below. Record dialogue per account; row ⋯ (advance, pause, suspend, restore, write off) (derived 6 Oct 2026) |
| A-12 Invoicing, credit notes, numbering series | — | — | Issue month, document type, payment state, e-Factura state, series (derived 6 Oct 2026) | Document number, organization, IDNO (derived 6 Oct 2026) | Newest number first (artboard) | 25/50/100, default 25 (derived 6 Oct 2026) | *Numbering series* section. Document record in a dialogue (derived 6 Oct 2026); row ⋯ (credit note, resend to e-Factura, PDF). Entered from A-10, A-11, A-13, A-14 |
| A-13 e-Factura transmission exceptions | — | — | Fixable by (company, back office, platform), state (failed, queued), rejection reason (derived 6 Oct 2026) | Invoice number, organization (derived 6 Oct 2026) | Oldest failure first (derived 6 Oct 2026) | 25/50/100, default 25 (derived 6 Oct 2026) | Saved filters (spec); *Retry all*. Rejection record in a dialogue, then → A-12; row ⋯ (correct, reissue) (derived 6 Oct 2026) |
| A-14 Refunds and chargebacks | — | — | Type (refund, chargeback), state (awaiting approval, evidence needed, decided), deadline (derived 6 Oct 2026) | Organization (derived 6 Oct 2026) | Deadline soonest first, no-deadline rows after (artboard) | 25/50/100, default 25 (derived 6 Oct 2026) | Saved filters (spec). Record dialogue (evidence pack); row ⋯ (approve, reject, submit evidence) (derived 6 Oct 2026). Exits to A-12, A-16 |
| A-15 Enterprise quotes and contracts | — | — | State (in negotiation, sent, signed, declined, expired), owner (derived 6 Oct 2026) | Quote number, organization (derived 6 Oct 2026) | Quote number, newest first (artboard) | 25/50/100, default 25 (derived 6 Oct 2026) | Record per quote or contract in a dialogue (derived 6 Oct 2026); row *edit* + ⋯ (amend, download PDF). Reached from S-25's request |
| A-16 Revenue, VAT export, billing audit ledger | — | — | Period (month to date default); ledger: event type, status current/superseded, operator (derived 6 Oct 2026) | Ledger entry, invoice number (derived 6 Oct 2026) | Ledger: newest appended first (artboard); revenue figures unsorted | Ledger: 25/50/100, default 25 (derived 6 Oct 2026); dashboard not paged | VAT export, *Download ledger*. Entry opens read-only in a dialogue, no edit (artboard); settlement reconciliation in the Index |
| A-17 Notification categories and templates | — | — | None; the list is the catalogue | — | The api's category order (not user-sortable) | Not paged, count beneath | Category dialogue (`?category=`). Row *edit* or *view* + ⋯ (revert, only when revertible). Publish flow: preview → disclosure → confirm → result → revert |
| A-18 Identity provider configuration | — | — | None; two providers | — | Fixed order (Google, then Microsoft) | Not paged, count beneath | Provider dialogue (`?provider=`): connection form, state, accounts reached. Row *edit* + ⋯ (enable or disable, confirms) |
| A-19 My credentials | — | ↩ to origin (the page the account menu was opened from), console home when none | — | — | — | — | Reached from the account menu (first item) or A-01 after recovery. Sections: password, second factor (re-enrol, two steps), recovery codes. Arrival notice |
| A-20 Accept an administrator invitation | — | — | — | — | — | — | Focus card, steps: set password → scan or type secret → confirm code. Exit → A-01 on completion. Only the emailed link reaches it |
| A-21 The platform operator | — | — | — | — | — | — | One record on the page, no list and no dialogue: the four facts in one form, explicit save, the last change's operator and time |
| A-22 Support requests | — | — | Status (`?status`): every one, with support, answered or closed (derived 2 Dec 2026, task 239) | — | Newest sent first (not user-sortable) | 25/50/100, default 25 | No dialogue: each row offers the two statuses it does not stand at, acting at once; a refused mark above the list, leaving after a while |
| A-22 Data requests (`?view=data`, added 14 Dec 2026, task 196; the second of the screen's two tabs, task 294) | — | — | None — a handful a year | — | Newest recorded first (not user-sortable) | 25/50/100, default 25 | The form that records or corrects one, opened from a request's row or a standing record; an erasure's dialogue and an export's, each opened from a request's row, whose record lands here first (tasks 197, 198) |
| A-23 What readers search for | — | — | The help language (`?locale`), Romanian by default | — | Each list most first, ties to the latest | Not paged: at most 50 rows a list | *Show to readers* opens a dialogue over the page; *Remove* acts at once (derived 1 Dec 2026, task 232) |
| A-24 The platform's status | — | — | — | — | — | — | One record on the page, no list and no dialogue: the state, a message per language and the maintenance window in one form, explicit publication, the last publication's operator and time |

---

## 5. Screen specifications

### 5.0 How to read these specifications

Each screen below is specified against a fixed template: identifier and name (verbatim), purpose, primary actors, entry points, layout and regions, content and data shown, controls and actions, states, validation behaviour, exits, and related use cases and functional requirements.

Three limits on what follows must be stated plainly, because the alternative is invention:

1. **Layout and regions** are given as the fixed elements the screen inherits from its archetype (§4.6) plus any region the source names explicitly (for example the wizard's module list, the disclosure field anatomy, the save-state indicator). The source specifies no per-screen wireframes, no column allocations and no pixel geometry. Where nothing further is stated, this document says so rather than filling the gap.
2. **States** are drawn from the eleven-state model in §8.1. Only the states the source makes applicable are listed. `UX-90` requires every applicable state to be designed before implementation; the enumeration here is the checklist, not a design.
3. **Entry points and exits** are derived from the navigation flow (§4.3), the use case preconditions, and the notification deep-link obligation (UX-4, UX-63). Where a route is not evidenced in the sources it is not asserted.

**A screen's FRs line and each requirement's Surfaces row name each other** (6 Oct 2026): a requirement cited here cites the screen in its block in `functional_requirements/`, and the reverse. **Zero links between a screen and a requirement are one-sided**, and `pnpm docs:check` refuses one.

### 5.1 Tenant screens

### S-01 — Sign in / register / provider choice

- **Purpose:** admit a user to the platform, or create the account that will hold their memberships.
- **Primary actors:** CA.
- **Archetype:** Focus.
- **Entry points:** unauthenticated arrival at the tenant application; an expired invitation or reset link that requires a fresh sign-in; **a live invitation handed off from S-03** (added 25 Aug 2026, task 26.3) — which carries `?return=` back to S-03 and, on the registration route, the invitation itself, so the account created there is already verified and the invitee returns able to accept. The screen states which organization is inviting them, because a credential form arrived at from an email link is otherwise unexplained.
- **Layout and regions:** single column, centred, one primary action (Focus fixed elements). Email/password entry and the enabled social provider choices are presented on the same surface — **one card, with the provider choices below the rule inside it, and the route to password reset on the password field's own label row** (added 4 Sep 2026 from the artboard, which draws all three at 1440, 834 and 390).
- **Content and data shown:** email address and password inputs; **on the register step, a given name and a family name, both required** (FR-9, UX-137; OQ-16's name half, closed 12 Sep 2026 — two fields where the artboard drew one, because a monogram and a salutation each need to know which part is which); **the choice to be kept signed in on this device**; **on the register step, the acceptance of the terms of service and the privacy notice — a checkbox, required, each document named as a link to S-30 that opens in a new tab, which the sentence says** (added 23 Oct 2026, project owner, task 195; `architecture.md` §12.5.6's task-195 row (4), replacing the sentence that stated continuing was acceptance — the artboard's checkbox, as OQ-24's closure records); the set of currently enabled identity providers (Google and Microsoft at MVP, per FR-2, enabled or disabled through A-18 / FR-82); route to registration; route to password reset.
- **Controls and actions:** sign in with password; sign in with a provider; register; request a password reset; **choose whether the session persists on this device — the choice governs the credential form, the provider choices being plain anchors that carry no client state**; **supply a second-factor code, or a recovery code instead, where the account has one enrolled**.
- **States:** loading — initial; **second factor required** — a staged step reached only after a correct password on an *enrolled* account, offering the code field and the route to a recovery code (UC-194, UC-195; added 26 Aug 2026); error — recoverable (failed credential, rate-limited, locked out after threshold, per FR-4); error — recoverable (a wrong or spent second-factor code, which leaves the user on the staged step to retype it and counts toward the same FR-4 threshold); error — recoverable (verification pending — the account is unverified and the presented password was **correct**; the answer names verification as the blocker and routes to S-02's resend. Added 21 Aug 2026, `architecture.md` OQ-57 — a wrong password on an unverified account stays inside the uniform failed-credential state); error — permission (an identity presented that is linked to no account is offered registration rather than silently signed in, UC-05).
- **Validation behaviour:** credential failures are rate-limited and locked out after a threshold. **On the register step the acceptance is required** like the names, inline and in the summary, and an account is created with the versions of the two documents the page displayed — **a version the release has since replaced is refused** (error — recoverable: the documents changed while the page was open, and reloading shows the versions in force; task 195). **UX-108** applies with force here: no cognitive function test shall be required to sign in, and password managers and paste shall work everywhere.
- **Exits:** per §4.3 — no memberships → S-04; exactly one membership → S-05; more than one → S-05 where the session names one still held, and S-37 otherwise (added 15 Sep 2026, task 83). Registration by password exits to the verification challenge (S-02) — **or, from a live invitation for that address, straight back to it signed in** (S-03; added 28 Dec 2026, project owner, task 308). **A sign-in answered with a recovery code exits to S-28 first**, where the arrival notice states how many codes remain and offers the destination the branch above — or `?return=` — would have reached, so an invitee keeps the way back to the invitation (amended 6 Oct 2026, project owner, task 190; `architecture.md` §12.5.6's task-190 row (1); UC-195 step 3) — A-01's exit to A-19 after a recovery, for the same reason.
- **Use cases:** UC-01, UC-02, UC-03 (provider-asserted case), UC-04, UC-05, **UC-194, UC-195**.
- **FRs:** FR-1, FR-2, FR-4, FR-82, FR-208. **Requirements:** NFR-95. **Also** FR-5, FR-9, FR-10, FR-11, FR-204, FR-205 — the requirements whose blocks name this screen (added 6 Oct 2026).

**The second-factor step was added 26 Aug 2026** (task 27.2), with UC-194 and
UC-195. It is the same two-step shape A-01 already stages for the admin realm and it is deliberately
**not** the same screen: NFR-65 keeps the two realms disjoint, so the tenant step is built here over
task 21's sign-in rather than reached from the console's.
**An account with no factor is never challenged** — NFR-95 is opt-in, and a step everyone sees is
enforcement. And the step must not say more than a correct password already says: reaching it
discloses that this account has a factor, which is why nothing before the password may hint at one
(NFR-64).

**It is a staged step with its own address** (`/sign-in/factor`, built 27 Aug 2026). This is a route of its own within one `S-nn`, as S-02 is one `S-nn` over three routes (UX-4). What makes the step *staged* is its precondition — it renders only while the
sign-in challenge is held, and opened directly it returns the reader to the password. Two
affordances share it, per the controls list above: the authenticator code, and the recovery code
offered on the same surface rather than behind a support request, because UX-108's point is that a
person without their authenticator must not need a second device to get in. The step carries its
own **expired** state, since the challenge is time-bounded and the reader may be reading it from a
phone screen: the form is replaced by what happened, what it means and the way back to S-01
(NFR-79), not by a refusal that invites a retype the server would reject.

**Amended 21 Dec 2026 (project owner, task 287): S-01 takes §4.6's one-card layout**, on its three addresses. The boards for sign-in, registration and the second factor still draw the earlier card, and this answer governs. Registration's provider buttons move inside its card, as sign-in's have stood since 4 Sep 2026.

### S-02 — Verify email · reset password · set password

- **Purpose:** prove control of an email address, and set or replace a password from a link.
- **Primary actors:** CA.
- **Archetype:** Focus.
- **Entry points:** a time-limited verification link; a single-use, time-limited reset link; the reset-request route from S-01 — **which carries the address already typed there, so the request opens with it filled in and editable** (added 28 Sep 2026, project owner). Both of S-01's routes here carry it, the password row's and the lockout refusal's, and an empty field carries nothing. **It travels in the browser's session storage, read once on arrival, and never in the URL**: an address is personal data, and a query parameter would put it in the access logs — on the arrival and again when the form submits to its own address — against NFR-30, and in the browser's history on a shared machine. Without scripting the request opens empty, as it did before.
- **Layout and regions:** single column, centred, one primary action. No further per-screen layout is specified in the source.
- **Content and data shown:** the address being verified or reset; the password policy; for a reset request, a response identical whether or not the address is registered (UC-08). **For an account holding no password, the set-password step and its success read as setting a password rather than replacing one** — the link sent to such an account says so (added 14 Sep 2026, task 155; `architecture.md` §12.5.6's task-155 row (8)).
- **Controls and actions:** request a reset; set a new password; confirm verification; **request a new confirmation link** (added 20 Aug 2026, `architecture.md` OQ-55 — the link expires in 24 h while the unverified account lives 7 days, so this is the state's only exit). Like the reset request, its response is identical whether or not the address is registered.
- **States:** loading — initial; **waiting for confirmation** — the page registration exits to, which says that it goes on by itself once the address is confirmed and that closing it loses nothing, and asks every 5 seconds while it is on screen; when the address is confirmed it says the reader is signed in and opens their next step (added 28 Dec 2026, project owner, task 308; `architecture.md` §12.5.6's task-308 row (2)); success (account active, next step offered); error — recoverable (link expired, link already consumed, password fails policy).
- **Validation behaviour:** password policy enforced on entry with the three-part message formula (§8.2). **The policy is stated as of 20 Aug 2026** — ≥ 8 and ≤ 128 characters requiring a lowercase letter, an uppercase letter, a digit and one further character (`architecture.md` §12.5.6, OQ-51); it is displayed before entry rather than only on failure, and **UX-108** binds here as it does on S-01, so paste and password-manager autofill must work on every field. Account enumeration is prevented by an invariant response. Consuming a reset link invalidates all existing sessions for the account (FR-6), which the screen must state as a consequence before it happens (P5).
- **Exits:** on verification, the founding-organization flow (S-04) or a pending invitation (S-03) becomes available — **reached signed in, with no success state between, in the browser the reader registered from; every other browser is shown the success and offered S-01** (28 Dec 2026, project owner, task 308: a link that signed in wherever it was opened would put an address's owner into an account a stranger registered) — **or, for an account registered through a provider, S-36's password step, open for 15 minutes from the confirmation** (added 14 Sep 2026, task 155); on reset completion, S-01.
- **Against the session this browser holds** (project owner, 16 Sep 2026, task 160). **A reset that ends this browser's own session ends it here too**, so the exit to S-01 reaches the form rather than being turned away by UX-136's gate as though the session still stood. **A success reached while a different account is signed in says so and offers both ways** — switch, or stay: it names the signed-in address, and the confirmed one where the screen knows it (a reset link carries none it may show); its primary action signs out and opens S-01, carrying a pending invitation's way back; a second link continues as the current account to its own home. The case arises because confirming and resetting stay reachable while signed in (UX-136), a reset ends only its own account's sessions, and a signed-in account is always a verified one — so a confirmation that finds a session here finds another address's. **Since 28 Dec 2026 a registration waiting in this browser is not signed in over that session** (task 308): the choice above is offered instead.
- **Use cases:** UC-03, UC-08, UC-09.
- **FRs:** FR-3, FR-6. **Also** FR-1, FR-2 — the requirements whose blocks name this screen (added 6 Oct 2026).
- **Amended 21 Dec 2026 (project owner, task 287): S-02 takes §4.6's one-card layout**, on its three addresses, for the reason S-01 does; its boards still draw the earlier card. What a reader is told before a form is inside the card with it, and the consequence of a new password — every session signed out — stays above the card, since it is read before the task and is not part of it.

### S-03 — Accept invitation

- **Purpose:** convert an invitation into a membership with an assigned role.
- **Primary actors:** CA.
- **Archetype:** Focus.
- **Entry points:** the single-use invitation link sent from S-16.
- **Layout and regions:** single column, centred, one primary action. No further per-screen layout is specified in the source.
- **Content and data shown:** the inviting organization; the role being granted (edit or view-only); the invited email address, to which the invitation is bound.
- **Controls and actions:** create an account by password; create an account by provider; sign in to link an existing account; accept. **Amended 25 Aug 2026 (project owner, task 26.3):** the first three are **routes, not forms**. S-03 hands off to S-01 carrying `?return=` back to itself, rather than hosting a second copy of the registration and sign-in forms — which keeps this screen a true Focus (one task, one primary action, and `accept` is it) and keeps S-01 the single place a credential is entered. The registration route additionally carries the invitation, so the account it creates is already verified (FR-3, `architecture.md` §12.5.6's task-26.2 row); so the invitee waits for no second email.
- **States:** loading — initial; error — recoverable (invitation expired, already used, revoked — and **not found**, added 25 Aug 2026: a mistyped or truncated link is its own sentence rather than a variant of "expired", and `architecture.md` §12.5.6's task-26.2 row carries the four as a closed vocabulary the API publishes); error — permission (a provider identity asserting an address other than the invited one is refused, UC-15 — **and equally an existing session signed in as any other address**, which is the same refusal reached without a provider). **The permission state carries its own resolving action (25 Aug 2026):** it names the address the invitation is bound to alongside the one currently signed in, and offers to sign out and return here as the invited person — the second way out being to ask the administrator for an invitation to the address actually in use.
- **A signed-in reader is never told to sign in** (project owner, 16 Sep 2026, task 114; UX-136's last clause). The exit under an unusable link and the callout after a refused acceptance are **remedies**, and each offers the one that fits the reader the screen actually has: **signed in, their own home page** — wherever §4.3's branch sends this session, which is S-05 for most and S-04 or S-37 where that is what the account needs — worded as the product's other *go to the home page* exits; **signed out, sign in**, as before; and **a session that ended while accepting, sign in and come back to this invitation**, since the invitation was usable a moment ago. The already-used sentence has a signed-in wording too — *if you accepted it yourself, the organization is already one of yours* — because its signed-out wording tells the reader to sign in; the other three unusable sentences never mention signing in and have one wording each.
- **Validation behaviour:** the invitation binds to the invited email address; a social sign-in is accepted only where the provider asserts that same address.
- **Exits:** S-05 in the newly joined organization; S-01, handing a live invitation to sign-in when the reader has no session. *(Exit added 6 Oct 2026, matching that screen's entry points.)* **An invitee who registered through a provider completes S-36 first and returns here to accept** (added 14 Sep 2026, task 155).
- **Use cases:** UC-15.
- **FRs:** FR-11. **Also** FR-1, FR-2 — the requirements whose blocks name this screen (added 6 Oct 2026).
- **Amended 21 Dec 2026 (project owner, task 287): one card, and a title that says what happened.** The organization, the role and the invited address stand at the card's top, the organization's name first and largest. **An invitation that can no longer be used is titled for its own reason** — *Invitation withdrawn*, *Invitation out of time*, *Invitation already used*, *Link not recognised* — where all four had read *You have been invited* above an error message. The board draws the withdrawn one; the owner gave the other three the same. The card beneath is calm: what happened, what to do, and one button. It is no error's callout, because nothing the reader did went wrong and nothing here can be put right.

### S-04 — Create organization

- **Purpose:** create the organization record and make its creator its administrator.
- **Primary actors:** OA (the creating user is granted the role by the act, D-1).
- **Archetype:** Focus.
- **Entry points:** a verified account with no memberships (§4.3); an existing user creating an additional organization.
- **Layout and regions:** single column, centred, one primary action. No further per-screen layout is specified in the source.
- **Content and data shown:** legal name, country, contact details. **Amended 29 Sep 2026 (project owner, task 177): the screen says what the act creates** — the organization, the team's account, and its first company, the one a report is about — so the name reads as the company's and the contact as the platform's, never the report's.
- **Controls and actions:** create. **Creating the organization creates its first reporting entity**, named after it (UC-49 as amended, 29 Sep 2026, project owner), so a single company never has to add one; S-13 is where it is completed and where a group adds its others.
- **States:** loading — initial; error — recoverable; success (administrator role granted, home offered).
- **Validation behaviour:** required-field validation on the identity fields; the deeper fiscal and identifier validation belongs to S-13 (the identifiers are each entity's since 29 Sep 2026) and S-23.
- **Exits:** S-05.
- **Use cases:** UC-49. **Also** UC-216 — the monitoring type, 17 Nov 2026 (OQ-28).
- **FRs:** FR-13, FR-14. **Also** FR-190 — the advisor amendment of 6 Oct 2026 (OQ-26). **Also** FR-213 — the monitoring amendment of 17 Nov 2026 (OQ-28).
- **Amended 6 Oct 2026 (project owner): S-04 also creates an advisory firm's organization (UC-196, FR-190).** The screen first asks what the organization is — **a company that reports on itself, or an advisory firm that reports for clients** — which is the organization's own type (182/8), chosen from the registered vocabulary and recorded with it; **the company is the one preselected**, as the api reads an omitted type (`POST /organizations`) (OQ-26 (10)). **For a company nothing here changes**, including that creating it creates its first reporting entity. **For a firm the screen says what the act creates, and that it creates less:** the firm's organization and its own account — **no company and no report**, the server refusing both against it (182/8, FR-190 beh. 4, 409) — and that the person creating it becomes its **Advisor Administrator**, who is the organization administrator of an organization of this type and not a role of its own (182/2). The screen says what comes next — asking clients for access — and that **nothing of any client's is readable until the client grants it** (D-15). The identity fields are the same (OQ-26 (10)). Creation from an unverified account is not available, as for a company (UC-196). **Entry points** gain S-37's *create another organization*, which is how an existing account founds a firm. **Exits:** S-05 for a company; for a firm, the firm's landing (OQ-26 (1): the firm's Home, under its own tier). **Use cases:** UC-49, UC-196. **FRs:** FR-13, FR-14, FR-190.
- **Amended 7 Dec 2026 (project owner, task 245; OQ-28 for this screen; `architecture.md` §12.5.6's task-245 row (6), (9)): S-04 also creates a monitoring organization (UC-216, FR-213).** The type choice gains a third answer — **an organization that follows its clients' reporting**, a lender or a buyer — composed as the firm's answer is: the same identity fields; the screen says it creates the organization and its account and **no company and no report**, the server refusing both; that the person creating it becomes its Administrator; and that it next adds the companies it follows, **nothing of any company's being readable until that company grants it** (D-17). **Exits:** for a monitoring organization, S-44.
- **Amended 21 Dec 2026 (project owner, task 287): the kinds are one list, and the form one card.** *What are you setting up?* and the identity fields are the card's two parts, a rule between them. The three kinds are one bordered list, the chosen row tinted; the email and the phone each have a row of their own, the phone with its country code (§11.5's Phone). What the act creates is said beneath the button.

### S-05 — Home / organization overview

- **Purpose:** answer, above the fold and in this order, *what needs my attention*, *where did I leave off*, *what is the state of everything* (UX-6).
- **Primary actors:** all authenticated actors in the tenant realm (CA, RC, OA).
- **Archetype:** Workspace composition (global tier + workspace tier + content).
- **Entry points:** sign-in; organization switch; notification deep link; wizard exit; the workspace navigation.
- **Layout and regions:** global tier persistent (organization switcher, notification centre, user menu, help); workspace tier present; content answers the three UX-6 questions in order. The same template shall scale from a single-entity organization to a multi-entity organization without a different screen.
- **Content and data shown:** the resumable report and its completion state; every entity and period in the organization with completion and validation status (UC-67, FR-23); attention items.
- **Controls and actions:** resume a report; open an entity or period; switch active organization; open the notification centre.
- **States:** empty — first use (no entity or period yet: teaches the object and offers the one action that creates it); loading — initial (skeleton matching final layout); loading — refresh (prior content stays visible); partial (some data resolved, some failed, with per-part retry); **error — permission** (added 7 Sep 2026 with task 32.4, and it is S-06's addition of 5 Sep applied where it also holds: the overview read is open to every member, so a request whose organization did not resolve arrives here rather than at a role refusal — UX-1's boundary, naming who can grant access. It was implemented before it was listed, which is the omission UX-90 calls a defect); error — recoverable; read-only (view-only membership: the same entries, and the one write — starting a report — absent, per FR-25's clause).
- **The heading greets the reader** (29 Aug 2026, project owner, task 30.5; built with task 140). The `h1` names the reader by UX-137's derived display name, and the organization is the `hgroup`'s tagline beside the role — the artboard's anatomy; the organization stays visible twice, on the band's plate and on this line (UX-2). The name may be the address (UX-137's fallback, not a special case). **The salutation is plain**, because the session carries a locale and not a time zone, so the server cannot know the reader's hour: *Bine ați venit* / *Welcome* / *Добро пожаловать*, each authored in its own locale and formal (UX-135). That half is this amendment's, not OQ-16's (OQ-16 is the register's name field and consent checkbox).
- **The arrival sentence** (recorded 26 Aug 2026, review; built with task 30.5): `POST /invitations/acceptance` answers a `grant` of `created` / `reactivated` / `already_member`, and S-03's exit lands here — so this screen says which happened. Without it somebody who already had access sees exactly the landing a new member sees, and learns nothing from having clicked.
- **The three regions, split with task 32.4** (7 Sep 2026). UX-6's order is built from what exists: *what needs my attention* is every entity and period whose filing is not settled, soonest deadline first, with a passed due date marked; *where did I leave off* is the report touched most recently, resuming through S-07's own resolver rather than at a step this screen picks; *what is the state of everything* is FR-23's table, one row per entity and period **including the periods no report has been opened against** — which is the row the readiness question most needs and the reason the overview reads periods rather than reports (`architecture.md` §12.5.6). **Completion and validation status are drawn since task 42.2** (FR-23 AC-7): the standing reads readiness, and each row's completion is the last validation run's summary, worded as S-06's column is. No *due soon* threshold is drawn — deadline lead times are FR-173's notification configuration (`leadTimesDays` on the deadline category since task 51.2, `config/seed/notification-category.reporting.report_deadline.json` l.4), which this screen does not read — so it states a deadline that has **passed**, a comparison rather than a chosen number, read in the period's own timezone (NFR-34). **UX-13 is discharged on the row rather than assumed**: a locked period and a view-only membership both remove a row's action, so the locked one says so — three causes must never produce one indistinguishable read-only state, and the third (a suspended entitlement, UC-142) is task 54's and absent rather than guessed at.  **The resume region renders only when there is a report to resume**, and it is a sentence and a link: UX-6 says a single-entity organization *"reduces to one resumable report"*. *(The sentence and the link became the artboard's resume card on 21 Nov 2026, below; still one report.)*
- **`loading — initial` became a region's rather than the screen's** (11 Sep 2026, task 115). The four regions are sibling Server Components, and only the overview waits on a read of its own (`GET /periods`); the heading and the membership list resolve from memberships the global tier already reads, so the shell paints while the filings stream in behind one Suspense boundary. The skeleton matches the region's commonest shape (three filing panels), not its widest; it is a skeleton rather than a spinner, because UX-115 reserves spinners for *"indeterminate waits with no known shape"*.
- **Amended 5 Oct 2026 (project owner, task 182, 182/16): rows are periods only.** An entity with no period has no row, and S-13 is where it is seen. The periods of an archived entity stay in the table and are not attention items.
- **Amended 9 Oct 2026 (project owner, task 187; `architecture.md` §12.5.6's task-187 row): an archived entity's period says why it asks for nothing.** It is never marked overdue and its report is not offered as *where did I leave off*. Where its row would offer to start a report, it says the entity is archived — the locked period's caption, for the other cause (UX-13); a report that exists still opens.
- **Amended 6 Oct 2026 (project owner, task 190; `architecture.md` §12.5.6's task-190 rows (4) … (6)): the second-factor prompt.** While the active membership is an Organization Administrator's, the account holds no confirmed second factor and the prompt has not been dismissed, a callout above the regions recommends one — what the role can do that makes it worth having (authorise payments, export the organization's whole record), what it costs (an authenticator app, a minute), and two actions: *set it up*, to S-28, and *not now*. **It is a prompt and never a gate**: nothing on the screen waits on it, and NFR-95 stays opt-in (UC-193's trigger). *Not now* is remembered on the account for good and hides it on every device; turning the factor off on S-28 brings it back. A member who is not an administrator never sees it.
- **Amended 21 Nov 2026 (project owner, task 255; `architecture.md` §12.5.6's task-255 row): S-05 is drawn as `EasyESG Workspace.dc.html`'s home artboards**, which govern where they draw (OQ-10). **The board**: the screen sits on the page ground with white cards; UX-6's three questions are a wide column beside a **rail** at `wide`, and below `wide` one column in the 834 artboard's order — attention, resume, the rail's cards as one row of two, then the state of everything. Each question is a small mono label with what it counts at its end (*3 items*, *last saved …*, *All reports*) above its card. **The heading ends in *New report*** (S-39), for a member who may write (FR-25). Three things the artboard draws are decided rather than copied: **(1) the rail holds the next filing deadline and the reader's organizations** — the deadline the soonest still to come among the unsettled filings (the earliest passed one where none is), counted in calendar days in its own zone (NFR-34), naming the filing it belongs to and no statute; *Plan and usage* and *Recent activity* are not drawn, billing being Stage 9's and no organization-wide activity read existing, and UC-16's membership list, which the artboard has no slot for, takes the rail's second card; **(2) *where you left off* is the artboard's resume card** — the report's title as S-07's bar names it, its period, *N / M modules complete* counted as S-07's list counts it, the strip of every module the report asks, each in S-07's state and tone (a module *omitted*, never *not material*: UX-29), its legend naming only the states shown, the module where work stopped ringed and named, and *See all modules* beside *Continue {module}*, which lands where the report's own address would; a viewer or a locked report is offered *Open {module}*. This replaces the 7 Sep 2026 sentence that the resume region *"is a sentence and a link"*; it still renders only when there is a report to resume, and still one report. Its modules and last run are read behind its own boundary, its skeleton holding the strip's geometry; where they cannot be read the card keeps the sentence and the way back; **(3) *needs your attention* is one card of items** — each a toned mark, a sentence and its one way on — holding the unsettled filings in their existing order (a passed deadline, answers needing a fix, a period with no report, work in progress, a report ready to file), **and, for an Organization Administrator, the invitations nobody has accepted** after them, the one lapsing soonest first, each leading to S-16 opened on that address; an administrator whose invitations could not be read is told so beneath the list. **The state of everything is the artboard's table** — entity, year with its due date, the standing with its completion (*In progress · 3 of 10*) and the answers left to fix, the last activity, and the row's action — a list of rows at compact. **The greeting stays plain** (*Welcome*, 29 Aug 2026's reason): the artboard's *Good afternoon* needs the reader's hour, which the session does not carry.
- **Amended 21 Dec 2026 (project owner, task 288): the screen as the design review drew it.** The grey page and the white cards stand; four things move. **The state of everything is a table of one shape**: its *State* column reads, on every row, the state's word, then the completion as a bar of one length, then *17 of 20 modules complete* with *Outstanding: 2* at its end; a row with no report, or none checked, says so and draws no bar. **Every row ends in one control at one width** — *Open*, or *Start* where the period has no report and the reader may write — outlined, and named for its report to a screen reader. **The page has one solid button**, *Continue* in the resume card; *New report* and *See all modules* are outlined. **What support is doing here is said once**, by the chrome (UX-124). The review drew a report in progress grey and a passed deadline amber; §11.5's meanings hold instead, amber for the first and red for the second, so a state has one colour on every screen. *(`S-05-home`, `S-05-home-support-active`, `S-05-home-support-request`)*
- **Amended 29 Dec 2026 (project owner, task 312): the first-use card starts a report.** Before any reporting period the screen shows one card that says what a report is and offers *Start your first report*, its one solid button, leading to S-39, where the year is chosen and opened. It led to S-13, so a new company met entities and periods before it met a report. A view-only member reads the same card with no button (FR-25). The heading's outlined *New report* stands beside it, since the heading does not wait on the periods. **A row's *Start* carries its year** to S-39 as well as its company.
- **Validation behaviour:** none of its own; it presents roll-ups computed by the validation service (§6.4).
- **Exits:** S-06, S-07, S-13, S-14, S-15, S-16, S-17, S-26. *(Not S-12: a record's history is reached from its own record — the task-84 row (1).)* S-28, from the second-factor prompt (task 190).
- **Use cases:** UC-16, UC-67; UC-193's prompt to enrol (task 190).
- **FRs:** FR-12, FR-23. **Also** FR-9, FR-41, FR-208 — the requirements whose blocks name this screen (added 6 Oct 2026; FR-208 with task 190's prompt to enrol).

### S-06 — Reports index

- **Purpose:** find the entity/period combination to work on.
- **Primary actors:** RC, OA.
- **Archetype:** Index.
- **Entry points:** workspace navigation (live since task 32.2.2); S-05; a return from the creation flow. The workspace tier is §11.5's inventory entry, built in `packages/ui` with its state set (UX-89; 26 Aug 2026, task 26.4); S-28 sits under the global tier's user menu, not in it (task 30.1, §4.2).
- **Layout and regions:** Index fixed elements — filter, sort, empty state, row action, pagination or progressive load. **All five ship, pagination included** (project owner, 26 Aug 2026, task 26.4: no partial instance of the archetype, since the first Index is what the later ones read as licence); paging 25/50/100 per §4.7.
- **Content and data shown:** accessible entities and periods with completion and validation summary, reflecting per-report permissions so a view-only member sees the same entries without edit affordances (UC-17, FR-25). **Amended 5 Sep 2026 (task 32.2.2):** each row also carries the report's **scope**, its **last activity** and its **pinned template and taxonomy versions** — the last because DR-4 is only checkable by a reader if the pin is on the screen. The completion and validation summary is drawn since task 42.2, the last validation run's, and *last activity* ships without the actor the artboard draws, which is §6.13/UX-68's and has no owner yet.
- **Controls and actions:** filter; sort; open a report; delete a report (Organization Administrator only, behind a consequence dialogue, FR-210; amended 5 Oct 2026, 182/23 — placed on the row's ⋯ by task 192, below).
- **States:** empty — first use (teaching empty state, per Index note in §4.6); empty — filtered (distinguishes "nothing matches" from "nothing exists" and offers to clear the filter); loading — initial; loading — refresh; error — recoverable; **error — permission** (added 5 Sep 2026 with task 32.2.2: the read is open to every member, so this is the state a request whose organization did not resolve arrives in — the same state S-13 and S-15 carry, and distinct from the one below); read-only (view-only membership — the two writes disappear and the entries do not, which is FR-25's clause read literally).
- **Validation behaviour:** none of its own.
- **Exits:** S-07; the report creation flow (see OQ-21), which returns here on cancel — **and by its arrow and its trail** (30 Sep 2026, below).
- **Use cases:** UC-17, and UC-18 through the creation flow.
- **FRs:** FR-25, and FR-26 through the creation flow. **Also** FR-41, FR-66, FR-104, FR-177, FR-210 — the requirements whose blocks name this screen (added 6 Oct 2026) — and FR-20, a report whose entity is archived (added 12 Oct 2026, task 214); and FR-53, a filed row's files and the latest one's download (added 12 Oct 2026, task 216).
- **Amended 30 Sep 2026 (project owner): S-06 takes the conventions S-13 set, as S-14 did.** **The Index's *new report* stands at the end of the filter row**, after the three facets and on their baseline — S-13's row, below `wide` one control to a row with the action last — where it stood at the heading's end; a view-only member sees the facets without it (FR-25). The Index itself carries no trail and no arrow, being a section's own address. **The creation flow carries S-13's way back** — a breadcrumb above its title, *Reports / New report*, and an arrow before the title leading up to this Index. **The arrow leads up, not back to where the reader came from** (S-05's filing list is the flow's other way in): the owner's choice, so that the arrow, the trail's one step and *cancel* all lead to the same place. Neither the trail nor the arrow waits on a read, so both stand over every state of the flow, its loading state included; nothing is asked before leaving, since both choices live in the address.
- **Amended 5 Oct 2026 (project owner, task 182, 182/14): the creation flow does not offer an archived entity.** S-13's Index keeps listing archived entities; the pickers that start new work, this flow's and the one that opens a period, do not.
- **Amended 6 Oct 2026 (project owner): the creation flow is S-39, and OQ-21 closes.** Where this spec said *the report creation flow (see OQ-21)* — Exits, Use cases, FRs and the amendments of 30 Sep and 5 Oct 2026 — it now names S-39, whose entry points are this screen's *new report* action and its first-use empty state. The way back, the archived-entity rule and the filtered pickers stand as those amendments state them and are S-39's own. **Use cases:** UC-17; UC-18 through S-39. **FRs:** FR-25; FR-26 through S-39.
- **Amended 12 Oct 2026 (project owner, task 192; `architecture.md` §12.5.6's task-192 row (3), (4), (f)): deleting a report is the row's ⋯.** Each row ends in a ⋯ menu — the inventory's *Report actions*, as `EasyESG Components.dc.html` draws it — whose last item, set apart by a rule and drawn in the error colour, is *Delete this report*, for the Organization Administrator alone; a member who may not delete sees no menu. **Where the report cannot be deleted the item stays, disabled, saying why**: its period is locked, or a file of it was exported or is being made (UX-50). Choosing it opens a consequence dialogue (UX-70) naming the report and saying what follows: it leaves every list, and its data is held until the organization's retention ends. **After a deletion the list says so** — above it, in a fixed sentence, whether the deletion was made here or from S-07, which lands here.
- **Amended 12 Oct 2026 (project owner, task 214; `architecture.md` §12.5.6's task-214 row (e)): a row whose entity is archived draws *Delete this report* disabled, with the archive as its reason** (UX-50), as a locked or exported report's is; the report stays readable and exportable from its row.
- **Amended 12 Oct 2026 (project owner, task 216; `architecture.md` §12.5.6's task-216 row): a filed row says when it was filed, how many files it has, and downloads the latest**, as the artboard draws the row. Its chip names the filed-on date the mark records, *Filed on 19 May 2026*; beneath it the row counts the completed exports, *2 exports*; and it ends in *Download*, which fetches the export completed last, whatever its format and language, exactly as it was produced (FR-53), its accessible name saying whose report's latest file it is. The count is every member's and *Download* an editor's or the Organization Administrator's, a view-only member being refused the file (182/22). The taxonomy the artboard draws beside the count is the row's version column, every export being at the report's own pin. An unfiled row draws neither; its files are S-11's. **Controls and actions** gain *download the latest file* on a filed row.

- **Amended 21 Dec 2026 (project owner, task 288): six columns, as the design review drew them** — the entity with its scope beneath; the period, its year above its dates on one line; the state, its word with what a filed report holds beside it, above the completion; the last activity; the version, the template's and the taxonomy's as two quiet lines; and the row's *Open* with the ⋯ beside it, *Open the report* leaving the menu for the row. The search, the three facets and *New report* are one row above the card at `wide`, and the pager is the card's foot. *(`S-06-reports`)*

### S-07 — Report wizard — module step

- **Purpose:** the whole product for the RC actor: capture the eleven Basic Module sections B1–B11 — and, when the report's scope flag is Comprehensive, the nine C1–C9 sections additively over them (FR-177, OQ-12) — as a sequence of answerable questions.
- **Primary actors:** RC.
- **Archetype:** Wizard.
- **Entry points:** S-06; S-05 resume; a validation finding deep link (UX-22); a notification deep link (UX-63); return from S-09, S-10, S-11.
- **Layout and regions:**
  - Workspace tier suppressed and replaced by the **module list** (UX-5), persistent and always visible, carrying a per-module state indicator.
  - **Step header** showing, without scrolling, the module name in plain language alongside its standard reference (`B8 — Workforce characteristics`), completion and validation state, and how many fields remain outstanding (UX-11).
  - **Step content** composed of disclosure fields (§7.1). Its *text* keeps the reading measure of UX-74 at every width; its cards keep it up to the 1440 frame and grow beyond it (§11.1, amended 28 Dec 2026).
  - **Save-state indicator** in one fixed location (UX-35).
  - **Exit control**, single, always visible, explicitly labelled, stating that work is saved (UX-5).
  - **Validation panel** (S-08) beside the step content, simultaneously visible at `wide` (§3.3).
- **Content and data shown:** disclosure field labels, help text, values, units, state markers; prior-period value adjacent to the current input where a prior period exists (UX-31); provenance for values derived elsewhere, such as B3 from the calculator (UX-12); B1 values pre-populated from the entity master record but editable in place (FR-27, UX-109).
- **Controls and actions:** enter a value; choose a unit from a constrained list; mark a field not available with a reason; declare a section omitted as classified or sensitive information; carry a prior value forward per field or per module; run validation; open the calculator; open field history; preview; export; exit.
- **States:** empty — first use (a period newly opened, no answers yet); loading — initial (skeleton matching final layout, no shift on resolve); loading — refresh; partial; error — recoverable; error — permission; **read-only** (a locked period UC-57, a view-only membership, or a suspended entitlement UC-142 — same layout as edit mode with affordances removed and a persistent banner naming which of the three causes applies and what restores editing, UX-13); offline / queued; pending — async (export or calculation in flight); success.
- **Validation behaviour:** inline at the point of entry and rolled up per module and per report (UX-20); conditional fields appear and disappear live from B1 answers with an announcement naming the cause (UX-26, UX-27); a value entered into a field that subsequently disappears is retained and the user is told so (UX-28); year-over-year movement beyond a configured threshold raises `inconsistency`, not `error`, and states both values and the change (UX-33); B1 shall be completed before any conditional module is presented (UX-9).
- **Exits:** exit control → S-06 (amended 6 Oct 2026, task 203.5: the arrow always leads to the reports); S-08; S-09; S-10; S-11; S-12; S-28 in a new tab, from the re-authentication dialogue's recovered stage (task 190).
- **Use cases:** UC-18, UC-19, UC-20, UC-21, UC-22, UC-23, UC-24, UC-25, UC-26, UC-27, UC-28, UC-29, UC-30, UC-31, UC-37, UC-45, UC-46; and, through the draft-integrity pattern, UC-35 and UC-36 (see OQ-5); UC-195's step 3, in the re-authentication dialogue (task 190); UC-192, the scope raised from the list and lowered from the bar (task 78.3); UC-183, C1 (task 79.1); UC-184, C2 (task 79.2); UC-185, C3 (task 79.3); UC-186 … UC-191, C4 … C9 (tasks 79.4 … 79.9). **Also** UC-227's notice and UC-230's read-only reading — 17 Nov 2026 (OQ-28).
- **FRs:** FR-24, FR-26, FR-27, FR-28, FR-29, FR-30, FR-31, FR-32, FR-37, FR-38, FR-39, FR-40, FR-46, FR-47. **Also** FR-5, FR-20, FR-33, FR-34, FR-41, FR-42, FR-45, FR-54, FR-104, FR-177, FR-208, FR-210 — the requirements whose blocks name this screen (added 6 Oct 2026). **Also** FR-222, FR-225 — the monitoring amendment of 17 Nov 2026 (OQ-28).
- **Amended 30 Sep 2026 (project owner, task 179.1): the chrome is drawn as the artboards draw it**. **The bar is `EasyESG Reporting Screens.dc.html`'s**, drawn on every step: a white bar beneath the global tier, **in place while the step scrolls beneath it**, as the workspace band it replaces is (§4.2, amended the same day). At its start the square arrow S-13 and S-14 draw, leading to S-06; beside it the report, named by its year and scope — *VSME 2025 — Basic Module* — and beneath that the company, the period and the report's standing in S-06's words: *Brutăria Lina SRL · 1 January – 31 December 2025 · in progress*. **The company is named although the artboard omits it**: an organization holds several companies (S-13), and the band names the organization, not the company. The title is not a heading; the step's is the page's one. At its end the save-state indicator, *saved* carrying the time of the last stored answer — *All changes saved · 12:04* — then *Export*, which opens S-11 (task 47.3), and *Review the report*, which opens S-10 (task 43.2, **amended 10 Oct 2026**) — each asking first, as the exit does, where answers are not yet sent, since both read what the platform holds. **UX-5's exit is the arrow**: its name, which a screen reader hears, is the sentence the exit already carried — *leave the report; your work is saved* — and the indicator beside it says the same in view; the question about unsent changes and the check that the session is still held are unchanged. This is the reading of UX-5 the artboard takes, recorded here rather than as an amendment of that rule.  The artboards' collaborators' avatars are not drawn, having no source, and neither is *Check my report*, which is S-08's.
  **The module list is `EasyESG Reporting Core.dc.html`'s rail** (its *Wizard shell* and *S-07 Report wizard wide* frames). Each group — the Basic Module, and the Comprehensive Module where the scope carries it — heads with its name, how many of its modules are done out of those that count, a bar of one segment per module in its state's colour, and a sentence naming what is discounted and what waits. Each module is its reference and plain-language name — *B1 — Basis for preparation*, the names platform-authored in three locales and shipped with the release, as navigation shorthand rather than EFRAG's module titles (*amended 1 Oct 2026, project owner, at task 179's review*: NFR-24 is read as governing the labels a report shows and exports; `architecture.md` §12.5.6's task-179.1 row) — with a mark and a line in words: *Complete*, *In progress · 3 outstanding*, *Not started*, *Omitted*, *Waits on your B1 answers* — the artboard's *Appears once B1 is complete*, worded for what the module waits on, since the list never gates — or *Does not apply*. Omitted modules are discounted from the count (UX-21), and so are those B1 has ruled out (`architecture.md` §12.5.6's task-91.3 row). **The list holds the modules the report's scope asks** (*amended 1 Oct 2026, project owner, at task 179's review*): a Basic report's eleven, the Comprehensive group only where the scope carries it (FR-177, UX-9); a C module's address on a Basic report answers *not found*. What the list reads from validation is the task-42 amendment's, below. No state is carried by colour alone. **At 834 the list is a strip and at 390 a stepper**, as *S-07/S-08 narrow* draws them: a row of references, each with its mark, the current one marked, and a *+n* that opens the whole list; at 390 the current module's reference, position and name, and *All modules*, which opens the list as a drawer. The bar shortens with the frame — at 390 the arrow, the title, the indicator and a ⋯ menu holding both actions.
- **Amended 30 Sep 2026 (project owner, task 180): B1 opens with what the company record knows, and says so.** The record's values follow the company into B1 until B1 is first opened (FR-27 as amended), so a company filled in after its period opened arrives in the report. A value the record gave carries *From the company record* in the field's marker for as long as it still holds what the record gave — shown before it is stored as after — and a site the record gave is named by the company's name for it, *Site 1 — Bakery and offices*, until the reporter re-addresses it.
- **Amended 1 Oct 2026 (project owner, tasks 179.2 and 179.3): the step is drawn as `EasyESG Reporting Core.dc.html` draws it** — its *Report wizard — B1, mid-session* frame, the field's *part by part* and *eight states* frames, and *The same wizard at 834 and 390*.
  **Each question is a card** — the surface, a hairline and the card radius — and the card's edge takes the tone of a **finding or a declaration** (inconsistency, error, a link that does not open, not available) and no other: a field still to answer keeps the plain edge, as the artboard's *Not answered* card does, or a first visit would be a wall of amber. The state marker is a bordered pill in its tone, the field's message a tinted box with its mark, *Mark not available* an outlined button. **A single choice of two to four answers, and every yes/no, is drawn as option cards** — the artboard's *Which option are you reporting under?* — beside one another while they fit and stacked when they do not, with the answer as text on a read-only step; longer choices stay the select or the search they are. An answer is changed, never cleared back to unanswered, as with the select it replaces. The artboard's second line on each card is not drawn: EFRAG words its answers and gives them no such sentence. **A repeating group is one card per row** — *Site 1 — Bakery and offices* — its questions inside as rows divided by hairlines, so cards never nest, with *Add a site* at the foot of the axis's last card. **Single questions come first and repeating groups after them**, each in the standard's order otherwise, so B1 opens with what the report is rather than with a site's street; a breakdown or a classification stays where the standard puts it, being one question answered several ways. The artboard's *Required* tag, *Why this is asked*, the field's history and its reporting-period card have no source yet and are not drawn; the plain-language question wording is task 94's.
  **The heading** (179.3) carries the module's position above its name — *Module 1 of 11*, counted in the list the scope asks — then a sentence saying what the module covers, platform-authored in three locales and shipped with the release, and beside them the module's state in the list's own words — *In progress · 3 outstanding* — wrapping beneath the name on a narrow frame. A module not started says beneath its state how many fields are left, the count UX-11 asks the header for and the list's *Not started* does not carry. Its findings are the task-42 amendment's, below. **The foot** carries *Back: B1* and *Next: B2 — Practices and policies*, each absent where there is no module that way; *Back* names its module at every width, since *Back* alone is a link a screen reader lists without saying where it goes (WCAG 2.4.4), and below `wide` *Next* names it by reference — *Next: B2* — as the 834 and 390 frames draw it. **The artboard's *nothing to save* sentence is not drawn** (project owner, 1 Oct 2026): it was untrue on a locked report and beside a failed save, and UX-35 gives save state one place, the bar's indicator. A step change by the foot is a step change by the list — nothing is lost and the session is checked first — and it **never gates**: *Next* leads to the next module whatever its state, as the list does (the artboard's *rail that never gates*; UX-9 is met by what a module asks, its fields switched by B1's answers, rather than by refusing the way to it).

- **Amended 6 Oct 2026 (project owner, task 190; `architecture.md` §12.5.6's task-190 row (3)): the re-authentication dialogue says how many recovery codes remain.** When the session is re-established over the step with a recovery code, the dialogue does not close at once: a last stage states that a recovery code was used and how many remain, read as S-28 reads it, offers *manage recovery codes* — S-28, opened in a new tab so the step is not left (UX-38) — and *continue*, which resumes the step. A code from the authenticator closes the dialogue as before (UC-195 step 3).

- **Amended 8 Oct 2026 (project owner, task 42; `architecture.md` §12.5.6's task-42 row): the list, the heading and each field read validation.** The module list and the step heading read the last validation run's roll-up — *Complete*, *In progress · 3 outstanding*, *Not started* — as the run left it, with *Omitted*, *Waits on your B1 answers* and *Does not apply* read as before; **before a report's first run a module with nothing answered reads *Not started* and any other *Not checked yet***, a seventh state of the list with its own mark, and the group's count reads *not checked yet* rather than a count no run has made; *not started* states no count beneath it until a run has made one, and S-08 says the report was never checked. S-09's list reads the same run. Each field shows its verdict at the point of entry, live for what the open step can check and as the last run found it for a check reaching into another module: §6.4's marker beside the label and the finding's three-part sentence in the field's message, the same sentence S-08 shows; a field still to answer that nothing requires shows no marker. *Check my report* is S-08's, below.
- **Amended 12 Oct 2026 (project owner, task 192; `architecture.md` §12.5.6's task-192 row (3), (4)): the bar's ⋯ is drawn at every width.** From `medium` up it holds what the bar's buttons do not — *Delete this report*, for the Organization Administrator alone, disabled with its reason where the period is locked or a file was exported (UX-50) — and a member who may not delete sees no ⋯ there; below `medium` it holds *Export* and *Review the report* as before, with *Delete this report* last, set apart by a rule. The deletion is behind the same consequence dialogue as S-06's, and lands the reader on S-06.
- **Amended 12 Oct 2026 (project owner, task 211; `architecture.md` §12.5.6's task-211 row): a computed figure is shown as the report prints it.** A calculated or derived figure is rounded once, half-up, to the places the step read serves for its field — its unit's, else its element's: the intensity to seven, the accident rate to two — and a share, B8's turnover rate and B10's coverage and pay gap, reads as a percentage to two decimals of the percent, signed where it is negative, *12,50 %* rather than *0,125*. UX-28's *Kept: …* notice quotes a hidden one exactly so. A figure the reporter typed is shown as typed.
- **Amended 12 Oct 2026 (project owner, task 214; `architecture.md` §12.5.6's task-214 row): a report on an archived entity is read-only, and says why.** The archive is a read-only cause of its own beside the lock and a view-only membership (UX-13): its banner says the entity this report is for was archived, that the answers can no longer be changed and nothing restores that, and that the report can still be checked, previewed, exported and marked filed. It outranks the lock — reopening the period would restore nothing — and S-09 shows it the same way. The bar's ⋯ draws *Delete this report* disabled with the archive as its reason (UX-50).
- **Amended 27 Oct 2026 (project owner, task 78; `architecture.md` §12.5.6's task-78 row): the scope is changed on the report itself, in both directions.** **Raising** is the artboard's callout beneath the Basic group of a Basic report's module list — *The Comprehensive module is not part of this report.* and its link *Add C1 – C9* — taken at once, with no dialogue, and landing on C1, as *20 · S-07* draws it; every B answer stays as it was (UC-192). **Lowering** is an item of the bar's ⋯ on a Basic-and-Comprehensive report, *Remove the Comprehensive module*, behind a consequence dialogue (UX-70) that names the C modules holding answers and says they are kept, hidden, not counted and not exported, and come back if the module is added again (FR-177, beh. 4); it lands at the report's resume point. Both are offered to an editor and the Organization Administrator, and neither on a read-only report, whatever its cause (UX-13). A refusal is three-part and lands where it was asked: raising's as an Expiring callout beneath the link, lowering's inside its dialogue, as the deletion's does. **B1's *basis for preparation* is the scope** (FR-27 as amended): it shows the scope's option, is not typed into, and says beneath it that the module scope is changed from the report itself. The group head's *added 3 Apr* and C1's *Added on …* sentence are task 79.1's, with C1's form.
- **Amended 27 Oct 2026 (project owner, task 79.1; `architecture.md` §12.5.6's task-79.1 row): the Comprehensive Module says when it was added, until it is answered.** On a report whose scope was raised after it was created, and for as long as no element only the Comprehensive scope asks holds an answer, the module list's Comprehensive group says *added* and the day in place of its count, and C1 opens with *The Comprehensive Module was added on* the day*. Nothing you answered in the Basic Module changed.* in place of its summary — *20 · S-07*'s opening, naming the module where the artboard's *Added on* would read as C1's own. From the first such answer both read as *25 · S-07 · C1* draws them. A report created with the Comprehensive Module never says it, and nothing names who asked. **C1 is *25 · S-07 · C1*'s four narrative fields** on the field anatomy, with the help the step read serves; frame 20's derived *Total energy consumption* and *Emission reduction target* are not C1 elements in EFRAG's package and are not drawn, and frame 25's typical-length counts stay deferred with UX-19's soft target.
- **Amended 28 Oct 2026 (task 79.2, against EFRAG's package under task 36.8's standing rule; `architecture.md` §12.5.6's task-79.2 row): C2 is the package's three narratives.** The description of the practices, policies and initiatives B2 states, the most senior level accountable for them, and the description of a target, in the taxonomy's order, on the field anatomy with the help the step read serves — which says, as the package asks, to mention a practice that covers suppliers or clients, and that the accountable level is answered where the undertaking has decided it. The step does not recall B2's answers. **No artboard draws C2**: *26 · S-07 · C2 Targets and progress against them* draws GHG reduction targets against a base year, which is C3 in the package, and frame 27 C3's transition plan; both are read for C3 (task 79.3).
- **Amended 28 Oct 2026 (project owner, task 79.3; `architecture.md` §12.5.6's task-79.3 row): C3 states its targets at their own years beside B3's figure.** The base year and the target year come first, each a field taking four numerals. Then each of B3's eight emissions is one group of three rows — *This reporting year — answered in B3*, B3's figure shown as B3 holds it and not typed into; *Baseline year*; *Target year*, the members' own labels — and beneath them, where they can be worked out, *Change sought from the base year* and *Change so far, this reporting year against the base year*, each a signed percentage to two decimals, moving as the figures are typed and never stored. The location-based Scope 1 and Scope 2 total is worked out at each year, as B3's is. Then the main actions, and the transition plan's description and adoption date, shown to every reporter until task 80.1 gates them on the sector. *26 · S-07* and *27 · S-07* are read as C3's artboards (the task-79.2 row (5)) for the targets and the plan; frame 26's *Have you set any sustainability targets?* and *Targets on topics other than climate* have no element and are not drawn, and its *Change sought* is worked out from the target year's figure rather than typed.
- **Amended 29 Oct 2026 (project owner, tasks 79.4 … 79.9; `architecture.md` §12.5.6's task-79.4 … 79.9 rows): C4 … C9 are the package's, on the field anatomy.** C4 is four narratives and the adaptation yes/no between the horizons and the adverse effects; C6 the policy yes/no, the choice of what it covers, its *other* specification and the complaint yes/no; C7 the two incident yes/no answers, each followed by what it asks — the rights, five of them, the actions, the value chain's specification — shown whatever the answer, as the template prints them, with a validation run finding C7 complete on two answers of no. **A figure the template works out is shown worked out, with what it is worked out from beneath the fields**, as B9's rate is: C5's female-to-male ratio over its two management counts, C9's gender diversity ratio over the board's two counts — zero where either is, the template's cell — each to two places, and C8's fossil-fuel total over coal, oil and gas. **C8's benchmark exclusion is worked out from four yes/no questions beneath the fields**, the template's revenue thresholds, drawn as the yes/no cards every boolean disclosure is, the exclusion itself shown as *Yes* or *No* and not chosen. **Every step reads the standard's presentation order** — section, then each element after the one it belongs to (the task-79.6 row (4)) — so a specification follows its question and C8's exclusion follows its revenues; task 179.2's repeating groups still follow the single questions. **Frames *28 … 33 · S-07* draw C4 … C9 under the module list's earlier names and with content EFRAG's package does not carry**, so they are read for what the package carries too, as frames 20 … 27 were for C1 … C3: frame 28's site-by-site hazard screen and its horizons as three checkboxes are not C4 elements (the package asks the hazards, the assessment and the horizons as narratives); frame 29's share of women, training hours and turnover are B8's and B10's, and its self-employed and agency counts are C5's; frame 30's attachment and its eight-item coverage list are not the package's, whose list is six and whose complaint mechanism is a yes/no; frame 31, *C7 Governance*, is the package's C9 — the counts drive the ratio and both are shown, though its *40 % · 2 of 5* is women over the whole body where the template divides women by men; frame 32's exclusion is *worked out, not asked*, as built, from the template's four thresholds rather than from the revenues; and frame 33, *C9 Value chain*, is the package's C7, whose nil return it draws. Its follow-on hidden while the answer is nil is an applicability condition over an answer, which is task 80.1's (`architecture.md` §12.5.6's task-79.2 row (2)), so C7's follow-ons stay shown.
- **Amended 29 Oct 2026 (project owner, task 80.1; `architecture.md` §12.5.6's task-80.1 row): a follow-on appears under its yes, on the step, as the reporter answers.** Wherever a field is asked only after another's yes, or after a choice of *other* — B1's other legal form, its list of unchanged disclosures and the link; B4's URL; C2's target description after B2's target; C6's contents after its policy and their *other* specification; C7's rights, their *other* and the actions after an incident, and its value chain's specification after awareness — it is not rendered until that answer is stored, and appears beneath it once autosave has it, the step read again with no reload and no lost focus; an unanswered question hides it as a *no* does, and an answer it held is kept, UX-28's notice standing where it was. C3's transition plan, its description and its date of foreseen adoption, appear only where B1's NACE answer is in a high climate impact sector, sections A … H or M. **UX-27's note names where the answer that brought the questions is**: *in B1* or *in B2* where it is in another module, with a link to that answer, and nothing where it is on the step itself, with a link to it there. A kept answer's notice (UX-28) says why its question is hidden — *you answered No to …*, or, while that question is unanswered, *it appears once you answer Yes to …*. This supersedes the previous amendment's *shown whatever the answer* for C6 and C7, and the C3 amendment's *shown to every reporter*.
- **Amended 20 Nov 2026 (project owner, task 254; `architecture.md` §12.5.6's task-254 row): a computed figure asks nothing of the reporter, and is shown as soon as it can be worked out.** A figure the platform works out — B8's turnover, B9's accident rate, B10's coverage and pay gap, C5's and C9's ratios, C8's exclusion, B3's total and intensity — carries no finding of its own: the values it is worked out from carry them, on their own boxes, worded for a value a figure needs (*Enter the value, and the figure is worked out automatically*) rather than offering a not-available declaration an input has no control for. **While it cannot yet be worked out, its card says what it waits on**, in the field's message line: *Worked out automatically once you answer:*, then each operand a link to its box — *on this step*, *below* for an input beneath the figure, or *in B1* for B1's headcount — and the empty figure reads *Not worked out yet* rather than *Not answered*. An operand the platform offers a value for, EFRAG's 2 000-hour year, is not listed, since the figure never waits on it. **The figure appears the moment its last operand is answered**, on the screen that typed it, with no reload. An input's finding is the field message's tinted box beneath the input, in its verdict's tone, and a finding's link lands focus in the input as it does in a field.
- **Amended 7 Dec 2026 (project owner, task 247.2; OQ-28 for this notice; `architecture.md` §12.5.6's task-247 row (4)): the step says who can see the report.** While a monitoring organization the company granted has named this report in answer to its request (FR-222), an informational callout above the step's heading names it — *Banca Exemplu can see this report as it is filled in* — and, where several can, names each. It is shown to every member for as long as the access lasts, carries no act, and is not drawn once the report is un-named, the access ends or its last day passes.
- **Amended 22 Dec 2026 (project owner, task 290): the step as the design review drew it** (`S-07-B1` … `S-07-C9`, `S-07-locked`). The owner answered what the review left open, the same day:
  - **A total made of its parts is worked out and never typed.** B3's renewable plus non-renewable, for each of its three energy groups, and B7's recycled plus disposed, for each kind of waste in mass and in volume. It adds what is entered, one part alone included, because that is what EFRAG's workbook does in the same cell, so the PDF and the Excel file agree (FR-29). B3's *Total energy consumption* and B7's totals of waste generated stay typed.
  - **A company-record field stays editable in the report** (FR-27, UX-109), where the board drew it fixed. It carries *From the company record* while it still holds what the record gave, and *Edit in the company record* beside it leads to S-13's record for a correction meant for later reports too. The report's own basis for preparation is not such a field: it follows the scope and is shown as a read-only value.
  - **The answered line counts every question the step asks**, required or not: *20 of 24 answered*, or *All 4 answered*. A field declared not available counts as answered, and a figure the platform works out is not a question. So a module may read *Complete*, which is the check's word for what the standard requires, beside a line with questions left. The line is live over what is on the screen, unsent answers included. *Show only what's left* hides the answered questions; a question answered while it is on stays until the switch is next turned, since a field that vanished under the reader's hands would take the focus with it.
  - ***Use last year's answer*** takes the place of *Carry forward* on an empty field that had an answer. The act is unchanged: the value is copied, marked as carried and offered for confirmation (FR-47).
  - **The characters count stays** under a long text, where the board had dropped it (UX-19).

  **The frame.** A grey page, each question a white card on it. The module's state stands beside *Module 3 of 20*, above the name; the answered line is a card of its own above the questions, and is absent where the step asks nothing. In the list, the group that does not hold the open module is folded to its heading line, with a control that opens it. *Back* is an outlined button at the start and *Next* the solid one at the end, the row as wide as the cards.

  **A question's card.** An empty field is tagged *Not answered*. The foot is one quiet row under a hairline: *Prior period*, then *Changed once · history*, and *Mark as not available* as a text button at the end. **What was answered last year is worded as this year's control words it**: *Yes* or *No*, an option's label, an activity's name, a share as a percentage, a figure rounded as FR-29's behaviour 4 rounds. No stored value, key or code is shown. A group's title is a step larger than its parts'.

  **Grouped figures.** An energy group states its help once, and its three columns stand in one row where the card has room. A kind of waste sets volume beside mass. C3 sets the baseline beside the target, beneath this year's figure. A total is a dashed box with its sum's sign, and beneath it what it was worked out from: *Worked out: 120 + 380*.

  **A computed figure is §11.5's Figure tile**: the figure and its unit, where it came from and with which factor set, last year's and the change, which takes the warning's colour only while a finding stands beneath it. *See how this was worked out*, *Replace with my own figure* and *Explain this figure* follow it.

  **The note that an answer adds questions** (UX-27) counts them in its title, says why in a line, lists them, and leads to the answer. It closes as before.

  **A short closed list of several answers is tick-box tiles**; a long one stays the search. **A step nobody may change shows each value as §11.5's Read-only value**, with its lock and the reason in words.

  **What stands above the questions**, in this order: the notice that an organization follows the report, a blue information callout with an eye; the calculator's, a green tool callout; the answered line.

- **Amended 22 Dec 2026 (project owner, task 292; `architecture.md` §12.5.6's task-292 row): a site is found by its address and placed on a map** (`S-07-B1`, and S-08's copy of the step).

  **A site is one card**, titled by its number and its address — *Site 1 — Strada Independenței 12* — or by the company's own name for it where its record gives one, and holding, in this order: **the search**, labelled *Find the site's address*, whose matches each say the street and number over the town, its district for a village, the postal code and the country; **the map**, with the site's pin, two zoom buttons and a line saying how the pin moves; and **the five fields**, the address on a row of its own and the postal code, city, country and coordinates beside each other where the card has room. The foot is one row for the card, not one per field: *From the company record* with the way to that record, last year's answers, the change history — opened on the fields that changed — and one *Mark a field as not available*, which asks which field and why. Where the five came from more than one place, each says its own beside its name. No field here is tagged *not answered*: five empty boxes in one card say it.

  **Choosing a match fills the five fields and drops the pin; every field stays editable.** A town or village chosen by itself leaves the address as it was. **The pin is moved by dragging it, by the arrow keys, or by pressing the map where it should stand** (WCAG 2.2 SC 2.5.7: nothing needs a drag), and it moves the coordinates alone. Typing coordinates moves the pin. *Not in the list? Put the pin on the map yourself* stands beneath the matches, for land with no street address: with no coordinates yet, the map shows the country or, where another site is answered, its surroundings, and the first press sets the pin.

  **Where there is no map.** A site outside the map the platform holds — Moldova — keeps the search and the fields, and a line says the map covers Moldova only. A search or a map that cannot be reached says so in the card and that the fields can be filled by hand, the map with *Try again*; the report is never held for it.

- **Amended 30 Dec 2026 (project owner, task 315; `architecture.md` §12.5.6's task-315 row): the map improved, as drawn and approved.** What the 22 Dec amendment says of the map holds except where this one speaks.

  **The map is 360 px high on a card, and opens on what is known**: the site's own pin; else its town, near enough to tell its streets, where the address or the record names one; else the surroundings of another of the company's sites; else the country. **It is read as a map**: main roads in their own colour, water, parks, the built-up part of a town, railways, and the places a person steers by — a school, a church, a park, a hospital, a town hall, a station. Shops and stops stay out.

  **Getting nearer** is by two 44 px buttons at the map's top corner, a double press, two fingers, or the wheel with Ctrl or ⌘ held. **The wheel alone scrolls the page**, and the map says how to zoom when it is tried over it.

  **One line stands beneath the map and keeps its height whatever it says**: how to move the pin; for a site with none, that the map can be pressed where the site is, with *Put the pin in the middle of the map* for a reader who presses nothing; and once a pin has moved, that it moved and the address did not, with **Undo**, which puts it back where that move took it from. A pin set for the first time offers no undo. A press moves the pin a quarter of a second later, so that a double press zooms and moves nothing.

  **Larger map** opens the same map in a dialogue titled by the site, its address beneath: the map edge to edge, where the wheel zooms by itself since nothing scrolls behind it, a third button that goes **back to the pin**, and a foot with the same line, the coordinates and **Done**. A move made there is made at once, as on the card, and *Done* only closes.

  **On a phone the card shows a still map**, 220 px high, and *Move the pin* beneath it — *Put the pin on the map* for a site with none. Either opens the larger map over the whole screen, where one finger moves the map and another drags nothing by accident: a map that answers a finger inside a long form takes the form's scroll.

  **A read-only step keeps the fields as it drew them**, with neither search nor map: both exist to fill an answer.

  **A subsidiary's registered address** takes the same search in its own field, with no map: a match fills the address in one line, and any other text is kept as typed, for an address in a country the search does not hold.

  ***Show only what's left*** keeps a site's card while any of its five questions is open, whole: the map and the search are of no use beside half its fields.
- **Amended 29 Dec 2026 (project owner, task 313; `architecture.md` §12.5.6's task-313 row): a row that can be added can be removed.** Every list with an *Add* — sites and subsidiaries, materials, pollutants, kinds of waste, countries of employment — carries *Remove* in the foot of each row, at its end, on every step that asks about the list, B5's sites with B1's.

  **An added row still empty goes at once**, with nothing asked: it is the press being taken back. **Any other row is asked about first** (UX-70), the dialogue naming it, saying that its answers go with it — a site's in B1 and in B5 — and that the company record and the other reports do not change. **A site with energy invoices in the calculator is not removed**, and the dialogue says to delete them there first. A row left is numbered by where it stands, so one site is *Site 1*.

  **A list's only row, when it is empty, offers no *Remove***: there is nothing to take away, and an empty list is one blank row. Removing the only row that holds answers leaves that blank row. A read-only step offers none. Focus goes to the list's *Add*.

### S-08 — Validation panel (in-wizard, persistent)

- **Purpose:** make an eleven-module report navigable by finding, and present validation as a working tool rather than a gate.
- **Primary actors:** RC, OA. *(Amended 5 Oct 2026, 182/22: a view-only member reads the findings and the roll-up and is not offered the run control.)*
- **Archetype:** Panel.
- **Entry points:** S-07 (persistent, simultaneously visible at `wide`); a deep link to a specific finding (UX-4).
- **Layout and regions:** dismissible, non-modal, retains position (Panel fixed elements). Positioned beside the step content.
- **Content and data shown:** findings grouped and rolled up per module and per report; the rule explanation for each finding; the roll-up discounting modules declared omitted as classified or sensitive (UX-21).
- **Controls and actions:** run or re-run validation — the primary control is *check my report*, not *submit* (UX-24); select a finding.
- **States:** empty — first use; empty — filtered; loading — initial; pending — async (validation in flight, with inline progress on the roll-up while the wizard stays interactive, §8.5); error — recoverable; read-only.
- **Validation behaviour:** this screen *is* the validation surface. Validation is runnable at any completeness and is idempotent (UX-24). Every finding shall be a link that moves focus to the originating field, scrolls it into view, and displays the rule explanation (UX-22); silent scroll without focus movement is an accessibility failure (§10.4).
- **Exits:** focus moves into the originating field in S-07; export warning path into S-11; **S-13's record, focus in its IDNO field, from a finding on the entity's IDNO** — which no step holds — leaving the wizard by its leave guard (12 Oct 2026, task 210; `architecture.md` §12.5.6's task-210 row (2)).
- **Use cases:** UC-37, UC-38, UC-39, UC-40.
- **FRs:** FR-40, FR-41, FR-42, FR-43. **Also** FR-44 — the requirements whose blocks name this screen (added 6 Oct 2026) — and FR-16, a report whose entity holds no IDNO (added 12 Oct 2026, task 210).
- **Amended 8 Oct 2026 (project owner, task 42; `architecture.md` §12.5.6's task-42 row): the panel as built.** **Docked beside the step at `wide`; below it a count that stays in view and raises the panel as a sheet**, as *S-07/S-08 narrow* draws it, closing back to the same place. It is headed by when the last run checked the report and the run's counts — resolved, reasoned, outstanding, never a percentage (§11.5's completeness meter) — then the findings, grouped by module in the list's order, each naming its field, its weight — ***Must fix*** for a value missing, an error or an address that is not one, ***Review*** for an inconsistency, which a person decides — the same sentence the field shows, and *Go to the field*, with the conflicting field linked beside an inconsistency. **The counts and the list are the last run's** (182/26): a finding on the open step that is no longer raised as the reporter answers is listed as cleared since the last check, not removed. Reasoned gaps are counted, not listed. ***Check my report*** is the panel's primary control, offered to an editor and the OA (182/22): it sends what the wizard holds unsent first, waits saying why while it cannot, and leaves the wizard interactive while it runs; a view-only member reads the panel without it. Before a report's first run the panel's *empty — first use* says it has not been checked and offers the control. Nothing is gated by a finding (182/27). **As built (task 42.2):** docked from the Wizard shell's side-by-side width rather than the artboard's 1100px, since the shell's step and panel do not fit beside the docked list below it; the sheet is a dialogue raised from the frame's foot, closing back to the step; the filter is the panel's own, not an address; and *Check my report* sits in the panel's head at every width — the bar's *Check my report · 3* is not drawn, so there is one control where the counts it refreshes are. **As built (task 42.3):** *Go to the field* is the field's address — the step's, with the field's anchor — so it opens, shares and goes back like any address; it lands focus in the field's control, on the step it opens or in place on the open step, and a finding followed from the sheet closes it first, leaving focus in the field.
- **Amended 10 Dec 2026 (project owner, task 272; `architecture.md` §12.5.6's task-272 row): a reader who cannot write is not told to write.** Where the report is read-only — a view-only member, a monitor's officer, a locked period, an archived entity — each finding's *what now*, here and in S-07's field message, is a line naming who can resolve it for that cause, or that it can no longer be; *what happened* and *so what* are the rule's as for every reader, and a finding stays a link to its field (UX-22).
- **Amended 22 Dec 2026 (project owner, task 290): as the design review drew it** (`S-08-validation`). *Check my report* is the panel's full width, and so is the row *All · Must fix · Review*, each with its count; a finding's tag stands above its title. **The panel stays in view while the step scrolls**, as it has since task 42, and is recorded here because a board cannot show it.

### S-09 — Carbon calculator

- **Purpose:** turn utility invoices into Scope 1 and location-based Scope 2 figures without asking the user to convert anything.
- **Primary actors:** RC.
- **Archetype:** Wizard sub-flow (an instance of Wizard, §4.6).
- **Entry points:** S-07 from the B3 module step; a provenance route from a B3 derived field (UX-12).
- **Layout and regions:** Wizard fixed elements — step list, step content, progress, autosave indicator, exit — scoped as a sub-flow of the report wizard. Inputs organised by energy source and by site.
- **Content and data shown:** consumption by source (electricity, natural gas, diesel, heating fuel and so on) and by site, in the units of the user's own invoices; raw inputs, which remain visible and editable after calculation as the permanent assurance record (UX-41); results with the derivation available in one step — input → conversion → factor applied → result — naming the factor set version (UX-42); an override's superseded computed value alongside the substituted one, with attribution (UX-43); a non-blocking notice where the factor set has been updated since the result was computed, naming the pinned version and offering recalculation (UX-44).
- **Controls and actions:** enter consumption; choose unit; import consumption from a spreadsheet — choose the file and, in an `.xlsx` with several, the sheet; say which column is which; match each source, unit and site value once to an option; read which rows cannot be read and why; import the rest or cancel (FR-211; amended 7 Oct 2026, task 204); calculate; annotate; override with a reason; recalculate against a newer factor set.
- **States:** empty — first use; loading — initial; pending — async (calculation, though at p95 ≤ 1 s synchronous presentation is acceptable, §8.5); error — recoverable; read-only; success.
- **Validation behaviour:** units are fixed or chosen from a constrained list, never free text (UX-14); an imported row is resolved into the same lists, and a row that cannot be is reported by its row number with what is wrong, in NFR-79's three parts, and never entered (FR-211). An override requires a reason and shall never present an unexplained substituted figure (UX-43). Results write into the B3 fields, where the standard validation rules then apply.
- **Exits:** back to the B3 step in S-07.
- **Use cases:** UC-32, UC-33, UC-34, UC-215.
- **FRs:** FR-33, FR-34, FR-35, FR-36, FR-211; consumes FR-71. **Also** FR-20 — a report whose entity is archived is read-only here too (added 12 Oct 2026, task 214).
- **Amended 22 Dec 2026 (project owner, task 291): as the design review drew it** (`S-09-calculator`). *What goes back to B3* stands first, above the lines rather than docked beside them: one card, *Use these figures in B3* at its head, over three cells — Scope 1, Scope 2 and the factor set — each figure with what it leaves out, or that every line has one, or when B3 last took its figures, beneath it. **That button is the page's one solid one**: the notice of a newer factor set and the first line's *Add a source* give theirs up. The step takes the body's width, where a module's questions keep the reading measure. **A line is a card**: its source's icon, the reporter's own name for it as its heading, renamed in place — the source's name where they gave none — with the source beneath, its scope a pill, and ⋯ holding *There is no figure for this line* and *Remove this line*. Below that one bar holds *Enter as* — *One figure · By month*, offered where the period spans twelve calendar months — and *Replace with my own figure*; then four cells, in the same columns on every card: what the invoice says, converted, emissions, period. A line with no figure says it is not counted in the totals, offers *Enter the figure instead*, and keeps its reason open to edit. *Add a source* is the tinted button and *Import from a spreadsheet* the secondary one (§11.5). **Choosing *One figure* on a line entered by month keeps its months** (the project owner's answer): the choice shows their total and writes nothing, the twelve are given up only when a different figure is typed, and *By month* chosen before that shows them all as they were. Until this the choice itself replaced twelve figures by their sum. A reader who cannot write sees the cards without the bar and without ⋯.

### S-10 — Report preview

- **Purpose:** let the user see the artefact a bank, buyer or auditor will read, before anything leaves the platform.
- **Primary actors:** RC, OA. *(Amended 5 Oct 2026, 182/22: not a view-only member.)*
- **Archetype:** Document.
- **Entry points:** S-07; S-11.
- **Layout and regions:** page-shaped, paginated, print-accurate (Document fixed elements). The rendering follows the document layout system of §11.8, not the interface layout. **Amended 9 Oct 2026** (project owner, task 43; `architecture.md` §12.5.6's task-43 row): the document is the api's rendering, framed here, and it is paper — it does not follow the reader's colour scheme. Its pages are the ones it forces — the cover, the contents, the omissions and findings, one per module, the provenance — each a sheet, and *paginate* moves between them; where a long module breaks across printed pages is the PDF's alone.
- **Content and data shown:** the fully assembled report — narrative, indicator tables, comparatives — in the same content, same order and with the same marked gaps as the export (UX-45); override attribution markers (UX-43); version pin indicators.
- **Controls and actions:** paginate; choose the language of the preview, which opens in the account's export default (amended 5 Oct 2026, 182/34); proceed to export.
- **States:** loading — initial; pending — async (assembly); error — recoverable; read-only by nature.
- **Validation behaviour:** none of its own; unresolved findings and reasoned gaps appear visibly marked rather than omitted (UX-25, UX-119).
- **Exits:** S-11; back to S-07.
- **Use cases:** UC-41.
- **FRs:** FR-48. **Also** FR-36, FR-44 — the requirements whose blocks name this screen (added 6 Oct 2026).
- **Amended 22 Dec 2026 (project owner, task 291): as the design review drew it** (`S-10-preview`). The panel beside the document says that nothing is exported and no file is made in a small note, gives the document's languages as one joined strip, and lists its pages: the cover, the contents, and the omissions and findings, each with an icon; then the modules under *Basic Module* and *Comprehensive Module*, each by its reference; then the provenance, apart. **The page on screen is marked in the list**, and the mark follows the document as it is scrolled. **Only *Omissions and findings* carries a count** (the project owner's answer): how many disclosures are omitted and how many findings are unresolved, together, named apart to assistive technology — the numbers the document itself states, read from it once it has loaded, so the list and the page cannot disagree. A module's page carries no mark of its own; its gaps are marked in the document, where they stand. Below `wide` the list stays the strip above the document.

### S-11 — Export dialogue and history

- **Purpose:** produce the distributable artefact, and keep every previously distributed artefact retrievable exactly as distributed.
- **Primary actors:** RC, OA. *(Amended 5 Oct 2026, 182/22: not a view-only member, for the history or the re-download.)*
- **Archetype:** Panel + Index.
- **Entry points:** S-07; S-10; a notification announcing a completed export job (UX-46).
- **Layout and regions:** Panel for the dialogue (dismissible, non-modal, retains position); Index for the history (filter, sort, empty state, row action).
- **Content and data shown:**
  - Dialogue: exactly two decisions and no more — **format** (PDF · EFRAG Excel) and **language**, independent of interface language (UX-47). Where a language whose labels are platform-authored is selected — Romanian and Russian at `2026-05-01`, per T-14 as amended — a statement that those labels carry no official EFRAG standing, with **English** recommended for a bank or EU buyer. Where the report is pinned to a superseded taxonomy version, an explicit notice that the platform runs migrations and organizations are told when, with the export against the original version offered now (UX-48; amended 5 Oct 2026, 182/35). Where findings are unresolved, an explicit warning listing what is unresolved (UX-25), whose acknowledgement the api also requires (amended 5 Oct 2026, 182/20).
  - History: format, language, taxonomy version, timestamp and generating user for every prior export (UX-49).
- **Controls and actions:** choose format; choose language; export; export against the original version; re-download any prior artefact; *Mark as filed*, with the date it was filed, once an export has completed, and withdraw the mark. *(Amended 12 Oct 2026, the task-47 row (1)–(4): **migrate first** is struck — the reporter runs no migration, 182/35 — and the filed mark is added, as `design/IMPLEMENTATION_PLAN.md` places it.)*
- **States:** empty — first use (no exports yet); empty — filtered; loading — initial; **pending — async** (the defining state: export is presented as a job from the first interaction, with immediate acknowledgement, a named place to watch, and freedom to leave the screen; beyond 30 s the result is delivered by notification, UX-46, §8.5); error — recoverable; read-only (new exports blocked under suspension, UC-142, while previously generated documents remain downloadable, UX-54).
- **Validation behaviour:** export is permitted with unresolved findings after the explicit warning; it is never silently blocked, and it never proceeds silently against a version the report was not prepared under.
- **Exits:** the produced file; the notification centre (S-26) for a long-running job; back to S-07 or S-10; a finding in the warning to its field — in S-07, or **S-13's record at the IDNO for a finding on the entity's IDNO** (12 Oct 2026, task 210).
- **Use cases:** UC-42, UC-43, UC-44, UC-48. **Also** UC-231 — a monitor's download of an existing export (OQ-28).
- **FRs:** FR-41, FR-44, FR-49, FR-50, FR-51, FR-52, FR-53. **Also** FR-16 and FR-42 — a report whose entity holds no IDNO is warned of, and a finding in the warning is a link to its field (added 12 Oct 2026, task 210). **Also** FR-226 — the monitoring amendment of 17 Nov 2026 (OQ-28).
- **Amended 22 Dec 2026 (project owner, task 291): as the design review drew it** (`S-11-export`, `S-11-export-filed`). *A new file* is one card with its two decisions numbered: *Format*, two choice cards saying what each file is for, and *Language of the file*, a joined list of the three. Its foot names the file about to be made — *PDF in English* — and that it is made in the background, beside *Export*. The statement on platform-authored labels and the warning that lists what is unresolved stand between the two decisions and the foot, which the artboards do not draw and UX-25 and T-14 require. *Mark this report as filed* is a card of its own: **the control is drawn unavailable, with its reason, until a file of the report has been exported**, where it was absent. An empty history says so with an icon and no filters, there being nothing to filter.

### S-12 — Field change history

- **Purpose:** make attribution legible at the point of the value, not only in an audit screen (P7).
- **Primary actors:** RC, OA. *(Amended 5 Oct 2026, 182/22: not a view-only member.)*
- **Archetype:** Panel.
- **Entry points:** the field itself in S-07 (UX-68); S-13's entity record and S-15's attribution line for record-level history (task 84, below).
- **Layout and regions:** dismissible, non-modal, retains position. Presented as a timeline / history list (§11.5).
- **Content and data shown:** per field — who changed the value, when, and what the previous value was. Attribution is retained for users removed from the organization (UX-69, FR-55).
- **Controls and actions:** open from a field; close; navigate entries.
- **States:** empty — first use (no changes yet); loading — initial; loading — refresh; error — recoverable; read-only by nature.
- **Validation behaviour:** none.
- **Exits:** back to the originating field.
- **Use cases:** UC-47.
- **FRs:** FR-54, FR-55.
- **Amended 12 Oct 2026 (project owner, task 84; `architecture.md` §12.5.6's task-84 row).** Against `EasyESG Reporting Core.dc.html`'s S-12 frames:
  - **Entry points: each disclosure field on S-07, S-13's entity record and S-15's attribution line** — not S-05, whose exit is withdrawn, and not yet S-14's period, a site, a subsidiary or an invoice line. On S-07 the field's footer reads *Changed N times · history*, drawn where the field has changed; on S-13 the record's side column carries *Change history*; on S-15 the attribution line ends in its link. **Each is drawn only for an editor or the Organization Administrator** (182/22), and the organization's history is the Organization Administrator's alone, as S-15 is.
  - **Layout: a non-modal panel at the window's end**, a full-screen sheet at `compact` — rather than docked in S-08's rail at `wide` as the artboard draws it, because the same panel serves S-13 and S-15, which have no rail. The page beside it stays live: a press there leaves it open, and a field's history opened while it is open moves it to that field. Escape and *Close* close it, and focus returns to what opened it.
  - **Content: one subject's entries, newest first.** A field's entry heads with its answer from what to what — a side with no value a dash — and the newest is marked *current*; a record's entry names each field it changed. Each states who: the reader as themself, a person since removed from the organization marked so (UX-69), an account since erased as one that no longer exists, and a change no person made as the platform's. Then when, and for a disclosure value its source — typed, carried forward, calculated or overridden. **Every value is worded by the api**, in the reader's language; no key, member or code reaches the panel but an activity code shown beside its label.
  - **Controls: open, close, and *Show earlier changes*** while the history holds more than the twenty read. **No restore and no module or report tabs**, which the artboard draws: restoring is a write no requirement names, and a module's or a report's whole trail is a different reading.
  - **States:** *loading — initial*, *empty — first use* (no changes yet), *error — recoverable* with a way to try again, read-only by nature. The footer's count is the step's read, so it moves when the step is read again.
- **Amended 9 Dec 2026 (project owner, task 271; `architecture.md` §12.5.6's task-271 row).** An entry whose change came through an advisor firm names the firm beside the person — *through <firm>* — in the place of *access withdrawn*, which it never carries: a firm's person holds no membership of the client, and the relationship, shown on S-16, is their standing. A change recorded before 9 Dec 2026 names no firm and reads as it did.
- **Amended 22 Dec 2026 (project owner, task 291): as the design review drew it** (`S-12-change-history`). *Close* is an × named *Close*, and the entries stand on a timeline — a line down the panel with a mark for each entry, the field's current one ringed — where a rule parted them.

### S-13 — Entities index and entity record

- **Purpose:** maintain the legal entities that are reported on, and the boundary each reports against.
- **Primary actors:** OA.
- **Archetype:** Index + Record.
- **Entry points:** workspace navigation; S-05; **S-08 and S-11, from a finding on the entity's IDNO**, the record opening with focus in its IDNO field (12 Oct 2026, task 210; `architecture.md` §12.5.6's task-210 row (2)).
- **Layout and regions:** Index (filter, sort, empty state, row action, pagination) for the list; Record (identity header, grouped fields, explicit save/cancel, change attribution) for the entity.
- **Content and data shown:** legal form; **the entity's identifiers — the IDNO as primary and an LEI as an optional additional one** (UC-51, FR-16; moved here from S-15 on 29 Sep 2026, validated on entry as S-15 did, and the LEI labelled as the rule below requires; **the Index lists each entity's IDNO beside its name**, as its artboard draws it, the IDNO's *verified* marker staying FR-107's); NACE code(s); **the registered address and the contact printed on the report's cover** (FR-17 as amended, moved here from S-15 on 29 Sep 2026, task 177); site locations; consolidation basis and, where consolidated, the subsidiaries inside the reporting boundary (UC-54, FR-19); archived state.
- **The LEI field is labelled, never abbreviated bare** (28 Aug 2026, raised by the project owner; S-15's until 29 Sep 2026, when the field became each entity's and moved here with it). To a Moldovan reader **LEI reads as the currency** — the leu, plural *lei* — so a field labelled `LEI` on a screen that also carries fiscal data invites an SME owner to type an amount into an identifier.  The label carries the expansion in each locale, with the abbreviation in parentheses rather than alone — *Identificator de entitate juridică (LEI)* / *Legal Entity Identifier (LEI)* / *Идентификатор юридического лица (LEI)* — and the help text says what it is and that most Moldovan SMEs do not hold one, so an empty field reads as expected rather than as an omission. This is a labelling rule, not a new component: the field is the inventory's text field (UX-89).
- **Controls and actions:** create; edit; define consolidation scope; archive.
- **States:** empty — first use (teaching empty state offering entity creation); empty — filtered; loading — initial; loading — refresh; error — recoverable; error — permission; read-only (entitlement-reduced entities, UC-151); success.
- **Validation behaviour:** explicit save with field-level validation on the Record archetype, unlike the wizard. Entity master data is retained point-in-time so a closed period's report continues to reflect the values in force (FR-18) — a consequence the interface states before an edit that would otherwise read as retroactive. Archiving is a consequence-disclosing action (§6.14): historical reports and exports remain intact and the interface says so.
- **Exits:** S-14 for the entity's periods — **from the Index's periods column and the record's side panel** (29 Sep 2026, below); S-05; **the Index, from the record's breadcrumb** (28 Sep 2026); S-12 for the record's history — **from the record's side column**, *Change history*, for an editor or the Organization Administrator (12 Oct 2026, task 84). *(Exit added 6 Oct 2026, matching that screen's entry points.)*
- **Use cases:** UC-51, UC-52, UC-53, UC-54, UC-55.
- **FRs:** FR-16, FR-17, FR-18, FR-19, FR-20. **Also** FR-27, FR-42, FR-54, FR-107 — the requirements whose blocks name this screen (added 6 Oct 2026; FR-42 on 12 Oct 2026, task 210).
- **Amended 28 Sep 2026 (project owner)**, four changes. **The Index's add action stands at the end of the filter row**, on the facet's baseline — S-16's row and §5.2's symmetric one, below `wide` one control to a row with the action last — where the artboard drew it beside the heading. **The Record carries a breadcrumb above its title**, *Reporting entities / <the entity>*, as the record artboard draws it, in its create mode too (*… / Add an entity*): the create form had no way back but the workspace tier, and the tier did not mark the section there (§4.2's amendment of the same date). **The activity picker offers the classifier's first ten classes on its first focus**, read with the page so the list is there at once, and a typed search matches its words in any order and past an inflected ending, best match first — `architecture.md` §12.5.6's row of this date records what changed in the api and why classes. **Sites and the boundary's subsidiaries are lists of rows**: each row names itself — its name as typed, its position until then — with its fields side by side where there is room and its removal on the row's header line beside its name (corrected 29 Sep 2026, below); the add control closes the list, and an empty list says so. **Removing a row the store holds collapses it to a line saying the save will remove it, with an undo**, and nothing leaves the store until the save; a row added since the last save has nothing to keep and is dropped. Focus follows the press: into a new row's name, onto a collapsed row's undo, back into a restored row's name, and to the add control when a dropped row leaves nothing where it stood. The sites heading counts the sites the save will keep, as the artboard's *Sites · 1*. **The subsidiaries are offered once the basis is consolidated, or while any are held**: an individual boundary names none, and members stored under an earlier consolidated basis stay visible because the api keeps them whatever the basis says.
- **Amended 29 Sep 2026 (project owner)**. **The record is the artboard's card** — the Record archetype's card form (§4.6): the groups inside one surface, ruled from one another rather than boxed, and the commit in the surface's foot bar — *unsaved changes* when something differs, then *discard* and *save* at its end. **Beside it, the side column carries the archive**, *Archived, never deleted*, with the sentence that says what survives it, for a stored entity that is not already archived; below 64rem of card it falls beneath the surface. The name and the legal form share a row, as the basis does with an empty half, and a site's fields form one line of a table once the row has room, the name the widest. **An arrow before the title goes back to the Index**, and the breadcrumb stands midway between the workspace tier and the title rather than close under the title. **While anything is unsaved, the arrow and the breadcrumb ask first** — a consequence dialogue naming the record, what is lost and, for a stored entity, that what was saved stays — and *stay* keeps every edit; a press that opens another tab is not asked about, and the workspace tier and the browser's own Back are not covered. **A row's removal sits on its header line and takes no focus on a press**, so the row does not grow and move it from under the pointer. **Each Index row ends in a labelled action** (same day, project owner: *"to be clear for the user how to edit it"*) — *edit* for an active entity, *view* for an archived one, whose record is read-only — the console's row button (§5.2), named for its row; the entity's name stays a link to the same record. **The columns are sized for symmetry** (same day, project owner): the entity and its activity share the width equally, and the site count, the standing and the action take only what they hold, the first two centred under their headers.
- **Amended 30 Sep 2026 (project owner, task 180.1): a site is captured whole.** Each site row holds, beside its name, address and town, its **postal code**, its **country** — the countries the platform registers, the one registered chosen for a new row — and its **coordinates**, typed as a map copies them (*47.0105, 28.8638*) and kept to six decimal places: B1 publishes all six, and B5's biodiversity questions are decided from the coordinates (BR-APP-3). From a row of 36rem a site is two lines of three, the name's column the widest; below it, as many to a line as fit. Saving never clears what the form does not show: a subsidiary's LEI, set elsewhere, survives a save of the record.
- **Amended 29 Sep 2026 (project owner): S-13 is S-14's way in, from both halves.**  The owner chose both of the artboards' ways in. **The Index carries a periods column** between the sites and the standing, one of the short columns: the entity's newest two years with S-14's standing words, then how many earlier ones it holds — *2026 Open · 2025 Locked · and 2 more* — or *No periods yet*, the whole cell one link to that entity's S-14 and named for its row, as the row's action is; the column is read in one request for the organization, and where it could not be read the cell names S-14 rather than claiming none. **The record's side column carries *Periods on this entity* above the archive**, for every stored entity, archived included since FR-20 keeps its periods: the newest three years, each leading to its period with its standing chip, how many earlier ones there are, and a link to the entity's S-14 named as S-14 names itself; its links ask before leaving unsaved changes, as the arrow and the breadcrumb do. **Amended 30 Sep 2026 (project owner): each Index row also ends in a *periods* button** before its *edit* one, named for its row — a reader may not know the periods cell is a link, and the cell and its button are the same pair the entity's name and *edit* are. **Not built: the artboards' *Entities · Periods* switch above the Index**, a list of every entity's periods in one — S-14 is one entity's list by design (`apps/web/src/lib/routes.ts`), so that view would be a new screen rather than a way into this one.
- **Amended 12 Oct 2026 (project owner, task 214; `architecture.md` §12.5.6's task-214 row (1)): the archive dialogue names what it does to a report in progress.** Beside the master data it freezes and the periods it stops, its consequence says a report already under way becomes read-only — still checked, exported and marked filed — so the administrator finishes a report before archiving the entity it is for (UX-70).
- **Amended 12 Oct 2026 (project owner, task 215; `architecture.md` §12.5.6's task-215 row (d)): a subsidiary's IDNO is judged where it is typed.** The boundary section's *Subsidiary IDNO* says, before the save is sent, whether the number is not thirteen digits or its check digit disagrees with the twelve before it, as the identity section does for the entity's own (FR-16), in two sentences of its own that send the reader to the subsidiary's registration certificate. The api judges the same rule and a subsidiary's LEI beside it, which this screen does not draw, and its refusal names the subsidiary (FR-19's behaviour 8).

- **Amended 21 Dec 2026 (project owner, task 288): as the design review drew it.** The page is grey, the list and the record are white cards, and the way back is the Back bar (§11.5). **The Index** shows an entity's first activity and *and N more*, and ends each row in *Open* with the ⋯ beside it. **The record's state stands beside its title.** Its fields sit two to a row where they fit, and what a field asks is explained beside it rather than above. The side column holds *Periods on this entity*, *Change history* and *Archived, never deleted*, whose *Archive the entity* is outlined and as wide as the column; the create form's holds what to have at hand and links to the form's parts. **The commit stays in view**: while the form is taller than the window its foot — *unsaved changes*, *Discard*, *Save changes* — stays at the window's foot (UX-86's sticky bar), on the record and on the create form, and a focused field is kept clear of it. *(`S-13-entities`, `S-13-entity`, `S-13-entity-new`)*
- **Amended 23 Dec 2026 (project owner, task 297; `architecture.md` §12.5.6's task-297 row): the activities after the classifier's new revision.** From 1 January 2027 the picker offers CAEM Rev. 2.1. **An activity chosen from the earlier revision keeps its code and its old name, with what it became beneath it**: the one activity that replaced it, or a choice among the several it was split into, or a sentence that the new edition has no matching code. Above the list a warning says how many there are, that nothing else waits on them, and offers **one press that takes every new code there is no doubt about**; with only split ones left the press is gone and each row's own choice remains. A replacement is an edit like any other: nothing is stored before *Save*, and *Discard* brings the old codes back. Focus moves to the list of activities once the control pressed is gone. **The Index marks a company whose codes wait**, in its activity column, *2 codes to check*, for as long as they do; an archived one is read-only and carries no mark. No artboard draws any of this.
- **Amended 30 Dec 2026 (project owner, task 316; `architecture.md` §12.5.6's task-316 row): the company's addresses are found and its sites placed on a map here too**, as S-07's site card does (its amendment of the same date). **The registered address opens with *Find the address***, a search above its four fields that fills the street, the town and the postal code, and has no map. **Each site has the same search under its name, and a map**: beside its fields and level with them where the row has room for both, the coordinates beneath the map with what they are for; on a phone between the search and the fields, a picture with one button that opens the whole screen. The map is S-07's: *Larger map*, the pin dragged, pressed or moved by the arrow keys, the line that says the pin moved and the address did not, with *Undo*. **Nothing is stored before *Save changes***, and *Discard* takes back what a search or a pin filled and empties the searches. A coordinate typed by hand moves the pin once the field is left, and text that is no pair is refused by its field while the map stays. **A site may be in Moldova or in Romania**, a new one starting in the organization's own country; the map covers Moldova alone and says so, the coordinates then following that sentence with how to type them. An archived company shows its fields and neither search nor map. This replaces the 30 September amendment's *two lines of three*.
- **Amended 28 Dec 2026 (project owner, task 310): a failed activity search says so.** The list says one of three things of a search with nothing to show: it is still out, no activity matches, or activities cannot be searched right now, with what to do. The last is said in the list alone, whether the api refused, was not reached or the connection was lost, and what the form holds stays. An activity may be added later, so nothing is blocked.

### S-14 — Reporting periods

- **Purpose:** open, lock and reopen the period that a report is prepared against.
- **Primary actors:** OA.
- **Archetype:** Index + Record.
- **Entry points:** S-13; workspace navigation; S-05.
- **Layout and regions:** Index for the period list; Record for the period.
- **Content and data shown:** fiscal year, start and end dates; the optional due date, distinct from the period end, which deadline notifications count down to (UC-56); the pinned template and taxonomy version (version pin indicator, §11.5); the linked preceding period from which comparatives resolve; lock state; and, where reopened, the persistent fact that the period was reopened together with the stated reason (UX-72).
- **Controls and actions:** open a period; lock; reopen with a stated reason.
- **States:** empty — first use; empty — filtered; loading — initial; error — recoverable; error — permission; read-only (locked); success.
- **Validation behaviour:** date and range validation on open. Locking and reopening are both irreversible-class actions under UX-71: they shall be visually and verbally distinguished from ordinary actions and shall state the compensating mechanism. Reopening requires a stated reason and is displayed thereafter — an amendment must look like an amendment (UX-72).
- **Exits:** S-07 for the report in the period; S-13 — **the entity's record, from the Index's arrow and its trail, and the Index of entities from the trail** (30 Sep 2026, below).
- **Use cases:** UC-56, UC-57, UC-58.
- **FRs:** FR-21, FR-22, FR-45, FR-66.
- **Amended 30 Sep 2026 (project owner): S-14 takes the conventions S-13 set**. **Both halves carry S-13's way back** — a breadcrumb above the title, each step named as its page names itself, and an arrow before the title leading one level up: the Index's trail reads *Reporting entities / <the entity> / Reporting periods* and its arrow leads to the entity's record; a period's record reads *… / Reporting periods / <the period>*, the create form *… / New period*, and their arrow leads to the entity's Index. **The trail names the entity**, so the caption that named it beneath the heading is gone; the trail and the arrow wait on the read that answers the entity, and a refused or failed read draws the heading alone, as S-13's record does. **The Index's *open a period* stands at the end of the filter row**, on the facet's baseline — S-13's row — where it stood at the heading's end. **The record and the create form ask before leaving unsaved changes**, by the arrow or a step of the trail, as S-13's record does, in the same words; the workspace tier and the browser's own Back are not covered. The heading with its way back is one inventory part, `PageHeading`, which S-13's card form had built and both Record forms and this Index now share.
- **Amended 30 Sep 2026 (project owner).** **The fiscal year is chosen from a list**: the last five years and the next, around Chișinău's current year; nothing is chosen until the reader chooses, since a wrong year is the expensive, invisible mistake; a year another period of the entity already holds is listed but cannot be chosen, and says so; and choosing a year while both dates are empty fills them with its calendar year, 1 January to 31 December, which stay editable for a financial year that straddles two. **A save says which field is wrong**: it is never disabled for what is missing — a press with a field empty or the range reversed is refused before any request, and each such field then states what it lacks, with a summary above the fields linking to each (UX-111); an overlap refusal from the api marks the two dates beside its own sentence. **Each Index row ends in a labelled action**, as S-13's do — *edit* for an open period, *view* for a locked one, whose record is read-only — named for its row; the year stays a link to the same record. The artboard drew *Open* and *View*; *edit* is S-13's word for the same act.
- **Amended 30 Sep 2026 (project owner): the Index's arrow returns to where the reader came from** — §11.5's Back-to-context. Opened from S-13's list it leads back to the list, from S-13's record back to the entity, from S-06's new-report flow back to that flow with the entity still chosen; opened any other way — a typed address, a bookmark, a shared link — it leads up to the entity, as before. The origin survives a filter, a sort, and a period's record and back, since every address of S-14 carries it on. The breadcrumb is unchanged: it names where the page sits.
- **Amended 5 Oct 2026 (project owner, task 182, 182/10): the api refuses what this screen already blocks.** A fiscal year another period of the entity holds is refused on open and on edit with 409 `period-fiscal-year-taken`, so the screen and the api agree; a refusal that still arrives, from two administrators racing, is shown beside the year as the overlap refusal is shown beside the dates. This reverses task 31.1's decision that left the year non-unique.
- **Amended 9 Oct 2026 (project owner, task 187; `architecture.md` §12.5.6's task-187 row): an archived entity takes no new period, and the screen says so.** Its list draws no *open a period* — neither in the filter row nor in the first-use empty state — and states once, under the heading, that the entity is archived and no new period can be opened; its periods stay listed and open as before. Its create address shows the same statement in the form's place, under the same trail and arrow.

- **Amended 21 Dec 2026 (project owner, task 288): as the design review drew it.** The page is grey, the list and the record are white cards, and the way back is the Back bar. **The Index's row ends in *View***, never *Open*, which is a period's state. **The record's state stands beside its title**, the help beside the field it explains, and the side column holds the version, last year, the reopenings and *Locking*, whose *Lock the period* is outlined and as wide as the column. **A locked period is read, not edited**: its values are plain text rather than disabled fields, beneath a notice that says so and carries *Reopen the period*. **The lock dialogue names what it locks** — the company, the period and its dates — and says what happens in three points: what can no longer change, what stays, and how to undo it (UX-70, UX-72). *(`S-14-periods`, `S-14-period`, `S-14-period-locked`, `S-14-period-new`, `S-14-lock-dialogue`)*
- **Amended 29 Dec 2026 (project owner, task 312): nobody needs this screen to start a report.** S-39 opens a year with its report (UC-56), so this one is where a period is opened ahead of a report, corrected, locked and reopened. S-39 no longer leads here, so the arrow's return to it (30 Sep 2026) goes; the other two origins stand.

### S-15 — Organization profile

- **Purpose:** maintain the organization's account details — its name, its country and how the platform reaches it. **Amended 29 Sep 2026 (project owner, task 177):** the legal identity a report prints is each reporting entity's, on S-13; this screen says so, so nobody looks here for what prints on a report.
- **Primary actors:** OA.
- **Archetype:** Record.
- **Entry points:** workspace navigation; S-05.
- **Layout and regions:** identity header, grouped fields, save/cancel affordance, change attribution.
- **Content and data shown:** **amended 29 Sep 2026 (task 177): the organization's name, its country, and the contact email and phone the platform writes to** — the legal form, the registered address and the report-cover contact moved to S-13 with FR-15's amendment. Still on this screen: **the contact name and address printed on the report cover** (FR-15, amended 29 Aug 2026 with task 30.3 — the prototype drew the region and no requirement named it; it is a second contact, not a rename of the platform one). DUNS, EU ID and PermID are not modelled at MVP (`architecture.md` OQ-18) and no screen offers them. **Amended 29 Sep 2026 (project owner): the identifiers left this screen for S-13's record** — the IDNO and the LEI are each reporting entity's (FR-16 as amended), since the organization is the account and a group's companies each hold their own.
- **Change attribution names the person, not only the moment** (29 Aug 2026, project owner, task 30.3). The artboard draws *"Last changed by Ana R. · 3 August 2026 · history"* — the actor gap OQ-19 records for S-28 is closed here: the actor is read from `core.field_change`, the audit trail the capture trigger already writes (task 14), so the screen states what the database recorded rather than a second attribution the application maintains beside it. **The *history* link opens S-12 since task 84** (12 Oct 2026), on the organization's own fields;
- **Controls and actions:** edit; save; cancel.
- **States:** loading — initial; loading — refresh; error — recoverable; error — permission; read-only; success.
- **Validation behaviour:** messages follow the three-part formula (§8.2). Every change is attributed and timestamped, and the propagation consequence is stated. *(The identifiers' format and checksum validation moved to S-13 with the identifiers, 29 Sep 2026.)*
- **Three regions the prototype draws here belong elsewhere, and the screen must not offer them** (29 Aug 2026, task 30.3, applying OQ-20's precedent). **VAT registration and the callout about issued invoices** are FR-106's billing account and belong to S-23 (**amended 5 Oct 2026**, project owner, task 182, 182/112: the prototype's *e-Factura recipient* region is struck, because FR-106 holds no recipient), which is also where the Exits row already sends the reader. **A default language for reports** is not an organization setting at all: FR-52 makes export language a choice taken *per export*, at S-11, explicitly independent of the interface language — an organization-level default would be a second answer to a question that already has one.
- **Exits:** S-05; S-23 for the billing counterpart.
- **Use cases:** UC-50 (UC-51 until 29 Sep 2026; S-13's since).
- **FRs:** FR-15 (FR-16 until 29 Sep 2026; S-13's since). **Also** FR-54 — its attribution line opens S-12 (12 Oct 2026, task 84).

- **Amended 21 Dec 2026 (project owner, task 288): on one screen at `wide`, as the design review drew it.** The fields sit two to a row — the name beside the country, the email beside the phone, whose calling code is a choice of its own (§11.5's Phone field) — in one card whose foot holds *Discard* and *Save changes*. The side column says what prints on a report, with the way to the reporting entities, and who changed the profile last, with the way to its history. *(`S-15-organization`)*

### S-16 — Users & access

- **Purpose:** answer the question "who can see our ESG data", and control the answer.
- **Primary actors:** OA.
- **Archetype:** Index.
- **Entry points:** workspace navigation; S-05.
- **Layout and regions:** Index fixed elements — filter, sort, empty state, row action, pagination or progressive load. **The invitation and the reminder are dialogues over the list (28 Sep 2026, project owner)**, where each had been a panel below it. Two buttons at the end of the filter row, on the fields' baseline, open them — *send a reminder*, then *invite a colleague* — and below `wide` the facets and the buttons stack one to a row, each the row's full width, as the console's filter row does (§5.2). Each is addressable — `?panel=invite`, `?panel=remind` — UX-4 as §5.2 applies it to A-08's invitation form, whose spelling it takes, so a reload or a pasted link reopens it and Back closes it. **A member's row carries *remind*** — every active member's but the reader's own — which opens the reminder with that person chosen (`&person=`), whether or not a report is open: the dialogue then says none is. A sent invitation or reminder closes its dialogue and is reported at the list's head; a refusal stays in the dialogue, above the form it refused, and leaves with it when it closes. The list's *empty — first use* and the reminder's *nothing to remind about* open the invitation.
- **Content and data shown:** every user with access, their role, status (active or pending invitation) and last activity (UC-59); pending invitations; seat consumption against the plan's entitlement (§6.10). **The list is one union across two collections** — `/members` and `/invitations` — assembled in the read model: a pending invitation is not a member, and the single list is what the screen makes of them. **Seat consumption is shown since task 142** (12 Sep 2026; deferred 26 Aug 2026, task 26.4, while no ceiling was enforced): a configured `seat_allowance` artefact (AD-4) is enforced at invitation and at membership creation and counted over the same union this screen renders, so the limit, the allowance and consumption are known. **The upgrade path is absent while no plan exists to upgrade to — a deferral of FR-102's upgrade-path clause, recorded on FR-102** (13 Sep 2026); UX-50 itself does not permit the absence. **Amended 30 Nov 2026 (project owner, task 54.2; `architecture.md` §12.5.6's task-54.2 row (1), (2)):** the configured artefact is deleted, and the allowance is the plan's `org.seats.max` as the entitlement service answers it, over the same union this screen renders. **Where the service answers no ceiling** — billing off, and billing on until task 54.5 — the region states the seats held and nothing else: no limit, no warning, no gate. The two collections behind the union, `/members` and `/invitations`, are paginated, since no ceiling bounds them any longer; this screen reads `/access`, which always was.
- **Controls and actions:** invite by email with an edit or view-only role; resend an invitation; revoke an invitation; change a role; remove a member; promote a member to Organization Administrator; send a manual reminder to a user about an outstanding report (UC-175). **Amended 22 Sep 2026 (project owner, task 50.3), and 28 Sep 2026:** the reminder is a dialogue over the list — a panel below it until 28 Sep 2026 — holding the person (any active member but the sender), one of the organization's open reports, an optional note of up to 500 characters, and *send*, with a refusal reported in it and a sent reminder at the list's head (`architecture.md` §12.5.6, task-50.3 rows (1), (4), (5) as amended). Its states: ready; **nothing to remind about** — no open report, or no one but the sender — saying which; **partial** — the members or the reports could not be read, said in the dialogue alone while the list stands; pending; sent; refused.
- **States:** empty — first use; empty — filtered; loading — initial; loading — refresh; error — recoverable; error — permission; success. Entitlement gate state where an invitation would exceed the seat allowance (§6.10, UX-50). **Two further arms of the seat region (13 Sep 2026, task 142; the second replaced 30 Nov 2026, task 54.2):** an approaching-limit warning against the counter when **one** seat remains (UX-52 — the threshold the S-13 and S-17 artboards already draw, *"one left"*); and **no ceiling**, where the API answers the seats held and no `allowance`: the counter states the seats in use with no limit, no warning is shown, and the invitation form is always offered. *Partial — seat count unavailable* and its *invitations paused* notice are withdrawn with the fail-closed ceiling they drew (`architecture.md` §12.5.6's task-54.2 row (1)). **A failed request for the count** is the screen's *error — recoverable*, as a failed read of the list is, because which control the invite panel offers depends on it and a screen missing it would have to guess. At the ceiling the form is **not offered** rather than disabled, for the same reason — since 28 Sep 2026 the button stays and the dialogue it opens carries the gate in the form's place, so the reader who presses it is told why no form follows. **A lapsed invitation holds a seat** until it is revoked, so the gate's way out names revoking an invitation or removing someone's access; the upgrade path stays absent while no plan exists.
- **Validation behaviour:** email format on invite. Revocation invalidates the outstanding link immediately. Removing a member is a consequence-disclosing action naming the specific user (UX-70), and the interface shall state at the point of removal that their historical contributions remain attributed in the change history (UX-69). An invitation beyond the seat entitlement follows the quota path and states the limit, the allowance, current consumption and the upgrade path in that order (UX-50).
- **Exits:** S-17 or S-18 from the entitlement gate; S-05; S-06 from the reminder when no report is open (task 50.3).
- **Use cases:** UC-59, UC-60, UC-61, UC-62, UC-63, UC-64, UC-175. **Also** UC-217, UC-221, UC-222, UC-223, UC-224, UC-227 — monitoring, 17 Nov 2026 (OQ-28).
- **FRs:** FR-56, FR-57, FR-58, FR-59, FR-60; FR-173 for the reminder path. **Also** FR-9, FR-55, FR-101, FR-102, FR-171, FR-198 — the requirements whose blocks name this screen (added 6 Oct 2026). **Also** FR-191, FR-195, FR-196, FR-197, FR-203 — the advisor amendment of 6 Oct 2026 (OQ-26). **Also** FR-214, FR-218, FR-219, FR-220, FR-222 — the monitoring amendment of 17 Nov 2026 (OQ-28).
- **Where the prototype exceeds this row (26 Aug 2026, project owner, task 26.4)** — `EasyESG Organization Admin.dc.html` draws five things this row does not list, and **this row governs** (OQ-10). (1) **Access per entity** (an *Entities* column and an invite field) is governed away for members: FR-56 … FR-60 are organization-scoped, and `architecture.md` §6.5 gives a member one role per organization; **amended 5 Oct 2026** (project owner, task 182, 182/139, 182/145): per-entity access exists for an advisor organization's grant (FR-195), enforced by an entity dimension of the row-security policy, not for members. S-16 also gains the client's half of advisor access: the single-use code an Organization Administrator generates for a firm (FR-192), and the grant's changeable scope and expiry (FR-195). Per-entity access for members would need an entity dimension on the membership record and a second tenancy binding in every RLS policy, and is live only if an `FR` is written for it. (2) **Removed members with *Restore*** are not built: no use case names a restore verb, and the nearest built thing is task 26.2's `reactivated` grant, reached by re-inviting. (3) **Display names and initials** are **built** (task 140, 12 Sep 2026): the row renders UX-137's derived name with the monogram; the address stays beneath it, because every sentence this screen says about a row names the address, and an invitation keeps an address alone. (4) **"Two administrators is the minimum the plan enforces"** is not stated: FR-60 sets the minimum at one. (5) **The invite as a modal** is **adopted 28 Sep 2026 (project owner)**, its button at the end of the filter row rather than under the seat counter, where the artboard draws it.
- **Amended 6 Oct 2026 (project owner): S-16 serves advisory access, from both sides.** It is the screen an advisory firm's Administrator manages **staff and their client scope** on (UC-197), and the screen a **client's** Organization Administrator governs **advisor access** on (UC-198's code, UC-201 … UC-204). The prototype's *Entities* column stays governed away: it is per-entity access for members, which does not exist, and neither region below is it. **No artboard exists for either half; composed from the shared archetypes (`architecture.md` §12.5.6, 182/168). Specified 6 Oct 2026 (project owner).**
- **The firm's half — an advisor-type organization's users.** The list is the firm's staff, and **the invitation is S-16's, unchanged**: an `editor` or a `viewer` (FR-191 beh. 1; 182/2). **A *Clients* cell on each row** says which roster clients that person may enter. **It defaults to none** — a newly invited colleague, and a client that has just become active, are reachable by no staff member until the Administrator adds them (FR-191 AC-5) — and the control that sets it is a row action opening a dialogue holding the roster's clients as choices, **starting empty**, as the grant's entity picker does. Addressable in S-16's spelling (`?panel=…`, with the person chosen, UX-4). **The Administrator's own row has no control and says it enters every active client**, since the Administrator is bound by no scope (182/144). The scope is enforced by the server at the moment of entry (FR-191 beh. 3); the screen is never what keeps a colleague out. **The seat region counts the Advisor plan's staff-seat key**, members plus the invitations that hold a seat (182/149), and its upgrade path is S-17 or S-18. **No *Entities* column, no client-side regions below:** an advisor organization holds no company and is nobody's client. Reminders about an outstanding report (UC-175) concern a report the firm cannot hold, so the reminder is not offered to an advisor-type organization (OQ-26 (12)). **The scope names any client with an open relationship, pending or active** (amended 3 Dec 2026, project owner, task 116; `architecture.md` §12.5.6's task-116 row (7)), so a scope can be prepared while a request waits — a pending client is marked as waiting in the dialogue, and entry still needs the grant. The dialogue is addressed `?panel=clients&person=<account>`; it was built by task 116.6 with the roster S-40 not yet built, so the clients it lists are read from the firm's relationships.
- **A monitoring organization's officers (7 Dec 2026, project owner, task 245.3; OQ-28 for this screen; `architecture.md` §12.5.6's task-245 row (8), (9))** — the firm's half again, over the monitor's clients, with **the opposite default**: an officer no limit names follows every client (FR-214), so the *Clients* cell reads *all clients* until a limit is set. The row action opens the same dialogue, worded for an officer, whose **first choice is *all clients***, ticked while no limit exists; unticking it shows the clients to choose from — open relationships naming a company, a request still waiting for its company not offered (row (8)) — and saving with it ticked lifts the limit. The Administrator is never limited and carries no control; the invitation is S-16's, unchanged.
- **The client's half — an *Advisor access* region, beneath the people and never merged into them** (FR-198; UC-204: *a firm and a person are revoked by different actions*). It answers the screen's own purpose, *who can see our ESG data*, in one place: direct members and advisor organizations. ~~A platform support-access grant is not listed here~~ — **reversed 2 Dec 2026** (project owner, task 238; `architecture.md` §12.5.6's task-238 row (2)): a *Support access* region lists the organization's support-access grants of both kinds, below. The region lists **pending requests**, **active grants** and **declined requests**, each entry the firm, and for the first *who asked and when* (UC-201 step 1), for the second **the entities the grant covers, its expiry date, and the individual advisor users currently able to enter** (those within the staff scope, UC-204 step 2), for the third the **date and any stated reason** (FR-196 AC-2). **Lists** *(derived 6 Oct 2026)*: not filtered, searched or paged — the region holds the firms that asked, which is few — ordered pending first, then active, then declined, newest first within each. Revoked, expired and ended relationships are not paths with access and are not listed among them (FR-197 AC-5) (OQ-26 (7)). States of its own: empty — first use (teaches what an advisory firm is and that a firm can only ask, and offers *generate an access code*); loading; **partial** — the region could not be read while the people stand, said in the region alone; error — recoverable.
- **A *Monitoring access* region (7 Dec 2026, project owner, task 246.2; OQ-28 for this screen; `architecture.md` §12.5.6's task-246 row (3))**, below *Advisor access* and above *Support access*, for an Organization Administrator of an organization that is not a firm, and composed as the advisor region is: the monitoring organizations that asked to follow the reporting or may (FR-220), **pending first, then active, then declined**, newest first within each; revoked, expired and ended relationships are not listed. A pending entry names who asked and when and carries *Respond to the request…*; an active one **the report it may read — *none named yet* until the client names one (FR-222, task 247) —, its last day and the officers able to open it today**, and **since task 247.2 its open report requests** — year, scope, due date and the report named in answer or *awaiting your answer* — each with *Name a report…*, a dialogue listing the company's reports that answer the request, of its year and of its scope or wider, or saying none does yet, and, once named, *Stop sharing this report*, the consequence dialogue saying the organization can no longer see it (`architecture.md` §12.5.6's task-247 row (2), (4); addressable as `?panel=monitor-name&request=…` and `?panel=monitor-unname&request=…`); a declined one its date and any reason. **Three acts, no change** (row (3)): the **review** dialogue says the access is read-only and to the named report alone, and **grants** with an optional last day — refused before today beside the field, as the advisor's is — or **declines** with an optional reason of at most 500 characters; **revoke** is the consequence dialogue, an overflow-menu item with no labelled sibling, saying the access ends at the organization's next request and the record of openings stays. Each is addressable (`?panel=monitor-review|monitor-revoke&relationship=…`, UX-4). **Then the record of who opened the report** — which officer, of which organization, which report, when — newest first, ten to a page (`?openings=`), drawn wherever the region lists an organization or the record holds an opening. States: empty — nobody has asked, with a way to ask support about it; loading; partial — the region or the record could not be read, each said in its own place while the rest stands.
- **A *Support access* region (2 Dec 2026, project owner, task 238; `architecture.md` §12.5.6's task-238 row (2))**, beneath the people and any advisor region, for an Organization Administrator: the organization's support-access grants, newest first, paged by the api — a grant an operator asked for (A-07) and one given with a request to support (S-34) — each naming who asked or who granted, the report or *every report*, the reference, its state with its times, and every read made under it: the operator's address, what was opened and when. A running grant carries *End access*. The banner still shows a running grant across the tenant screens. States of its own: empty — no grant yet; loading; partial — the region could not be read while the people stand, said in the region alone.
- **Four dialogues, each addressable in the spelling of the invitation's** (`?panel=…`, UX-4 — so a notice's deep link reopens the review, UX-63), and none a panel below the list:
  - **Review** a pending request — *grant* or *decline*. The dialogue says which firm, requested by whom, when. **The entity picker starts empty**: the Administrator selects what to open rather than what to withhold, so a careless grant is an empty one (UC-201 rule, FR-195 beh. 2), and the dialogue says plainly, from the current selection, what it opens — *no entity* included. **An optional expiry**, a calendar date in the organization's timezone, its last day included; **a date before today is refused beside the field with the form's summary linking to it** (400 `validation-failed`, 182/142; UX-111). *Decline* takes an optional reason and records the request rather than deleting it (FR-196). A decline or a grant is attributed, and the firm is told (FR-203).
  - **Change** an active grant — the same scope and expiry, **holding the current values** (not starting empty). It states that the firm is told and that the change applies at the firm's **next request** (FR-195 beh. 7, 182/141).
  - **Revoke** — a **consequence dialogue** (UX-70) over the active entry, an overflow-menu item whose labelled sibling is *change*, naming the firm and what follows: its access ends at its **next request**, not its next sign-in (FR-197 beh. 2); any of its sessions inside end at their next action, with the reason shown to them; it is told; **its past contributions stay attributed in the change history** (UX-69).
  - **Generate an access code** (task 119.5, FR-192) — the Administrator gets a single-use code the firm enters on S-41. The dialogue says it **works once and until when** (a lifetime held in configuration, 182/145) (OQ-26 (7)).
- **As task 119 built it (4 Dec 2026, project owner; `architecture.md` §12.5.6's task-119 row):** the *Advisor access* region sits above *Support access* for an organization that reports for itself, streamed behind its own boundary, *generate an access code* at its head. The four dialogues are addressed `?panel=review|change|revoke|code&relationship=<id>` (`code` alone). **Review** starts with no entity ticked and offers *grant* only where the organization's entities could be read; **change** starts from the grant as it stands. **A refused revocation is reported at the region's head**, because the consequence dialogue has no place for a notice, and it closes. **The code is generated only on a press inside its dialogue**, shown once with its last moment, and a second generation replaces any code still unused — one live code per organization (row (3)); its lifetime is the `advisor_access_code_lifetime` artefact, 168 hours (row (2)). No copy control is drawn: the inventory has none, and a reader selects the code.
- **Amended 21 Dec 2026 (project owner, task 289): S-16 is four views and two pages, as the design review drew it**, where it had been one screen of four regions. **Its views are tabs, each an address** (UX-4): *People* at the screen's own, then *Advisors*, *Monitoring* and *Support access* beneath it; a tab whose view holds requests waiting for an answer carries their number, in words to a screen reader. An organization that is a firm or a monitoring organization is nobody's client, so it sees *People* and *Support access* alone, and the two others' addresses answer it as *not found*. What each region above says of its content, its acts, its states and its rules stands; this amendment says where each is drawn.
  - ***People*** — the list, its toolbar on one row and *seats in use* beneath the table with the pager. **Requests that wait are said here too**: a notice above the toolbar counts them and names each, its link opening that request's dialogue on its own tab. **The role is words in the row**, with *the only administrator* beneath it where that is so, and is changed from the ⋯, in a dialogue (`?panel=role&person=`) that says what each role may do and, for the only administrator, why it cannot change (FR-60).
  - ***Advisors* and *Monitoring*** — a table each: the firm or the organization with who asked and when, what it opens or the reports it asked for, the last day, the state, and one control per row at one width: *Answer…* on a request, opening its dialogue over the tab, and *Open* on a grant, leading to its page. **A declined request keeps a row, last**, its state grey, with the date and any reason beneath the name and no control (the owner's answer; FR-196 AC-2). Beside the table a card says how each works in two lines, and *Generate an access code* is on the Advisors card. **The Monitoring tab ends with the whole record of who opened a report**, drawn once something has been opened, so what a revoked or expired organization opened stays readable where no page of its own remains (the owner's answer; FR-220 AC-3).
  - **A firm's page and a monitoring organization's** — a Record beneath their tab, for a running grant alone: what it can open and until when, who can enter today, and for a monitoring organization its open report requests, each named or answered there, and the openings that were its own. The side column carries *Revoke access…*, and for a firm that its changes are kept under its name. ***Change the access…* is the firm's alone**: a monitoring organization's grant has no change act. **An address whose relationship is not running** — answered no, ended, or never this organization's, all three alike — says that no access is running here and leads back to its tab, since a notice may be opened after what it told of has changed.
  - ***Support access*** — a table with a row for each time support was let in: who gave it and with which reference, what it opened, both its times in one column, every read made under it, and its state; a running one carries *End access*.
  - **The dialogues are unchanged but for where they open**: an answer over its tab, a change, a naming and a revocation over the page. **An address from before keeps working**: a notice already sent leads to `/organization/users?panel=…`, which leads on to the view that dialogue is now over. *(`S-16-users`, `S-16-invite`, `S-16-advisors`, `S-16-advisor`, `S-16-advisor-answer`, `S-16-monitoring`, `S-16-monitor`, `S-16-monitor-answer`, `S-16-support`)*
- **Error — permission is unchanged**; the region does not appear to a reader the screen's role gate refuses. **Entry points** gain the notices of FR-203's category (S-26) and **Exits** gain S-40 (for a firm's staff, where the roster is the Administrator's). **Use cases:** UC-59 … UC-64, UC-175, **UC-197, UC-198 (the code), UC-201, UC-202, UC-203, UC-204**. **FRs:** FR-56 … FR-60, FR-173, **FR-191, FR-192 (the code), FR-195, FR-196, FR-197, FR-198**.

### S-17 — Plan, entitlements and usage

- **Purpose:** state plainly what the organization is entitled to and how much of it is consumed.
- **Primary actors:** OA.
- **Archetype:** Status.
- **Entry points:** workspace navigation; S-05; an entitlement gate from any gated action (§6.10); a quota-approach notification.
- **Layout and regions:** Status fixed elements — state name, what it means, what changes it, next date.
- **Content and data shown:** current plan (Free, Standard, Enterprise); the specific entitlements and quotas it grants; the current billing cycle and next renewal date (none on Free, which holds no subscription: **amended 5 Oct 2026**, project owner, task 182, 182/57); usage counters derived from the metering stream — reporting entities, active users, reports created, exports by format, API calls — each shown against the entitlement limit rather than as a bare number (UC-66, FR-105). **Note (13 Sep 2026, task 142):** S-16's interim seat ceiling counts active members **and pending invitations, lapsed ones included**, as held seats, while this counter lists *active users* and its artboard draws a pending invitation among the free seats. The two definitions disagreed. **Reconciled 30 Nov 2026 (project owner, task 54.2; `architecture.md` §12.5.6's task-54.2 row (2)):** a seat keeps S-16's definition — active members and pending invitations, lapsed ones included — so this counter and the metered seat count adopt it, and the artboard's pending invitation among the free seats is superseded.
- **Controls and actions:** view; route to plan comparison; route to subscription status.
- **States:** loading — initial; loading — refresh; partial (a counter unavailable while others resolve); error — recoverable; read-only by nature. Approaching-limit warning shown against the counter in context, before the limit is reached (UX-52).
- **Validation behaviour:** none of its own.
- **Exits:** S-18; S-24; S-25.
- **Use cases:** UC-65, UC-66.
- **FRs:** FR-90, FR-105. **Also** FR-85, FR-101, FR-142 — the requirements whose blocks name this screen (added 6 Oct 2026).
- **Amended 6 Oct 2026 (project owner): S-17 is also an advisory firm's own plan screen (UC-209, FR-202).** For an advisor-type organization the plan in force is the **Advisor plan's version**, and the usage counters are its four keys — **clients on the roster against the client quota** (pending and active entries both counting, 182/149), **staff seats used against the staff-seat key** (members plus the invitations that hold a seat, as S-16 counts them), and the **board access** and **board export** entitlements stated as granted or not. **No counter for reporting entities, reports or exports by format is drawn**: the firm holds none (FR-190 beh. 4). Each counter is shown against its limit, with UX-52's approaching warning in context. **A client's plan is a client's**: inside a client an advisor sees *that* client's plan, and no key of the Advisor plan appears there (D-16). **The firm's other billing screens serve it unchanged** — comparison S-18 (a firm is shown the Advisor plan alone, an SME the reporting plans alone — OQ-26 (9)), checkout S-19 (the Advisor plan is bought at self-serve checkout, 182/150), payment S-20 … S-21, and subscription state S-24 — *subscription lifecycle reuses UC-96 onward and nothing in the advisor domain duplicates it* (UC-209). **Use cases:** UC-65, UC-66, **UC-209**. **FRs:** FR-90, FR-105, **FR-202**.

### S-18 — Plan comparison and selection

- **Purpose:** make the plan decision without contacting sales.
- **Primary actors:** OA.
- **Archetype:** Comparison (composed of Index and Status elements, §4.6).
- **Entry points:** S-17; an entitlement gate (UX-50); a trial-expiry notification.
- **Layout and regions:** published plans side by side with entitlements, quotas and price per cycle. Comparison table component (§11.5).
- **Content and data shown:** entitlements, quotas and price for each cycle per published plan; which limits the organization's *actual* consumption would exceed on each (UC-96); trial availability and terms where the plan version offers one.
- **Controls and actions:** select a plan and cycle; start a trial — **rendered only for an organization on Free that has never started a trial**: not for one that has already started a trial, of any plan, and not for one on a paid plan (**amended 6 Oct 2026**, project owner; FR-93, 182/71), so the screen never offers what the server would refuse; request Enterprise terms.
- **States:** loading — initial; error — recoverable; read-only; success.
- **Validation behaviour:** none of its own; the order it creates carries the validation (S-19).
- **Exits:** S-19 for a self-serve plan; S-25 for Enterprise (Enterprise never passes through self-serve checkout, D-12, FR-142).
- **Use cases:** UC-96, UC-97, UC-98.
- **FRs:** FR-91, FR-92, FR-93. **Also** FR-84, FR-85, FR-86, FR-88, FR-89, FR-142 — the requirements whose blocks name this screen (added 6 Oct 2026).

### S-19 — Order, summary and confirmation

- **Purpose:** carry commercial intent to a confirmed, evidenced agreement without surprising the buyer on price or rail.
- **Primary actors:** OA.
- **Archetype:** Wizard.
- **Entry points:** S-18; S-24 for a cycle or unit change; S-25 acceptance path.
- **Layout and regions:** Wizard fixed elements — step list, step content, progress, autosave indicator, exit. Money summary component (§11.5) as the confirmation region.
- **Content and data shown:** plan version, cycle, the order currency (chosen among those the plan version is priced in: **amended 5 Oct 2026**, project owner, task 182, 182/66), quantity (1 at MVP, 182/73); discount code and its effect; **net amount, VAT rate and basis, gross total, currency** before confirmation (UX-55); the payment rails available for that total, with any excluded rail shown as unavailable **with its reason** — for example MIA excluded because the total exceeds the configured ceiling (UX-56); the terms being accepted; order status through its lifecycle, including the reference the payer must quote and what happens if payment does not arrive (UC-114).
- **Controls and actions:** apply a discount code; choose a rail; confirm and accept terms; track status; cancel an unpaid order.
- **States:** loading — initial; pending — async (awaiting payment, awaiting reconciliation); error — recoverable; success; read-only (once paid or provisioned).
- **Validation behaviour:** a discount code is validated at entry against plan eligibility, validity window and remaining redemptions, and an invalid or exhausted code is rejected with the reason rather than silently ignored (UC-111, FR-109). Confirmation records the accepted terms version, timestamp and acting user (FR-111). Cancelling an unpaid order voids any associated proforma and is a consequence-disclosing action (UX-70).
- **Exits:** S-20 for an external rail; S-22 for the proforma on the transfer rail; S-24 on provisioning; S-23 to complete the billing account the order needs. *(Exit added 6 Oct 2026, matching that screen's entry points.)*
- **Use cases:** UC-110, UC-111, UC-112, UC-113, UC-114, UC-115.
- **FRs:** FR-108, FR-109, FR-110, FR-111, FR-112, FR-113. **Also** FR-86, FR-92, FR-94, FR-95, FR-96, FR-114, FR-118, FR-124 — the requirements whose blocks name this screen (added 6 Oct 2026).

### S-20 — Payment hand-off and return

- **Purpose:** leave the platform for a licensed provider and come back with a truthful account of what happened.
- **Primary actors:** OA.
- **Archetype:** Focus + Status.
- **Entry points:** S-19; the provider's return redirect; a resumed indeterminate order.
- **Layout and regions:** Focus for the hand-off (single column, centred, one primary action); Status for the return (state name, what it means, what changes it, next date). The provider's own page is not designable (§3.2).
- **Content and data shown:** on hand-off — a warning that the user is leaving, the provider's name, and what returns them (UX-57); on the transfer rail — the payment reference as the single most prominent element, copyable in one action, alongside the proforma and the consequence of omitting the reference (UX-59); on return — the outcome.
- **Controls and actions:** proceed to the provider; copy the payment reference; download the proforma; retry; return to the order.
- **States:** all four return outcomes shall be designed — **success**, **failure**, **cancellation** and **abandonment mid-challenge** (UX-58); **pending — async** for an indeterminate return, showing *pending* with what happens next and when, rather than an error; error — recoverable; loading — initial.
- **Validation behaviour:** the platform shall never imitate a payment form — no card fields exist anywhere in the product (PCI SAQ-A, UX-57, FR-115). The order shall survive the round trip without duplication (UX-58). Saved-card consent is an explicit, separately recorded act, distinct from paying once, and worded as a recurring authorisation (UX-60).
- **Exits:** S-24 on provisioning; S-19 on failure or cancellation; S-22 for the invoice; S-21 for instrument management.
- **Use cases:** UC-116, UC-117, UC-118, UC-119, UC-120, UC-121.
- **FRs:** FR-114, FR-115, FR-116, FR-117, FR-118, FR-119. **Also** FR-112, FR-121 — the requirements whose blocks name this screen (added 6 Oct 2026).

### S-21 — Payment instruments

- **Purpose:** keep automatic renewal working, and make its failure modes visible before they bite.
- **Primary actors:** OA.
- **Archetype:** Index.
- **Entry points:** S-20; S-24; a payment-failure notification.
- **Layout and regions:** Index fixed elements. Instruments shown as masked descriptors only (FR-115).
- **Content and data shown:** stored instruments with masked descriptor; which is the default for renewal; consent state for recurring authorisation.
- **Controls and actions:** add; replace; remove; set default.
- **States:** empty — first use; loading — initial; error — recoverable; success; read-only.
- **Validation behaviour:** removing the last instrument on an auto-renewing subscription is a consequence-disclosing action that warns renewal will fail, rather than letting the organization discover it at suspension (UC-119, FR-117, UX-70).
- **Exits:** S-24; S-20 for adding an instrument through the provider.
- **Use cases:** UC-118, UC-119.
- **FRs:** FR-117. **Also** FR-115, FR-120 — the requirements whose blocks name this screen (added 6 Oct 2026).

### S-22 — Invoices and documents

- **Purpose:** give the customer permanent access to the fiscal documents they are obliged to retain.
- **Primary actors:** OA.
- **Archetype:** Index.
- **Entry points:** workspace navigation; S-19; S-20; an invoice-delivery notification; a dunning notification.
- **Layout and regions:** Index fixed elements — filter, sort, empty state, row action, pagination.
- **Content and data shown:** number, date, period, amount, VAT, status, payment date; proformas; credit notes; the customer's own purchase-order or contract reference reproduced on every invoice issued under it (UC-157); the recorded exchange rate on a foreign-currency document.
- **Controls and actions:** filter; download a document; record a purchase-order reference.
- **States:** empty — first use; empty — filtered; loading — initial; loading — refresh; error — recoverable; **read-only that survives entitlement loss** — invoice history and document download remain available after downgrade, cancellation and lapse, because the retention obligation outlives the subscription (UC-132, FR-128, UX-54).
- **Validation behaviour:** format validation on the purchase-order reference only; fiscal document content is not editable from the tenant surface (FR-125).
- **Exits:** S-23; S-24.
- **Use cases:** UC-132, UC-157.
- **FRs:** FR-128, FR-146. **Also** FR-104, FR-119, FR-121, FR-122, FR-125, FR-129, FR-136 — the requirements whose blocks name this screen (added 6 Oct 2026).
- **Amended 6 Oct 2026 (project owner): for an advisor-type organization S-22 lists the firm's own invoices — one invoice for its own subscription, never a view into its clients' billing** (UC-209, FR-202). Filters, sort, paging and the retention behaviour that survives lapse are unchanged. **Use cases:** UC-132, UC-157, **UC-209**. **FRs:** FR-128, FR-146, **FR-202**.

### S-23 — Billing account

- **Purpose:** hold the fiscal identity of the invoiced legal person, which is not always the reporting entity.
- **Primary actors:** OA.
- **Archetype:** Record.
- **Entry points:** workspace navigation; S-19; an e-Factura rejection notification.
- **Layout and regions:** identity header, grouped fields, save/cancel affordance, change attribution.
- **Content and data shown:** registered legal name, IDNO, VAT registration code where registered, legal address, billing contact (UC-108).
- **Controls and actions:** edit; save; cancel.
- **States:** loading — initial; error — recoverable; read-only; success.
- **Validation behaviour:** fiscal identifier format is validated on entry and, where a lookup is available, existence and VAT status are verified (UC-109, FR-107). The consequence is stated: an invoice carrying an invalid fiscal code is rejected by the national e-Factura platform and cannot be corrected by editing (D-10) — so the message must be a three-part message, not a bare format error.
- **Exits:** S-22; S-24.
- **Use cases:** UC-108.
- **FRs:** FR-106, FR-107. **Also** FR-127 — their blocks name this screen.

### S-24 — Subscription status and history

- **Purpose:** expose the subscription state machine plainly, because "past due" and "suspended" have different consequences and a customer must be able to tell which they are in.
- **Primary actors:** OA.
- **Archetype:** Status + Index.
- **Entry points:** S-17; S-19; S-20; a dunning, suspension, trial-expiry or renewal notification.
- **Layout and regions:** Status for the current state (state name, what it means, what changes it, next date); Index for the change history.
- **Content and data shown:** current state — trialling, active, past due, suspended, cancelled, lapsed; the plan version in force; entitlements granted; billing cycle; renewal or expiry date; next amount due; the full change history with date, acting user and resulting entitlements (UC-107). Under suspension: the exact amount, the date, and the single action that restores service (UX-54). **Amended 5 Oct 2026** (project owner, task 182, 182/57, 182/76, 182/80): an organization on Free has no subscription, so there is no state or history to show until its first trial or order; the history lists every state-changing transition, the system acting for what it does; and a subscriber whose plan is retired sees the successor plan it moves to at renewal and the date.
- **Controls and actions:** change billing cycle; upgrade; downgrade; add or remove billable units; enable or disable auto-renewal; cancel; reactivate.
- **States:** loading — initial; loading — refresh; error — recoverable; read-only; success; and the entitlement-reduced state in which previously generated documents remain downloadable (UX-54, FR-104).
- **Validation behaviour:** before any entitlement reduction — downgrade, cancellation, lapse — the interface shall list **by name** the entities and reports that will become read-only under the deterministic retention rule, and shall state explicitly that nothing is deleted (UX-53, UC-101, UC-151, FR-103, FR-104, NFR-80). Upgrade is immediate; downgrade takes effect at the end of the paid period; cancellation is not immediate termination. Each is a consequence-disclosing action naming the specific objects affected (UX-70).
- **Exits:** S-18; S-19; S-21; S-22.
- **Use cases:** UC-99, UC-100, UC-101, UC-102, UC-103, UC-104, UC-105, UC-106, UC-107.
- **FRs:** FR-90, FR-94, FR-95, FR-96, FR-97, FR-98; consumes FR-103, FR-104. **Also** FR-87, FR-93 — their blocks name this screen.

### S-25 — Enterprise request

- **Purpose:** be the entry point to the contract path, since Enterprise never passes through self-serve checkout.
- **Primary actors:** OA.
- **Archetype:** Focus.
- **Entry points:** S-18; S-17.
- **Layout and regions:** single column, centred, one primary action.
- **Content and data shown:** entity count, user count, required capabilities; what happens next.
- **Controls and actions:** submit the request.
- **States:** loading — initial; error — recoverable; success (a tracked opportunity created, not an email sent, FR-142); pending — async while the quote is prepared.
- **Validation behaviour:** required-field validation with three-part messages.
- **Exits:** back to S-17 or S-18; S-19 on the acceptance path; the quote arrives by notification and is handled by BO in A-15.
- **Use cases:** UC-153.
- **FRs:** FR-142.

### S-26 — Notification centre

- **Purpose:** be persistent storage for everything the system needs a human to know, not a stream of transient toasts.
- **Primary actors:** CA.
- **Archetype:** Index.
- **Entry points:** the global tier, from any authenticated screen, with the unread count visible there (UX-62). **Amended 22 Sep 2026 (project owner, task 50.2):** the count opens a panel carrying the latest notices, the read-state tabs, *Mark all as read* and the way to this page, as the commerce artboard draws it (`architecture.md` §12.5.6, task-50.2 row (1)).
- **Layout and regions:** Index fixed elements. Notification item component (§11.5) carrying category, subject link and read state.
- **Content and data shown:** notifications addressed to the user in the active organization; unread count; category; the deep link to the object that raised each one (UX-63).
- **Controls and actions:** open a notification, which records it read; mark read; mark all as read; dismiss; route to preferences. *Mark all as read*, drawn on both the page and the panel, marks every notice the unread count counts (project owner, 22 Sep 2026, task 50.2; task-50.2 row (2)). The list filters on read state — *Unread* and *All* — and on category: *All categories* and one choice per category that travels in-app, read from the reader's preferences and named as S-27 names them, held in the address as `?category=` beside the read state; a category with nothing in the view is the *empty — filtered* state, whose one action clears the category (project owner, 6 Oct 2026, task 37.3; task-37.3/37.4 row (7)). The list is ordered newest first or oldest first, held in the address like the tabs (the Index archetype's sort, §4.6, which the artboard does not draw), while the panel is always newest first (project owner, 22 Sep 2026, task 50.2's parent close; row (6)).
- **States:** empty — first use (teaching empty state); empty — filtered; loading — initial; loading — refresh; error — recoverable; **error — permission** (the centre is open to every member, so a request whose organization did not resolve arrives here rather than at a role refusal — S-06's addition of 5 Sep 2026, listed here 22 Sep 2026 with task 50.2's parent close).
- **Validation behaviour:** none. Read state is per user: one recipient reading an organization-wide notice shall not clear it for colleagues (UX-64). A notice raised while the user was signed out is waiting on return (UX-62).
- **Exits:** the subject of the notification — a module in S-07, a period in S-14, an invoice in S-22, and so on; S-27 for preferences.
- **Use cases:** UC-165, UC-166, UC-167. **Also** UC-210, UC-211 — as destinations, the advisor amendment of 6 Oct 2026. **Also** UC-235 — the monitoring notices (OQ-28).
- **FRs:** FR-160, FR-161, FR-162. **Also** FR-70, FR-164, FR-165, FR-166 — their blocks name this screen. **Also** FR-203 — the advisor amendment of 6 Oct 2026 (OQ-26). **Also** FR-228 — the monitoring amendment of 17 Nov 2026 (OQ-28).
- **Amended 6 Oct 2026 (project owner): the advisor access notices are the centre's** (UC-210, UC-211; FR-203): eight, in the transactional category, which a preference cannot suppress and which S-27 shows as mandatory with the reason (UX-65). Their destinations, the UX-63 deep link: a **request** and an **ending by the firm**, to the client's S-16 *Advisor access* region, a request with its review dialogue open; a **grant, change, decline, revocation and expiry**, to the firm's S-40; **expiring and expired**, to whichever of the two the recipient holds. This is also where UC-210 and UC-211 terminate (UX-61): the notice, and the state change visible on S-40's entry and S-16's region. 
- **Amended 21 Nov 2026 (project owner, task 163): the list ends with how long notices are kept** — one sentence at the foot of the list's panel, where the artboard draws its own note: notices are kept while the organization is on EasyESG and removed automatically a year after it is deleted, which is NFR-109's period as the worker's purge enforces it (`architecture.md` §12.5.6's task-163 row (5); OQ-11's *retention behaviour to expose*). The artboard's *kept for 18 months* in the heading, and its note's 18 months and documents sentence, are not drawn: the first two are not NFR-109's period and the third is not this screen's to promise. The empty states, the error states and the panel say nothing of it.
- **Amended 21 Dec 2026 (project owner, task 289): as the design review drew it.** The toolbar is one row — *Unread* and *All* as tabs, the category and the order as two selects, *Mark all as read* at its end — and full width, one under another, on a phone. **The list is grouped by day**, in the reader's own zone, *Today* and *Yesterday* in words. Each notice carries its icon, its category, its time with a dot while it is unread, its title and one line; its button to what it is about stands at the left, *Mark as read* and *Dismiss* at the right of the same line; a notice whose destination has no words of its own keeps its title as the link. Beside the list a card leads to the settings and says a read is this reader's alone (UX-64). How long notices are kept stands at the list's foot with the pager. *(`S-26-notifications`)*

### S-27 — Profile, language, notification preferences

- **Purpose:** hold what is personal to the user rather than to any organization they belong to.
- **Primary actors:** CA (all actors).
- **Archetype:** Record.
- **Entry points:** the global tier user menu; S-26.
- **Layout and regions:** identity header, grouped fields, save/cancel affordance.
- **Content and data shown:** **given name and family name, with the derived display name shown as it will appear elsewhere** (FR-9, UX-137); **an optional job title and an optional phone number** (FR-9; task 52.3, 23 Sep 2026, as the artboard draws); **the contact email, which is the sign-in address, shown and not edited here** (23 Sep 2026: a second address would be one nobody confirmed); **three languages, chosen independently** — the interface's, the default for exports (overridable on every export, FR-52), and email's (FR-169) — as the artboard draws them and `architecture.md` §9 states; notification preferences **per category and per channel**, with transactional categories — security, account, invoice delivery, payment failure, service restriction, and the advisor access notices — shown as mandatory and non-disableable **with the reason stated** (UX-65, FR-163; project owner, 5 Oct 2026, task 182, 182/130).
- **Controls and actions:** edit profile; set interface, email and export-default languages; set per-category, per-channel preferences.
- **States:** loading — initial; error — recoverable; success; read-only for the mandatory categories.
- **Validation behaviour:** both name parts required, as at registration; a phone number in international form; language selection persists to the profile and applies on every subsequent login and device (FR-10). Preferences follow the user across organizations.
- **Exits:** S-26; S-28.
- **Chrome (24 Sep 2026):** the account rail in place of the workspace band — §4.2's amendment of that date.
- **As built (task 52.3).** The notification preferences are a group per category — a `Fieldset` whose legend names it,
  a checkbox per channel — rather than the artboard's table, so each checkbox's accessible name carries both the category
  and the channel. The three language controls are named for what each sets (*interface language*, *default export
  language*, *email language*): the artboard's bare *Email* collided with the address above it. There is no route-level
  `loading — initial`, S-28's precedent, because a `loading.tsx` at `/account` would also wrap S-28 beneath it. The
  artboard's *last saved … by you* attribution is not drawn: on a record only its owner edits it says nothing.
- **Amended 21 Dec 2026 (project owner, task 289): as the design review drew it.** One card, its foot holding *Discard* and *Save changes*, and a side column saying the settings hold in every organization and where signing in is managed. The two name parts stand side by side with the name colleagues see beneath them; the job title and the phone side by side, each marked optional; the address read-only with a lock and why; the three languages in one row, each with a line saying what it sets. **The notification preferences are a grid** — a row per category, *In the app* and *By email* its columns — the ones a reader may switch off first, each with a line saying what it sends, and the ones they may not under *Always sent*, with the reason said once (UX-65). **Each checkbox's accessible name still carries its category and its channel**, which is what task 52.3 drew groups to keep; the grid keeps it by naming each control from its row and its column. *(`S-27-account`)*
- **Use cases:** UC-13, UC-14, UC-168.
- **FRs:** FR-9, FR-10, FR-52, FR-163, FR-169.

### S-28 — Credentials and linked identities

- **Purpose:** let a user keep at least one working way in, and no fewer.
- **Primary actors:** CA.
- **Archetype:** Record.
- **Entry points:** the global tier user menu; S-27; **S-01 after a sign-in answered with a recovery code, S-05's second-factor prompt, and S-07's re-authentication dialogue after a recovery code, in a new tab** (task 190).
- **Layout and regions:** identity header, then one summary row per credential — its name, its state and one trigger — which opens in place to that action's form, one row at a time; a closing callout naming the account's last way in (amended 24 Sep 2026, OQ-19 closed: the artboard governs).
- **Content and data shown:** password state **— whether one is held, and the date it last changed** (24 Sep 2026, OQ-19); linked provider identities; **second-factor state, and how many recovery codes remain unspent**; **during enrolment, the Enrolment code component — the QR symbol beside the base32 secret it encodes** (§11.5, added 12 Sep 2026 with task 143).
- **Controls and actions:** change password; link a provider; unlink a provider; **enrol a second factor; turn it off; re-issue recovery codes**.
- **States:** loading — initial; **pending confirmation** (returned from a provider with a link awaiting the password); error — recoverable; error — permission; success. **Arrival — recovered** (amended 6 Oct 2026, project owner, task 190; `architecture.md` §12.5.6's task-190 row (1)): reached from S-01 after a recovery sign-in with `?notice=recovered`, a notice above the rows says a recovery code was used and how many remain, the count from this screen's own read and never from the address; at zero it says what that means and points at re-issuing, as the second factor's row does (UC-195 step 3 and exception flows). **Its one action is the way on**: the destination the sign-in would have reached, carried as `?return=` and sanitized as every `?return=` is, so an invitee keeps the way back to their invitation (FR-11) and a reader whose session ended keeps theirs (UX-38, FR-5).
- **Validation behaviour:** changing a password requires the current one (FR-7). A link is established only after authentication by an existing credential — a provider assertion alone is never sufficient (UC-11, FR-8). The system refuses to remove the last remaining credential and prompts the user to set a password first, with the consequence stated: an account with no usable credential is unrecoverable and takes its organization memberships down with it (UC-12, UX-70). **The current password is asked inside the row the reader opened**, never in a second field elsewhere on the record (amended 24 Sep 2026). **Enrolling or turning off a second factor requires the current password**, for the reason the link rule already gives — a second factor is the control that survives a compromised session, so a compromised session must not be able to install or strip one (UC-193). **Enrolment is not complete until a current code is returned**, and the recovery codes are shown exactly once, which the screen must say before it shows them rather than after.
- **Exits:** S-27.
- **Chrome (24 Sep 2026):** the account rail in place of the workspace band — §4.2's amendment of that date.
- **Amended 21 Dec 2026 (project owner, task 289): two-step verification is set up in three steps, still inside its row**, the open row outlined and *Cancel* beside each step's main button. (1) *Confirm it's you* — the current password, with what the reader needs beside it: a phone with an authenticator app, a safe place for the codes, about two minutes. (2) *Connect your app* — two boxes of one size, *Scan the QR code* and *Enter the code from your app*; *Can't scan it?* inside the first gives the key in groups of four with its *Copy*, so **the enrolment code stays beside the key and never inside it** (§11.5). (3) *Save your recovery codes* — the warning before them, the codes numbered, *Copy* and *Download* at the left and *I have saved them* at the right; there is no *Cancel* here, since the factor is on by then. The step in progress is said in words as well as drawn (§11.5's Stepper). The finished row says *On*, how many codes are left, and carries *New recovery codes* and *Turn off*. *(`S-28-credentials`, `S-28-two-step-password`, `S-28-two-step-setup`, `S-28-recovery-codes`, `S-28-two-step-on`)*
- **Use cases:** UC-10, UC-11, UC-12, **UC-193**; UC-195's step 3, on arrival from a recovery sign-in (task 190).
- **FRs:** FR-7, FR-8, FR-208. **Requirements:** NFR-95.

**Linking asks for the password *after* the provider round trip, not before** (27 Aug 2026, task 27.7's batch). FR-8 requires an existing credential before a link is established, and the OAuth redirect sits mid-flow, so the screen returns from the provider with the link pending and asks then. Sealing the password into the short-lived transaction cookie would put a live password into browser storage for a provider round trip, and was declined. The consequence is a further designed state, *pending confirmation*, reached only by returning from a provider; it is a state rather than a modal, so a user who abandons it leaves with nothing half-done.

**The resting shape is the artboard's** — OQ-19, closed 24 Sep 2026 (project owner): each credential a summary row with one trigger that opens in place, the current password asked inside the opened row (the Layout and Validation rows above). The register row carries the reasoning.

**The three TOTP rows above were added 26 Aug 2026** (task 27.2): they bring S-28 to NFR-95, which promoted opt-in TOTP for tenant users into MVP on 18 Aug 2026 (`non_functional_requirements.md` C-3), with UC-193 … UC-195. **The challenge and recovery paths belong to S-01, not here** (UC-194, UC-195): they happen during sign-in, on the artboard that stages a credential step, and S-28 is where the factor is *managed*, not answered.

### S-35 — Organization unavailable

**Added 25 Aug 2026 (task 25.4), and it is an addition to the inventory rather than a note** — UX-7
makes a new screen an amendment. It is numbered 35 because S-29 … S-34 are the public tier
(§5.1b, 24 Aug 2026); the identifier is appended, never inserted.

- **Purpose:** say plainly that the platform could not determine which organizations this account
  belongs to, and offer the way out — rather than land a signed-in person in an empty workspace that
  implies they belong to none.
- **Primary actors:** CA.
- **Archetype:** Focus.
- **Entry points:** the post-sign-in branch (§4.3), by password or by provider, when the membership
  read fails. No navigation reaches it and nothing links to it; arriving is always a consequence.
  **Not when the read fails because the session has ended** (task 160): the api refusing the session
  is not *could not determine*, and this screen's first sentence — that sign-in succeeded — would be
  false. That reader is sent to sign in, and arriving here with such a session redirects there.
- **Layout and regions:** single column, centred, one primary action — the Focus fixed elements.
- **Content and data shown:** NFR-79's three parts and nothing else: the membership list could not
  be loaded, so the workspace cannot be opened yet; try again, or sign out. **It states no
  membership count**, because not knowing one is the entire reason the screen exists.
- **Controls and actions:** retry; sign out — from the global tier's account menu, which this screen carries, not from the card (amended 6 Oct 2026, project owner, task 203.5).
- **States:** error — recoverable (its only state; the screen *is* an error state).
- **Validation behaviour:** none of its own.
- **Exits:** the branch, re-run — so S-04, S-05, S-37, or back here. Sign-out, from the account menu, exits to S-01.
- **Use cases:** UC-16 (failure path).
- **FRs:** FR-12.

**Why not S-05's own error state, which §4.6 and S-05's `States` line already provide.** The alternative was S-05's *partial* and *error — recoverable* states, which fit. It was declined by the project owner because the branch has not resolved *where the user belongs*, so sending them to the organization overview asserts an organization. The cost is recorded: two screens own a "could not load your organizations" state, and S-05 must not duplicate this one's wording.

**Amended 21 Dec 2026 (project owner, task 287):** §4.6's one-card layout with the worried mascot; *Try again* is the card's button.

### S-36 — Complete your account

**Added 14 Sep 2026 (task 155), and an addition to the inventory** — UX-7 makes a new screen an
amendment, and the identifier is appended after S-35. `architecture.md` §12.5.6's task-155 row
carries the decisions behind it.

- **Purpose:** finish an account registered through Google or Microsoft before it can do anything
  else — a password, so the account survives its provider being withdrawn (UC-70), and the two name
  parts a provider's single display name cannot be trusted to split (OQ-16's closure; UX-137 derives
  the display name from them).
- **Primary actors:** CA.
- **Archetype:** Focus.
- **Entry points:** §4.3's branch, whenever the signed-in account is in setup — after a provider
  registration, and at the next sign-in of an account that was active with no password; S-02's
  confirmation, where the provider did not assert the address; and a provider registration begun on
  S-03. No navigation reaches it; arriving is always a consequence. **On S-02's path the password step
  is served at S-01's registration address** — `/register/password`, while the confirmation's single-use
  grant is held — as S-01's factor step is served at `/sign-in/factor`: the account has no session until
  the password is set, so it cannot yet reach an address that needs one. **That step issues a session,
  so UX-136 binds it**, and serving it inside the registration address is what puts it under that gate:
  a caller already holding a session is answered by §4.3's branch rather than the form, which would
  otherwise replace the session held with the confirmed account's (15 Sep 2026, task 155). The name step that follows is at S-36's own
  address.
- **Layout and regions:** single column, centred, one primary action per step (the Focus fixed
  elements); the two steps in order, the second reached only once the first is done, with the step's
  position stated.
- **Content and data shown:** step one — the account's address and the password policy, stated
  before entry (OQ-51); step two — the given name and the family name, the given name pre-filled from
  what the provider sent, and the interface language, pre-selected from the account's own.
- **Controls and actions:** set the password; save the names and language; sign out, on both steps
  wherever a session is held. On S-02's path, where there is none yet, **keep me signed in on this
  device** sits beside the password, because that step signs the person in (`architecture.md`
  §12.5.6's task-155 row (4)), and S-01 is the way on once the grant has lapsed.
- **States:** loading — initial; pending — async (a step's submission); error — recoverable (the
  password fails the policy; a name is missing; **the 15-minute window for the first password has
  closed**, whose way out is signing in with the provider again, or requesting a password link from
  S-01, which an account in setup is sent like an active one — UC-08); error — the setup cannot be read
  (whose way out is signing out and in again, S-01 being closed to a reader who holds a session);
  success (the account active,
  and the next destination offered).
- **Validation behaviour:** the password policy with the three-part message formula (§8.2), and
  **UX-108** — paste and password-manager autofill work on every field; both names required (FR-2 and `architecture.md` §12.5.6's task-155 row (2); FR-9 names the two
  fields, UX-137 derives the display name from them). Nothing else is reachable while the account is in setup: the api refuses it, and every
  `(app)` route sends it here.
- **Exits:** §4.3's branch — S-04, S-05, S-35 or S-37 — or S-03 when the registration began there. Sign-out
  exits to S-01.
- **Use cases:** UC-02, UC-03.
- **FRs:** FR-2, FR-3, FR-9.
- **Amended 21 Dec 2026 (project owner, task 287): §4.6's one-card layout, with the two steps as a numbered list at the card's top** — *Password*, then *Name and language* — drawn as §11.5's Stepper, the current one marked and the first ticked once it is done. The Stepper states the position in words too, so the line that did it alone is gone, and with it the sentence naming both steps: the step’s own sentence stands under the title.

### S-37 — Choose organization

**Added 15 Sep 2026 (task 83), and an addition to the inventory** — UX-7 makes a new screen an
amendment, and the identifier is appended after S-36. §4.3 always drew this step. The project owner chose a screen of its own, answering the state wherever it is met; `architecture.md` §12.5.6's
task-83 row carries the decisions.

- **Purpose:** ask an account that belongs to several organizations, and has chosen none for this
  session, which one to act for — rather than open a workspace whose every read is refused because no
  organization is in scope. UX-2 makes the choice deliberate, so the platform never picks one.
- **Primary actors:** CA.
- **Archetype:** Focus.
- **Entry points:** §4.3's branch after sign-in, by password or by provider, when several memberships
  are held and the session names none of them; **and any screen that needs an active organization,
  requested in that same state** — the workspace and the wizard alike. That includes a session whose
  chosen organization has since removed the account (FR-59), which leaves a choice that no longer
  resolves. No navigation links to it; arriving is always a consequence. A reader for whom an
  organization is resolved, or who holds no membership at all, is answered by §4.3's branch rather than
  by this screen — UX-136's reading, applied to organization scope — **except a firm's person taken out of a
  client, who is sent here with the reason whatever the branch would answer** (task 267, the amendment of
  4 Dec 2026 below).
- **Layout and regions:** single column, centred (the Focus fixed elements); the organizations as one
  list, each entry the choice itself.
- **Content and data shown:** each organization the account is an active member of, with its name and
  the role held in it — the role alone, as the switcher's detail line is (task 30.1); a sentence saying
  the choice applies to this session and can be changed from the organization switcher at any time.
- **Controls and actions:** choose an organization; create another organization (S-04). Sign-out is
  the global tier's.
- **States:** ready; pending — async (a choice's submission); error — recoverable (no answer arrived, whose
  way out is choosing again); error — recoverable (the organization chosen no longer counts the account
  among its members, whose way out is the list read again and another choice). **A list that cannot be
  read is not a state of this screen** (15 Sep 2026, task 83.3): the screen asks §4.3's branch
  whether it applies, and the branch answers S-35 for that, as it does after sign-in.
- **Validation behaviour:** none of its own. The api admits a choice only among the account's own active
  memberships.
- **Exits:** the address that was requested, when a screen needing an organization sent the reader here
  — as S-01's `?return=` is honoured — and the chosen organization's S-05 otherwise.
- **Use cases:** UC-16. **Also** UC-203 — the advisor amendment of 6 Oct 2026. **Also** UC-223 — a revoked or expired monitoring session lands here (OQ-28).
- **FRs:** FR-12. **Also** FR-197 — the advisor amendment of 6 Oct 2026 (OQ-26). **Also** FR-219 — the monitoring amendment of 17 Nov 2026 (OQ-28).
- **Amended 6 Oct 2026 (project owner): S-37 is also where a revoked, expired or ended advisor session lands, and says why** (UC-203 step 3; FR-197; 182/143). "Terminated at its next action" clears the session's active organization, shows the reason and leaves the user signed in here, because the same sign-in may serve other clients and the firm's own organization. The reason is a three-part Callout above the list, naming the client and saying whether access was revoked, expired or ended, what that means — the firm no longer reaches it — and what to do (choose another organization, or ask the client again from S-41). **The list offers an advisor's clients beside the memberships**, as the switcher does (OQ-26 (6): landing on the client's S-05; open periods only).
- **Amended 4 Dec 2026 (project owner, task 267; `architecture.md` §12.5.6's task-267 row): how the reason arrives.** The request that finds the session inside a client it may no longer enter sends the reader here with the reason and the client's name in the address (`?refused=<standing>&client=<name>`), and **with a reason the screen answers even where one organization is left** — the firm, which §4.3's branch would otherwise open as S-05; the branch's other answers still come first. Each of the six standings — pending, declined, revoked, expired, ended, and the firm's staff scope not naming the client — has its own three parts, worded without a name where the address carries none, and the subtitle drops *several*. A reason does not keep `?return=`: the address asked for was the client's. The switch's own refusal is not this screen's: it moves nothing, and the switcher says it. **The session keeps naming the client until the reader chooses here**, and the api refuses every request acting for an organization meanwhile, so any request — a page, a browser's poll, an autosave — keeps the reason for the next page (row (5)). **"Ask the client again from S-41" is a control for a firm's administrator** (row (6)): where the standing is revoked, expired, ended or declined and the reader administers exactly one advisor firm, the Callout's *what now* offers *Send a new request*, which chooses that firm and opens S-41; anyone else is told to ask the firm's administrator.
- **Amended 8 Dec 2026 (project owner, task 248.2; OQ-28 for this screen; `architecture.md` §12.5.6's task-248 row (c), (e)): a monitoring officer's session lands here as a firm's does** (FR-219 behaviour 3). The address carries `via=monitor` beside the reason and the client's name, and the Callout words the monitor's own standings — the company withdrew or ended its access, it ran out, the request is still awaiting the company, the reader's clients do not include it, or no report is shared yet — as an officer losing a read rather than a firm's people losing their access. **No *Send a new request* is offered**: asking a company again is the monitor's Administrator's act on S-45.
- **Amended 21 Dec 2026 (project owner, task 287): the organizations are one card**, a row each — the initials, the name, the role held, an arrow — and the whole row is the control. *Create another organisation* stands beneath the card.

### S-38 — Unsubscribe from an email

**Added 23 Sep 2026 (task 52.2.2), and an addition to the inventory** — UX-7 makes a new screen an amendment, and
the identifier is appended after S-37. FR-169 requires a working one-click unsubscribe in every optional-category
email, and the project owner chose a page rather than a link that switches on being opened; `architecture.md`
§12.5.6's task-52.2 row carries the decisions.

- **Purpose:** let the reader of an optional email stop receiving that kind of email, without signing in.
- **Primary actors:** CA — the person the email was sent to, signed in or not.
- **Archetype:** Focus.
- **Entry points:** the unsubscribe link at the foot of every optional-category email (UX-66). Nothing in the
  product links to it. A mail client's own unsubscribe control does not open it: that posts to the same switch
  directly, RFC 8058's one-click, with no page at all.
- **Layout and regions:** single column, centred (the Focus fixed elements).
- **Content and data shown:** which kind of email the link stops, by the category's name, **and whose — the recipient's
  address, masked** (`a•••@lina.md`; project owner, task 52): a forwarded link is followed by someone
  else, and a sentence saying *you* would be untrue for them; and that it stops it **by email only** — whatever reaches
  the notification centre still does.
- **Controls and actions:** one — *unsubscribe*. **Opening the page changes nothing**, which is the reason it is a
  page: a mail scanner prefetching the link reaches the read and never the switch.
- **States:** loading — initial; ready (the category named, the one action); pending — async (the switch's
  submission); success (switched off, saying what stopped and that nothing else did); already switched off (the
  same sentence, from an earlier press or from S-27 — pressing again is not a mistake); error — recoverable (the
  link can switch nothing off: not issued by the platform, or its category may no longer be switched off; the
  way out is the link in the latest such email); error — recoverable (no answer arrived).
- **Validation behaviour:** none a reader can meet; the link carries everything, and the api refuses one it did
  not sign.
- **Exits:** S-27's notification preferences, from the success and already-off states — where the choice is reversed
  (reaching it asks for a sign-in, which the global tier's gate does).
- **Use cases:** UC-173, UC-168.
- **FRs:** FR-169, FR-163.
- **Amended 21 Dec 2026 (project owner, task 287):** §4.6's one-card layout; the button is the card's width.

### S-39 — New report

**Added 6 Oct 2026 (project owner), and an addition to the inventory that closes OQ-21** — UX-7 makes a new screen an amendment, and the identifier is appended after S-38. The screen has shipped since task 32.3 as *the creation flow*, with no row; `architecture.md` §12.5.6's task-32.3 rows carry what was assumed meanwhile and OQ-21 carries the question. Task 78.4 adds the scope choice (§12.5.6's task-182 report-authoring row, item (9)).

- **Purpose:** choose which company, which period and how much of the standard a report covers, see the template and taxonomy versions it will be pinned to, and create it — so that the report that opens in S-07 is the one the reader meant, and its pins were on the screen before they were fixed (DR-4, FR-66).
- **Primary actors:** RC, OA — an editor or an Organization Administrator creates a report (FR-25, FR-26; `architecture.md` §12.5.6's task-31.3 row on who writes). A view-only member is not offered the way in (S-06) and is answered here as the state below says.
- **Archetype:** **Focus, inside the workspace chrome.** One task, one primary action, a single centred column — Focus's fixed elements — drawn with the global tier and the workspace tier standing, *Reports* current, because the screen belongs to the workspace and no report yet exists to suppress the tier around (UX-5 governs the wizard, which this screen is not). OQ-21 named exactly this fit: Focus-shaped, but rendered inside `(workspace)`. **It inherits Focus's state set** (UX-8) and defines none of its own, as a composition inherits its base's (OQ-7); the arms it uses are named under *States*. It is not S-06's Record mode (S-06 is an Index alone) and not S-07 (the wizard it exits into).
- **Entry points:** S-06's *new report* action, at the end of its filter row, and the action of its teaching empty state; S-05's first-report card and its rows' *Start*; an address carrying the choices already made (`?entity=`, and `?year=` since 29 Dec 2026, `?period=` before — UX-4). S-14's return here (30 Sep 2026) went with task 312. A bookmarked half-made choice reopens as it was.
- **Layout and regions:**
  - **The heading with its way back, over every state** (30 Sep 2026, S-06): breadcrumb *Reports / New report*, an arrow before the title leading up to S-06, and *cancel* beside the confirm, all three to S-06. None waits on a read, so all three stand over the loading state too. **No leave question**: the entity and the period live in the address, so leaving loses nothing; the scope is one value with a default.
  - **The decisions, in order, one region each** — the standard, the entity, the period, the versions it pins, the scope — then the confirm row. `EasyESG Reporting Core.dc.html` §7.10 draws *standard · reporting year · what to bring over* (its frame is labelled `S-05` there, a prototype label and not this inventory's); OQ-10 gives the artboard precedence where it draws, and it draws neither the entity nor the pins nor the scope, which this spec adds. Its third decision, carry-forward, is **not** part of creation: carry-forward is a per-field action in the wizard (UX-32, UC-46), and `POST /reports` takes none.
  - **Each choice that is a list is a set of links writing the address**, so the entity and the period are server-rendered and shareable; the scope and the confirm are the one interactive part.
- **Content and data shown:**
  - **The standard**, shown as the one option it is, and not hidden: a select with one member would ask for a choice that does not exist (the artboard's own note).
  - **The entity**: the organization's **active** reporting entities, by name. An archived entity is not offered (amended 5 Oct 2026, 182/14; S-06's amendment), though S-13 still lists it; an address naming one reads as no choice made (task 187).
  - **The period**, once an entity is chosen: that entity's periods which can take a report — **open, and holding no report** — by fiscal year. A locked period is not offered (FR-26; the lock is not a role gate), nor one that already holds a report (FR-177: a second report for a period is refused). **A period whose report was deleted is offered again** (FR-210, beh. 6). The period's start and end dates are stated beside its year.
  - **The versions the report will carry** — the template version and the taxonomy version, as two Version pin indicators (§11.5), **both rendered** (§12.5.6's task-32.3 row: they are separate facts, FR-69 migrates them independently). They are the **period's** and are copied to the report at creation, never re-resolved (§12.5.6's task-31.3 row); nothing on this screen can change them, and no standing is claimed for them. **They do not change with the scope**: C1 … C9 are taxonomy data in every registered version (FR-177, beh. 2).
  - **The scope**, two answers drawn as a Radio group's option cards (§11.5, built 1 Oct 2026): **Basic** — the eleven modules B1 … B11 — and **Basic and Comprehensive** — those and C1 … C9, twenty (UX-9 as amended). **Basic is selected** (FR-177, task 78.4). The lede says the scope can be changed on a report in progress (FR-177), which is what the artboard also tells the reader.
- **Controls and actions:** choose an entity; choose a period; choose the scope; **create report** (the one primary action, busy while it runs); **cancel** (to S-06). Choosing another entity clears the period, since a period belongs to the entity it was chosen under.
- **States:**
  - *Inherited from Focus and used here:* loading — initial (a skeleton matching the final layout, under the heading and trail already drawn); **pending — async** (the create, on the confirm); error — recoverable (see below); **success** — arrival in S-07, which is the confirmation, at the step where work should start (UX-10, FR-24 beh. 6).
  - **Error — recoverable (read):** the entities or periods could not be read; three-part, the remedy being to reload.
  - **Error — permission:** the read is open to every member, so a request whose organization did not resolve arrives here (S-06's addition of 5 Sep 2026); it names who can grant access (UX-1) and leads to S-05.
  - **Empty — first use, twice, the two *nothing to offer* cases OQ-21 named**, each a three-part Callout and each offering the one action that ends it: (1) **no active entity** — none exists, or every one is archived — leading to S-13's add action; (2) **the chosen entity has no period that can take a report** — none open, or each already holds one — leading to S-14 for that entity, which says where it came from so its arrow returns here with the entity still chosen.
  - **Read-only, as an error — permission arm** (OQ-26 (11): a permission error naming the cause and who can change it): for a view-only member who reaches the address, the form is not offered and the screen names the cause — a view-only membership — and what restores it, an Organization Administrator changing the role (UX-13, UX-1, FR-26).
  - **Entitlement gate** (§6.10, UX-50) **on the Comprehensive option, not yet**: Comprehensive is sold as its own plan scope (`problem_overview.md` OQ-12), and the choice is ungated until task 81.1 (§12.5.6's task-31.3 row; FR-177, beh. 6). When it gates, the gate takes the option's place and states the limit, what the plan allows, current consumption and the way forward, in that order.
- **Validation behaviour:** none a reader can fail by typing — every choice is a list the screen offers, filtered rather than refused, which is the point of filtering a locked or already-reported period before it can be pressed. **A refusal that still arrives** (two people racing; a period locked since the list was read) is an Expiring callout above the confirm, three-part, naming the cause: a second report for the period (409 `report-already-exists`), a locked period (409 `report-not-editable`), an archived entity (409 `entity-archived`), or a role that may not write (403 `insufficient-role`). Closed vocabulary: the scope is one of two values (`basic`, `basic_and_comprehensive`), defaulting to the first.
- **Exits:** S-07, on create, resolved to the step where work should start; S-06, by cancel, the arrow and the trail's one step; S-13 (the add action of the first empty state); S-14 (the second).
- **Use cases:** UC-18; UC-56 for a year opened with its report (task 312); UC-192 for the scope chosen at creation (FR-177: *at creation or on a report in progress*, task 78.4).
- **FRs:** FR-25, FR-26, FR-66, FR-177. **Also** FR-21 — the year opened here (29 Dec 2026, task 312) — and FR-17, the company's missing details given here (task 314).

No navigation is added beyond the above: no tabs, no step list (the decisions are one page, not a flow of pages), no overflow menu, no pagination.
- **Amended 21 Dec 2026 (project owner, task 288): one card, three questions, all from the start.** The entity, the period and the scope stand in one white card, each answer a box to choose, *Cancel* and *Create the report* at the card's foot; the standard and the versions the report will be pinned to are a side card, since neither is a choice. **The period waits on the entity and says so** in its own place until one is chosen, and **the confirm says what is missing** rather than being drawn disabled: pressed too early, it names the unanswered question and the reader is taken to it (UX-111). The versions are the chosen period's, so the side card says they are shown once a period is chosen. This replaces *Layout and regions*' one-after-another order; the addresses, the filters on what is offered and the states above stand. *(`S-39-report-new`)*
- **Amended 29 Dec 2026 (project owner, task 312; `architecture.md` §12.5.6's task-312 row): the year is asked here, and a report never waits on S-14.** A first-time reader met a period before they had met a report: S-05's first-use action led to the entities, and this screen answered a new company that every period of it already had a report. One page still (the owner's choice over a question per step), and everything needed to start is on it:
  - **The company is asked only where there is a choice.** An organization with one active entity sees its name stated, not a question; with several it chooses, as before.
  - **The year replaces the period.** The question is which year the report is for, and it lists the years S-14 offers — the current year, the five before it and the next, newest first — with any other year the company already has open. The approved drawing showed one year fewer; the project owner kept S-14's seven on 29 Dec 2026, so the two screens that open a year offer the same ones. **Nothing is chosen until the reader chooses** (S-14, 30 Sep 2026: a wrong year is the expensive, invisible mistake). A year that already has a report, or is locked, is listed, cannot be chosen, and says which (UX-13).
  - **A year not open yet is opened by the create.** Its dates stand beneath it as text, 1 January to 31 December, with *Change dates* beside them, which puts S-14's two date fields in their place under S-14's rules and marks. **The due date is asked with them, optional**, in S-14's own words, since it is the date the reminders count down to. A year already open states its dates and its due date and changes neither: S-14 does.
  - **Creating opens the year and creates the report together, or does neither**, and exits to S-07 as before.
  - **Only an Organization Administrator opens a year** (FR-21, unchanged). An editor is offered the years already open and is told that an Administrator opens the others. With none open the question holds one sentence and nothing to press in it: no year is open for a new report, and an Organization Administrator can open one (its words are its own, since *the others* would name years the reader cannot see).
  - **The side card keeps the standard and the two versions**, which follow the first day of the year chosen, opened or not (FR-66). Until a year is chosen it says they appear then; where they cannot be read it says so, and the create still stands, since the versions are never this screen's to send.
  - **The company and the year ride the address** (`?entity=`, `?year=`, UX-4). Dates and a due date typed here do not, and leaving asks nothing, as before.
  - **What this replaces**: the period question, its wait on the entity, and the second *nothing to offer* state with its way to S-14. **Every year already used** takes that state's place: it says so, and leads to S-06 where those reports are. The first, no active entity, stands. A refusal that names a year or its dates is shown at them, as S-14 shows it.
- **Amended 29 Dec 2026 (project owner, task 314; `architecture.md` §12.5.6's task-314 row): what the company's record is missing is asked here too.** A report needs the company's IDNO, legal form and activities, and the only place to give them was the company's own page, which took a reader out of the report they had just started.
  - *Company details (optional)* stands beneath the company and holds the IDNO, the legal form and the activities, **each only where the record holds none of it**, in S-13's own words and controls. Where nothing is missing the section is not drawn, and no sentence says so.
  - **The Organization Administrator alone is asked**, as with a year to open. An editor cannot change the company, and is shown nothing about it here.
  - **They are saved with the report by the same press**, and B1 opens with the legal form and the activities in it. A refusal saves none of it, and what was typed stands.
  - **Skipping them stops nobody.** The one thing that holds the press is an IDNO that is not one, named at its field with the reader put there; it is judged at the press, as the page's other answers are.
  - They belong to the company: choosing another empties them, choosing a year does not. Like the dates, they are not in the address, and leaving asks nothing.
  - *Not here:* the sites, which B1 finds by address and places on a map, and every other field of the record, which is S-13's.

### S-40 — Client roster

**Added 6 Oct 2026 (project owner), and an addition to the inventory** — UX-7 makes a new screen an amendment, and the identifier is appended after S-39. UC-199, UC-200 and UC-205 (FR-193, FR-194, FR-199) had no screen; task 118.1 builds this one. **No artboard exists; composed from the shared archetypes (`architecture.md` §12.5.6, 182/168). Specified 6 Oct 2026 (project owner).** It is built on the Index skeleton S-05 and S-06 share, never a second one (task 115; task-118.1 row).

- **Purpose:** show an advisory firm every client it has asked or been granted — where each stands, what it was granted, until when — and be the place it enters a client, asks for another, or ends an engagement.
- **Primary actors:** AD — the Advisor Administrator, who is the Organization Administrator of an advisor-type organization (182/2, 182/8). **The roster is the Administrator's alone** (182/144, FR-193 AC-5); a staff member reaches a client by entry through the organization switcher, within their scope, and is answered here as the permission state says.
- **Archetype:** Index.
- **Entry points:** the advisor organization's workspace navigation (OQ-26 (1): the firm's Home, under its own tier); S-41's success and its way back; S-42; the notices to the firm about a grant, change, decline, revocation or expiry (S-26, UX-63).
- **Layout and regions:**
  - Index fixed elements — filter, sort, empty state, row action, pagination — with S-13's and S-06's conventions: **the Index's *request access* stands at the end of the filter row**, on the facets' baseline, and the screen is a section's own address, so it carries **no trail and no arrow** (6 Oct 2026, navigation decision).
  - **The client counter** (Usage counter, §11.5) stands beside *request access*: clients on the roster against the plan's client quota, *pending and active entries both counting* (182/149), with UX-52's approaching-limit warning in context. At the quota the action stays and the gate states what S-41 would be refused for: the limit, what the plan allows, current consumption, and the way forward — S-17, since it is the firm's plan (UX-50).
  - **Lists** *(derived 6 Oct 2026)*: facet **relationship state** (pending, active, revoked, expired, declined, ended); text search over **client name** *(derived 6 Oct 2026)*; default sort **client name, A to Z** *(derived 6 Oct 2026)*; paging 25 / 50 / 100, 25 the default, in the URL *(derived 6 Oct 2026)*.
  - **Each row ends in a labelled action and a ⋯ menu**, named for its row (S-13, §5.2's convention): *enter* on an `active` entry; the menu holds **end engagement** on an active entry and **withdraw request** on a pending one — one act, UC-200, which takes the relationship to `ended` either way (FR-194, beh. 4). Declined, revoked, expired and ended entries carry neither: they are records, and stay (182/146).
- **Content and data shown:** every client the firm has requested or been granted, in all six states (FR-193; 182/140). Each entry: the client; its **state**, in words that say what it means for the firm (UX-13's lesson: *pending* and *revoked* are not the same sentence); **the entity scope the client granted**, named — an `active` entry with an empty grant says it opens nothing, which is a stored default and not an error (FR-195); **the expiry date** where one was set, a calendar date in the client's timezone with its last day included (182/142); and **the client's own plan, for an `active` entry only**, read inside that client's own scoped query, since D-15 forbids a cross-tenant read before the grant (182/151). A pending, declined, revoked, expired or ended entry shows no plan.
- **Controls and actions:** request access (to S-41); enter a client (UC-205); end an engagement or withdraw a request; filter; search; sort; page.
  - **Entering** selects the client and the server verifies that the relationship is active, unexpired and — for staff — within scope, then sets the session's one tenant context to that client (FR-199); the reader lands in the client's S-05 (UX-3: no screen of the firm's has an equivalent there). **The Administrator is bound by no staff scope** (182/144).
  - **Ending is a consequence dialogue** (UX-70) naming the client and what follows: the firm's users can no longer enter it; **any of the firm's sessions inside end at their next action**; the firm's past contributions **stay attributed in the client's change history** (UX-69, FR-194, FR-54); the client's Organization Administrators are told (FR-203); and the entry stays on the roster as an ended record while releasing its place against the quota (182/149). For a pending request the dialogue says the request is withdrawn and the client is told.
- **States:** empty — first use (teaches the object: a client is a company that lets the firm in, the firm asks and the company chooses what to open, and nothing is readable until it does; offers *request access*); empty — filtered; loading — initial; loading — refresh; error — recoverable; **error — permission, in two arms**: a staff member who reaches the address (403 `insufficient-role`; names the firm's Administrator as who can grant access, UX-1), and **an entry the server refuses** (403 `advisor-access-refused`), whose `standing` member the screen branches on and never on wording — the relationship is pending, declined, revoked, expired or ended, or the staff member is outside the relationship's scope — each saying which, what it means and what resolves it, with the switch not made (182/147); **entitlement gate** at the quota (above); success (an engagement ended or a request withdrawn: says what happened and that the client was told). Not read-only: the screen is the Administrator's alone.
- **Validation behaviour:** none of its own; a consequence dialogue confirms before anything ends. An entry for a client whose relationship lapsed between the read and the press is refused by the server, and the refusal is the error above.
- **Exits:** S-41; the client's S-05 (on entering); S-17 (the quota gate); S-42.
- **Use cases:** UC-199, UC-200, UC-205.
- **FRs:** FR-193, FR-194, FR-199; FR-202 for the quota counter.
- **Amended 22 Dec 2026 (project owner, task 293): as the design review drew it** (`S-40-clients`). The search, the state facet, the counter and *Request access* stand on one row above the list card. The state is a pill: blue while the client has yet to answer, green once granted, grey for the four endings. A closed entry's facts are quieter than a live one's, and an entry with no plan to show says *—*. **Each row has one control, as wide as every other's**: *Enter* with its menu joined to it, holding *End engagement*; *Withdraw request*, no longer inside a menu; and on a closed entry ***Ask again***. The two that end something open their consequence dialogue as before.
- ***Ask again* (project owner, 22 Dec 2026, task 293): a closed entry offers a new request, where above it was a record with no action.** FR-192 already accepts one after a decline, a revocation, an expiry or an ending. It leads to S-41, where the administrator's address or a code is given again, since the roster holds neither. **It is offered only where that client has no waiting or granted entry**, which the api would refuse. The entry itself stays as it was; the new request is an entry of its own (182/146). *Declined:* a request sent at one press, which would need the api to find the client's administrators; closed entries with no action.

### S-41 — Request access to a client

**Added 6 Oct 2026 (project owner), and an addition to the inventory** — UX-7 makes a new screen an amendment, and the identifier is appended after S-40. UC-198 (FR-192) had no screen; task 116.7 builds this one. **No artboard exists; composed from the shared archetypes (`architecture.md` §12.5.6, 182/168). Specified 6 Oct 2026 (project owner).**

**As task 116.7 built it (3 Dec 2026, project owner; `architecture.md` §12.5.6's task-116 row (2), (8)):** the email way alone — the code is task 119.5's, and its field arrived with it (below) — and with no way back to S-40, which task 118.1 builds: until then S-41 is the firm's Home and its *Clients* entry, so the trail, the arrow and *cancel* arrive with the roster. A staff member and an organization that reports for itself each meet a statement in place of the form.

**As task 119.5 built it (4 Dec 2026):** the two ways are a choice of two above one field — the administrator's address, or the code — and the field follows the choice; a code is read back whatever its case and separators, and the success for a code says the same thing whether or not it was valid, as the address's does.

- **Purpose:** let an advisory firm ask a company for access to report on its behalf — and nothing more: the firm asks, the company grants, and there is no path by which a firm attaches itself (D-15).
- **Primary actors:** AD.
- **Archetype:** **Focus, inside the workspace chrome** — one task, one primary action, a centred column, drawn with the tiers standing as S-39 is. **It inherits Focus's state set** (UX-8) and defines none of its own.
- **Entry points:** S-40's *request access*, and its first-use empty state. An address (UX-4); nothing links to it from elsewhere.
- **Layout and regions:** the heading with its way back — breadcrumb *Client roster / Request access*, an arrow before the title leading up to S-40, and *cancel* to S-40 (6 Oct 2026, navigation decision); then the identification of the client, the statement of what the request does, and the one action.
- **Content and data shown:** how the firm identifies the client — **an Organization Administrator's account email, or a code the client supplied**, single-use and expiring (182/145; the client generates it on S-16) (OQ-26 (3): two ways, one field each; the remaining signal is accepted). **What the request does, stated before it is sent**: the client's Organization Administrators are asked; **a pending request confers no access of any kind** and nothing of the client's is readable until it is granted; the client chooses which of its entities to open, and **opens none until it does** (UC-198, UC-201, FR-195). The client counter of S-40, so the quota is seen before it is met.
- **Controls and actions:** identify the client; **send request** (the one primary action); cancel.
- **States:** inherited from Focus and used here — loading — initial; pending — async (the send); error — recoverable; success. Beyond them:
  - **Success says the same thing for every outcome.** **The answer is identical whether or not anything matched** (182/145, NFR-64), so the sentence states that the details were sent and that any organization they identify has been asked; it does not say that one was found, and does not promise a roster entry. Its next step is S-40 (OQ-26 (4): the name and a decline's date, never the client's reason).
  - **Refusals, each three-part and each leaving the form as it was:** a relationship with that client is already pending or active — 409 `conflict` (182/146); a request made too soon after another to the same client — 429 `rate-limited`, saying when it can be repeated (182/146); **the roster is at its quota** — 409 `entitlement-quota-exceeded`, carrying `limit` and `used`, shown as the entitlement gate in UX-50's order and leading to S-17 (182/149). Both 409s and the 429 bear on the uniform answer, a signal accepted under OQ-26 (3).
  - **Error — permission:** a staff member who reaches the address — 403 `insufficient-role`, naming the firm's Administrator.
- **Validation behaviour:** required-field validation with three-part messages (UX-92, UX-111), an email's format checked on entry; **no inline message ever says an organization was not found** — that would be the oracle the uniform answer exists to deny. Paste and password-manager autofill work (UX-108).
- **Exits:** S-40 — by cancel, the arrow, the trail and the success's next step; S-17 from the quota gate.
- **Use cases:** UC-198.
- **FRs:** FR-192; FR-202 for the quota refusal.
- **Amended 22 Dec 2026 (project owner, task 293): as the design review drew it** (`S-41-client-request`). The way back and the trail are the Back bar's (UX-139). One white card holds the two ways as the Radio group's cards, side by side where they fit; the field that follows the choice; *What happens when you send it* as three steps, each with its icon; and, below a rule, *Send request*, *Cancel* and the client counter at the row's end. *Request access* and *Ask again* on S-40 both lead here.

### S-42 — Consolidated client status board

**Added 6 Oct 2026 (project owner), and an addition to the inventory** — UX-7 makes a new screen an amendment, and the identifier is appended after S-41. UC-206 and UC-207 (FR-200, FR-201) had no screen; tasks 118.3 and 118.4 build this one. **No artboard exists; composed from the shared archetypes (`architecture.md` §12.5.6, 182/168). Specified 6 Oct 2026 (project owner).**

- **Purpose:** answer, on one screen, *which of the firm's clients are behind* — the question the Advisor plan is sold on — without entering twenty-five organizations in turn (UC-206).
- **Primary actors:** AD — the Administrator's alone (182/144, FR-200 AC-8).
- **Archetype:** Index, with an export action. **Not Dashboard:** §4.6 reserves Dashboard for the console and says *never the tenant home*, and this is a tenant screen. The figures are the board's own and it does not draw the completeness meter, which *never* draws a single percentage (§11.5); FR-41 (item 5) names the board as the surface that derives a figure from the roll-up's counts.
- **Entry points:** the advisor organization's workspace navigation (OQ-26 (1): the firm's Home, under its own tier); S-40.
- **Layout and regions:**
  - Index fixed elements — filter, sort, empty state, row action, pagination — a section's own address, so **no trail and no arrow**. *Export* stands at the end of the filter row on the facets' baseline.
  - **One row per open period of each entity a grant covers** *(derived 6 Oct 2026, from S-05's rows being periods only, 182/16)* (OQ-26 (6): entered from the board and S-37 too, landing on the client's S-05; open periods only), grouped under or labelled by its client. **A client whose grant covers no entity appears with a note and no rows** (182/148).
  - **Lists** *(derived 6 Oct 2026)*: facets **client**, **validation state** and **overdue**; text search over **client and entity name**; default sort **soonest due date first, an overdue row first of all**, as S-05's attention list orders (§5, S-05 task 32.4); paging 25 / 50 / 100, 25 the default, in the URL.
- **Content and data shown:** for every **active** client (a pending, revoked, declined, expired or ended one is not on the board, FR-200 AC-5) and each entity its grant covers: the client; the entity; the period; the **due date**; **days remaining** — whole calendar days from today's date to the due date, read in the due date's own timezone, negative when overdue (FR-165's definition, 182/133), the row saying it is overdue as S-05's list does; **completion**, a percentage **derived for display** from the roll-up's counts of resolved, reasoned and outstanding (FR-41; 182/18; OQ-26 (8): resolved and reasoned over all); and the **validation state**, in the roll-up's own three words — *not started*, *in progress*, *ready* (FR-41, item 5). Each date reads in its own zone so that a row from another is not shifted (NFR-34). **Completion and validation are the same roll-up UC-38 computes, read and not recomputed** (task-118.3 row). **No disclosure value from any client appears here.**
- **Controls and actions:** filter; search; sort; page; **export the board** (UC-207); enter the client of a row (OQ-26 (6)).
  - **Export** produces an Excel workbook carrying the board's own columns — client, entity, period, due date, days remaining, completion percentage and validation state as a word — and **no counts, no element names and no finding text** (182/153, FR-201). A test asserts no disclosure value reaches it. Exporting a *client's report* stays S-11's, inside that client's context.
- **States:** empty — first use (no active client yet: teaches that the board fills as clients grant access, and leads to S-40 and S-41); empty — filtered; loading — initial; loading — refresh; **partial** — a client's read failed while the others resolved: the screen names the client that is missing and offers retry for it alone (§8.1; the board is assembled by one scoped query per client, so one can fail alone, D-15); error — recoverable; error — permission (a staff member who reaches the address, 403 `insufficient-role`); **entitlement gate** where the plan lacks the *board access* key, and again for *board export* alone (FR-202; UX-50: limit, allowance, consumption, way forward, to S-17); **pending** while the export is written — *amended 3 Dec 2026 (project owner, task 118; `architecture.md` §12.5.6's task-118 row (4)): the export is one synchronous request answering the workbook, not a job, so this is the request's pending state and the file arrives as the download*; success (the export ready).
- **Validation behaviour:** none of its own. **No query backing the board selects across organizations, and none runs under a privilege that bypasses row-level isolation** (D-15, FR-200 AC-2, AC-3) — a property of how it is read, stated here because the screen's partial state is its visible consequence.
- **Exits:** the client's S-05, on entering (OQ-26 (6)); S-40; S-17 from either gate.
- **Use cases:** UC-206, UC-207.
- **FRs:** FR-200, FR-201; FR-202 for the two board keys.
- **Amended 22 Dec 2026 (project owner, task 293): as the design review drew it** (`S-42-client-board`). The search, the three facets and *Export to Excel* with its icon stand on one row above the list card. A period and a due date each keep to one line. The validation state is a pill, by meaning: grey *not started*, amber *in progress*, green *ready*. A period nothing has checked says *Not checked yet* in grey, in place of a completion.
- **Completion has a thin bar beside its percentage (project owner, 22 Dec 2026, task 293).** The bar repeats the percentage the row already states, and S-47 draws the same one. **It is not the completeness meter**, which still never draws a single percentage (§11.5): that part counts resolved, reasoned and outstanding for one report, and this one compares clients down a column. *Declined:* the percentage alone.

**Nothing else needs a screen of its own.** The firm's staff and their client scope are S-16's; the client's grant, decline, revoke, change and access code are S-16's; the firm's plan and invoices are S-17's and S-22's; the Advisor plan is A-09's; entering a client is the organization switcher's and S-40's. The request form is a screen rather than a dialogue because the owner listed it as one; its anatomy is S-16's invitation dialogue.

### S-43 — Accept the terms

**Added 23 Oct 2026 (project owner, task 195), and an addition to the inventory** — UX-7 makes a new screen an
amendment, and the identifier is appended after S-42. `architecture.md` §12.5.6's task-195 row carries the decisions
behind it. **No artboard exists; composed from the shared archetype** — S-36's Focus card, one primary action, and S-01's
acceptance checkbox.

- **Purpose:** record an account's acceptance of the terms of service and the privacy notice in force before it can do
  anything else, where its registration did not record one — an account created before acceptance was recorded, one
  registered through Google or Microsoft — or where a release has since replaced a version it accepted (FR-205
  behaviour 8).
- **Primary actors:** CA.
- **Archetype:** Focus.
- **Entry points:** §4.3's branch, whenever the signed-in account owes an acceptance — after sign-in, after S-36, and
  after a provider sign-in; and any signed-in address, when the api refuses a request for that reason, the address
  asked for riding along as `?return=`. No navigation reaches it; arriving is always a consequence.
- **Layout and regions:** single column, centred, one primary action (the Focus fixed elements).
- **Content and data shown:** the documents owed — the terms of service, the privacy notice, or both — each named as a
  link to S-30, opening in a new tab and saying so, with the version in force and the day it applies from; whether the account is accepting a document for
  the first time or a newer version of one it had accepted; the account's address, as *signed in as*; and what declining
  means — the account stays as it is and reaches nothing until it accepts, and closing it is a request to the
  data-protection contact the privacy notice names (FR-207).
- **Controls and actions:** the acceptance checkbox, naming the documents owed, and *Continue*; sign out.
- **States:** loading — initial; pending — async (the acceptance's submission); error — recoverable (the checkbox
  unticked; **the documents changed while the page was open**, whose way out is reloading, which shows the versions in
  force); error — the acceptance cannot be read (whose way out is signing out and in again); success (nothing owed — the
  reader is sent on, which is also the answer to arriving with nothing owed).
- **Validation behaviour:** the checkbox is required, inline and in the summary (UX-111). The versions recorded are the
  ones the page displayed, and the api refuses one the release has since replaced. Nothing else is reachable while an
  acceptance is owed: the api refuses it, and every signed-in address that asks the api sends it here.
- **Exits:** `?return=`, or the branch (S-04, S-05, S-35, S-37); S-01 on signing out.
- **Use cases:** UC-01, UC-02.
- **FRs:** FR-205. *(What declining leads to, a data-subject request, the screen names and does not serve.)*
- **Amended 21 Dec 2026 (project owner, task 287): §4.6's one-card layout, now drawn** (`S-43-accept-terms`): the documents, the checkbox, *Continue* and what declining means, all in one card; the account's address and *Sign out* beneath it.

### 5.1b Public tier screens

`S-29 … S-34` are the unauthenticated surface — `architecture.md` §15.4's ninth step, `design/IMPLEMENTATION_PLAN.md` Phase 10, and the `(public)` route group in `apps/web`. Two properties hold across all six and are stated once here rather than per screen. They are the **only** screens `architecture.md` §14.2 permits the framework to cache, because they are the only tenant-independent ones. And they carry no session: nothing on them may read or imply an active organization, which is what keeps `web-public-is-a-leaf` — the CI rule forbidding `features/public` from importing an authenticated feature — enforceable rather than aspirational. **Amended 30 Oct 2026** (project owner, task 77; `architecture.md` §12.5.6's task-77 row (10)): **S-32 … S-34's chrome follows the session and their content does not** — their layout reads the session only to draw the global tier for a signed-in reader and the public band for a visitor, as S-32's one-screen rule asks, and S-34's route hands the form what a signed-in reader is not asked; nothing under `features/public` reads a session.

S-29, S-30 and S-33 are long-form reading surfaces, for which the nine authenticated archetypes had no template; escalated as **OQ-17** and closed the same day (24 Aug 2026) with the tenth, **Content**, drawn from the delivered prototypes. `S-31` and `S-34` are Focus, `S-32` is Index.

### S-29 — Marketing home

- **Purpose:** let a prospective customer decide whether the platform produces the report they need, before spending an email address on it.
- **Primary actors:** VI.
- **Archetype:** Content.
- **Entry points:** direct arrival at the platform's public address; a search result; the brand mark from any public screen.
- **Layout and regions:** **redrawn 24 Dec 2026** (project owner, task 305, on a private canvas; it replaces the prototype's deep pine hero and its interface fragments). Eight bands, edge to edge, at UX-73's three frames, under a bar that stays in view: the opening, with the leaf standing between a stack of bills and the report they become — **and on a phone a drawing of its own** (task 306): one bill, the report large enough to read, the leaf in front of them, trees on a hill behind, a larger title and the way in the width of the column; *Try a question*; the four steps; the eleven topics on four shelves; the two files; who sees the answers; four quick answers; and the closing. Trees stand behind three of them, and the leaf always on the ground. **On a phone the steps and the topics are each a carousel**, swiped or chosen by named dots; **only the steps play by themselves**, once round while in view, with a control that pauses them and never again once the reader has swiped or chosen.
- **What it departs from, on the authority of that approval, and nowhere else.** *UX-88:* the pictures arrive as the page is scrolled, the leaf hops when an answer or a slide changes, and durations outside the four are used; nothing is said by motion alone, and `prefers-reduced-motion` draws every picture finished and stops the steps playing. *UX-82:* titles are larger than `display`. *UX-80:* **the page is light for every reader**, a device that prefers dark included, its pictures being drawn for light ground; its own grounds are tokens (`--marketing-*`), measured against §10.2 as every other pairing is. *UX-86:* the report's paper casts a flat, hard-edged shadow, a drawing's and no level of elevation.
- **Content and data shown:** what the platform produces and for whom; the eleven Basic sections named, **by short plain names of this page's own** since 24 Dec 2026, no longer the exported report's; how the work is sequenced; what it costs per company per reporting year; what is asked before signing up; where the answers sit and who can see them. **It says *ESG reporting* and never *VSME*** (project owner, 24 Dec 2026); the standard is named once, in words, under the question that asks. **The figures are an example and the page says so**: *Try a question* works its emissions out with the factor the platform ships, fixed in the page, so a factor published later on A-05 does not change it. **The pricing section presents FR-61 plan presentation copy**, which `task.md` task 76 serves and task 53 populates — until both exist the home ships without the pricing section and writes no price into the page. **Amended 5 Oct 2026** (project owner, task 182, 182/118, 182/119, 182/120): it is the same page for a signed-in member, and each locale's page declares a canonical address pointing at itself with `hreflang` alternates for all three, Romanian as `x-default`.
- **Controls and actions:** register; sign in; language choice; routes to the help centre and the legal set; and since 24 Dec 2026 two links to sections of the page, and *Try a question*, which answers in the page and sends nothing. Below 640 px the bar keeps the brand, Sign in and the menu that holds the rest (UX-76, UX-109).
- **States:** ready; error — system (the content read path unavailable, which must degrade to the page without its pricing section rather than to an error page, since the page's job is reachable without it).
- **Validation behaviour:** none of its own.
- **Exits:** S-01 for register or sign in; S-32; S-30.
- **Use cases:** UC-177.
- **FRs:** FR-204.

### S-30 — Legal documents (terms · privacy · cookies)

- **Purpose:** state what is being agreed to and how personal data is handled, before either is agreed to.
- **Primary actors:** VI, and every authenticated actor through the footer.
- **Archetype:** Content.
- **Entry points:** the `SiteFooter` legal links, present on every screen that renders it; S-29; a link from the registration screen.
- **Layout and regions:** one shared layout treating the three documents as a set — a tab strip across them, a plain-language summary above the formal text of each. Reading measure, not the workspace grid. **The cookie policy's table keeps its four columns at every width** (task 75, 9 Oct 2026), as a table does at `compact` (UX-77; `DataTable`'s card): at a phone's frame they fit with every word whole, and where one word outgrows its column — 320px in Russian on a browser with no Russian hyphenation, UX-103's frame — the table's card scrolls sideways inside itself and is then a region a keyboard can reach. The page never scrolls sideways, and no column is dropped (UX-76).
- **Content and data shown:** terms of service; privacy notice; cookie policy. **Where the text lives: in the release** (project owner, 5 Oct 2026, task 182, 182/116). FR-61 as narrowed by `architecture.md` OQ-43 names help-centre articles and plan presentation copy and *not* legal documents, so a terms change is a release, like the wording of messages. It carries a version and an effective date that the release supplies, and this screen displays both.
- **Who writes the text** (project owner, 9 and 13 Oct 2026, task 75; `architecture.md` §12.5.6's task-75 row (6) … (9)): drafted in the repository, each locale on its own (NFR-23), not from the prototype, whose text is structure only; counsel's approval is a release-checklist item before task 48. The cookie policy's factual sections — every cookie by purpose and how long it lasts, what is not set, the storage that is not a cookie — are drawn from task 75.2's inventory. **The controller block** — registered name, IDNO, registered address, data-protection contact — is read from the store, where A-21 edits it; with none readable in force the terms and the privacy notice answer *not yet available*. **Each of the three shows its version and effective date in the archetype's standing line**, from a committed registry (since task 195, `packages/i18n/src/legal-standing.ts`), and while a document is provisional a notice above the summary says so. **Since 30 Oct 2026** (project owner, task 226) counsel has checked the three documents, so none carries the notice; version 1.0 keeps its effective date, 13 Oct 2026.
- **Controls and actions:** move between the documents; reach the cookie choice (S-31) — the cookie policy states the reader's current answer, with its date, and opens S-31's settings (task 223, OQ-27).
- **Open:** — **closed 5 Oct 2026 by OQ-18** (project owner, task 182, 182/121): the set holds three documents, as every normative source says; the prototype's tab strip draws five, adding a data processing agreement and a sub-processor list.
- **States:** ready; error — system.
- **Validation behaviour:** none of its own.
- **Exits:** S-31; back to the entry point.
- **Use cases:** UC-178.
- **FRs:** FR-205. NFR-5 remains the obligation this screen discharges. **Also** FR-204, FR-206 — their blocks name this screen.

### S-31 — Cookie choice

- **Purpose:** tell the reader what is set before they go on, and record that they were told.
- **Primary actors:** VI — and any reader of the tenant site, signed in or not.
- **Archetype:** Focus.
- **Entry points:** **amended 23 Oct 2026 (project owner, task 223, OQ-27): a banner on the first visit to any screen of the tenant site, and on the first visit after the cookie policy changes**, until it is answered; afterwards *Cookie settings* in every footer opens its panel, and so does the cookie policy of S-30, which states the current answer. ** The operator console shows none (OQ-27).
- **Layout and regions:** a banner fixed at the foot of the viewport that blocks nothing — the page reserves its height, so nothing sits beneath it and a reader who has not answered can still read everything, the privacy notice included — and a settings panel, the inventory's dialogue, opened from it. **On a phone, either way up, the banner is one sentence, the policy's link and the two actions side by side, under 15% of a 390 × 844 screen** (24 Dec 2026, project owner, task 307); its title names it without being drawn.
- **Content and data shown:** the banner: that the site sets only the cookies it needs, and a link to the cookie policy; and where there is room, what they do for the reader and that nothing is optional. The panel: one category, *Necessary*, always on, naming the cookies it holds, and a statement that nothing else is set. The cookie policy keeps the full list (S-30).
- **Controls and actions:** *I understand* records the answer and closes the banner; *Cookie settings* opens the panel, whose *Save* records the same answer and whose close control leaves it unanswered. **No decline** — nothing optional is set, so a decline would set exactly what an acceptance sets (OQ-27).
- **States:** unanswered (the banner shown); answered (no banner); panel open; saving; error — system (the answer could not be recorded: the banner stays, says so, and can be answered again).
- **Validation behaviour:** the disclosure is a factual claim about shipped code, so it is verified against the build rather than authored as copy.
- **Exits:** back to the screen the reader was on; S-30.
- **Use cases:** UC-179.
- **FRs:** FR-206. **Also** FR-205 — their blocks name this screen.
- **Open:** — **Closed 23 Oct 2026 by OQ-27** (project owner): shown and recorded, though nothing optional is set.

### S-32 — Help centre

- **Purpose:** get the reader to the one piece of guidance their task needs, whether or not they have an account.
- **Primary actors:** VI, CA.
- **Archetype:** Index.
- **Entry points:** the help affordance, which **UX-109** requires to sit in the same place on every screen; S-29; a deep link.
- **Layout and regions:** Index fixed elements — filter, empty state, row action. The signed-in and signed-out variants are **one screen with a session-dependent shell**, not two screens: the content is identical and only the surrounding chrome differs, which is the same relationship S-01 holds across its three artboards. **Amended 31 Oct 2026** (project owner, task 227; `architecture.md` §12.5.6's task-227 row (1)): **artboards 01 and 02 of `EasyESG Help Centre.dc.html` govern** (OQ-10). For a signed-in reader, an opening band — *How can we help, <name>?*, the lede, the help's language (row (2)) and the search across the main column, with *Others searched for* beneath it (task 232) — then two columns: in the main one, *Because you have a draft open* (235), *Saved* (235), the topics as cards, each with its summary, two of its articles and a count, and *Asked most this month* (230); in the right-hand one, *Ask a person* with *Write to support* and the hours (228), *Grant temporary access* (238), the platform's status (233), downloads (234) and *Nothing here answered it?* (232). For a visitor, the public band runs into a dark opening holding the search, and the right-hand column is the account card, *Ask us directly* with support's address (row (4)), downloads and *Nothing here answered it?*; *Asked before signing up* — the first-report topic's articles, each title the question and its summary the answer (row (3)) — leads the main column. The topic and the words that narrow the library stay in the address (UX-4): a card opens its topic, the search its words. At 834 and 390 the right-hand column follows the main one.
- **Content and data shown:** articles grouped by what the reader is doing; the most-read set; the full library. Every article names the module it belongs to. **Amended 30 Oct 2026** (task 76; `architecture.md` §12.5.6's task-76 row (2), (8)): the groups are help topics, FR-61 content with a title and a summary in each locale, read with the articles from `/content/help`; the most-read set needs a count of readings, which nothing records yet. **Amended 1 Dec 2026** (project owner, task 230; `architecture.md` §12.5.6's task-230 row): readings are counted — S-33 posts one once it has loaded in a browser — and a signed-in reader's *Asked most this month*, beneath the topic cards, is the five articles in force read most over the last 30 days, each with its module, its day and its reading time; none read, the block is left out, and a visitor's artboard draws none. **Amended 1 Dec 2026** (project owner, task 233; `architecture.md` §12.5.6's task-233 row): a signed-in reader's right-hand column reports *Platform status* after *Ask a person* — the state an operator published on A-24 as its headline, its colour beside the word; when it was published, the time today or the day, where the artboard says *Checked*; planned maintenance in Chișinău time until it ends; and the operator's message, in Romanian where the reader's language was not written. None readable, the card is left out; a visitor's artboard draws none. **Amended 2 Dec 2026** (project owner, task 234; `architecture.md` §12.5.6's task-234 row): both readers' right-hand column offers three files to save — the data collection checklist, VSME in one page and the energy worksheet, in that order — each in the help's language, its title in it and marked where it differs from the page's: *Take away with you* after *Platform status* for a signed-in reader, each PDF with its pages, and *Free to download* after *Ask us directly* for a visitor, the format alone. Each row is a link that saves the file; none readable, the card is left out.
- **Controls and actions:** open an article; narrow the library by its filter and search (§4.7); write to support (S-34); for a signed-in reader, return into the product. **Amended 2 Dec 2026** (project owner, task 235; `architecture.md` §12.5.6's task-235 row): every help link carries the screen it was opened from; for a signed-in reader, above the topic cards, *Because you have a draft open* — the report the origin names or the open one changed last, its module as S-07 names it, the entity and the year, *Back to* it and at most three of the module's articles in the library's order — and *Saved*, every article the account saved that is in force, newest first, each left out where it has nothing to show. **Since task 238** (project owner, 2 Dec 2026; `architecture.md` §12.5.6's task-238 row (5)): *Let support see your screen* — read-only, 24 hours, every screen support opens recorded and listed on *Users & access* — and *Grant temporary access*, which opens S-34 with support access on, are offered to an Organization Administrator alone; another member's column omits the block.
- **States:** loading; ready; empty — the empty state teaches, per the Index archetype; error — system.
- **Amended 21 Dec 2026 (task 287):** *Send* on the card *Nothing here answered it?* is the card's width, signed in, signed out and in the search results.
- **Validation behaviour:** none of its own.
- **Exits:** S-33; S-34; back into the product for a signed-in reader.
- **Use cases:** UC-180.
- **FRs:** FR-61. **Also** FR-204 — their blocks name this screen.

### S-33 — Help article

- **Purpose:** answer one question in the reader's own terms.
- **Primary actors:** VI, CA.
- **Archetype:** Content.
- **Entry points:** S-32; a deep link; a contextual help affordance from the screen the article is about.
- **Layout and regions:** reading measure, with the module the article belongs to named at the top. **Amended 31 Oct 2026** (project owner, task 227; `architecture.md` §12.5.6's task-227 row (1)): **artboard 03 governs** (OQ-10). A bar beneath the chrome carries the trail *Help centre / <topic> / <article>*, the help's language and *Save as PDF* (229). At 1440, three columns: *On this page* and *Applies to* (229) at the left; the article as a card at reading measure — its module, its title, a line with its reading time and day (229), the summary as *the short answer*, its sections, a disclosed one as a row the reader opens (UX-17), and *Did this answer your question?* (231); at the right, *Apply this to your report* for a signed-in reader (235) or the account card for a visitor, *Read next*, and a card leading to S-34. Below the widest frame the contents lead the article, so *On this page* stays ahead of what it lists, and the right-hand column follows it.
- **Content and data shown:** the article in the active locale, from the FR-61 store's published entries. A locale fallback is reported (FR-64), which reaches FR-61 content because catalogue gaps fail the build instead. **Amended 30 Oct 2026** (task 76; `architecture.md` §12.5.6's task-76 row (2), (4)): an article is a title, a summary, its module and ordered sections — each a heading, a body in a small Markdown subset and whether it is disclosed (UX-17) — with the articles it names to read next; *On this page* is the sections' headings. A fallen-back article carries the language its text is in, which the page marks on it (WCAG 2.2 3.1.2) without decoration (UX-97). **Amended 1 Dec 2026** (project owner, task 229; `architecture.md` §12.5.6's task-229 row): *Applies to* lists the standard's modules the article names, by code and by the name the exported report gives each, the fields it is about as the api labels them, and the taxonomy version it was written for — the module line as written where it names no module; the meta line is its reading time and the day its revision was published, in Chișinău; a disclosed row carries its one-line summary beneath its heading; a body may hold a table, a quotation and a warning, the warning named by its word as well as its colour (UX-102); *Read next* gives each article's module and reading time, as S-32's rows give theirs with its day.
- **Controls and actions:** return to the help centre; contact support; follow the article into the product where it names a screen; *Save as PDF*, the browser's print, which prints the article alone with every disclosed section open (task 229). **Amended 2 Dec 2026** (project owner, task 235; `architecture.md` §12.5.6's task-235 row): for a signed-in reader, the right-hand column leads with *Apply this to your report* — the draft as S-32 names it, the first of the article's fields it leaves unanswered (otherwise the first), and *Open that field in <module>* to the field's address — left out where there is no draft, the article names no field or the report presents none; and *Save this article for later*, on that card or on its own, which saves to the account and is undone in place.
- **States:** loading; ready; error — not found (an unpublished or withdrawn article has no address, since `config.entry_schedule` holds only what is in force); error — system.
- **Validation behaviour:** none of its own.
- **Exits:** S-32; S-34; the screen the article is about.
- **Use cases:** UC-181.
- **FRs:** FR-61, FR-64.

### S-34 — Write to support

- **Purpose:** reach a person when the published guidance does not answer the question.
- **Primary actors:** VI, CA.
- **Archetype:** Focus.
- **Entry points:** S-32; S-33.
- **Layout and regions:** Focus fixed elements — single column, one primary action. **Amended 31 Oct 2026** (project owner, task 227; `architecture.md` §12.5.6's task-227 row (1)): **artboard 04 governs** (OQ-10), which draws a right-hand column beside the form — the one primary action is unchanged. A bar beneath the chrome carries the trail *Help centre / Write to support* and, for a signed-in reader, *Your earlier requests* (239). The form is a card: its heading and lede; the topic as six choices; the report and section (236) and the reply language on one row; the question, with *While you write* (236) beside it and attachments beneath (237); support access (238) and what travels with the request; and a foot naming where it is sent (row (4)) beside *Send to support*. At the right, *When you will hear back* (228, 239), *Your earlier requests* (239) and *Urgent and about a deadline?*. At 834 and 390 the right-hand column follows the form.
- **Content and data shown:** what to say, and what the reader will get back. For a signed-in reader, what the platform already knows and will not re-request (**UX-109**, Redundant Entry). **Settled 30 Oct 2026** (project owner, task 77; `architecture.md` §12.5.6's task-77 row (1), (3)): a topic of six, the question and the language to reply in; a visitor also gives a name and an address, and a signed-in reader is shown the account's name and address and the active organization's name, which travel with the request. That a person replies from support's mailbox, quoting the reference, is said before sending. **Since task 69.5** (project owner, 30 Nov 2026; `architecture.md` §12.5.6's task-69 row (3)) a signed-in reader may also say which module the question is about, B1 … B11 or C1 … C9, optional and *not about a particular module* first, each named as S-07 names it — the first part of task 236's *a section*; a visitor is not asked. **Amended 2 Dec 2026** (project owner, task 236; `architecture.md` §12.5.6's task-236 row): **a member may name a report** — optional, *Not about a particular report* first, preselected with the report the help was opened from or the open report changed last — and **the section is that module**, offered once a report is chosen and narrowed to the modules its scope asks. *Sent with your message* sets out what travels: the organization, the account's name and role, the address, and with a report the taxonomy version it pins and its factor set, then the interface's language and the browser — a visitor sees the last two. *While you write* sits beside the question and offers at most two articles sharing its words once it holds ten. *Save as draft* keeps the question in the browser, which the form also does as it is written; a sent request clears it. The foot says the request goes to support's mailbox **and to the sender's inbox**, and that replying to that email continues the request.
- **What support has done (2 Dec 2026, project owner, task 239; `architecture.md` §12.5.6's task-239 row (3), (4), (6))**: *When you will hear back* leads with the median reply time — the working hours from sending to support's first *answered* mark, over Chișinău's last 30 days on the channel's calendar, as hours and minutes beside *median, last 30 days* — for every reader, and only once five requests were answered in the window. A signed-in reader who has sent any is shown *Your earlier requests* beneath it: each request's first line, cut at 80 characters, its status as a word with its colour beside it — with support, answered, closed — and when support last changed it, a time today or yesterday and a day before that; newest first, at most 50, with the total said where there are more. The bar's *Your earlier requests (n)* leads to it. A visitor sees the median alone. The artboard's plan line is task 240's.
- **Controls and actions:** send the request; save it as a draft (task 236); open an article *While you write* offers. **Amended 2 Dec 2026** (project owner, task 237; `architecture.md` §12.5.6's task-237 row): a member attaches files beneath the question — *Attach a file*, a secondary button opening the system's chooser, beside the line *Screenshots and files help. PDF, images or spreadsheets, up to 20 MB.*, as artboard 04 draws them — and each chosen file is a row naming it and its size, with *remove*. At most five, 20 MB together, of the eight kinds the api admits: a file past either bound, or of another kind, is named at the control and not added. Files are not kept in the draft, which holds text alone. A visitor is offered no attachment.
- **States:** ready; ready — a draft restored, the fields as they were left; loading — submitting; error — recoverable; ready — sent, showing the reference the reader can quote and that a copy is on its way to their inbox. **Since task 237**, a request sent with files also says they are being checked for malware before support receives them. **Since task 238**, a request sent with access says support may read the report until when.
- **Support access (2 Dec 2026, project owner, task 238; `architecture.md` §12.5.6's task-238 row (5))**: for an Organization Administrator, a switch beneath the question as artboard 04 draws it — *Let support open this report, read-only, for 24 hours*, with the line naming the report and that every screen support opens is recorded and listed on *Users & access*, where access can be ended sooner — off unless the reader came by S-32's *Grant temporary access* (`?access=1`), and unavailable until a report is chosen. Another member, and a visitor, are not offered it. It is not kept in the draft.
- **Validation behaviour:** the reference shown on success is a reference the reader is expected to cite, which the user-facing-text rule permits explicitly — it is not internal jargon.
- **Exits:** back to S-32.
- **Use cases:** UC-182.
- **FRs:** FR-212. **Also** FR-207 — a data-subject request arrives by this screen (added 30 Oct 2026, task 77).
- **The channel — decided 30 Oct 2026** (project owner, task 77.1; `architecture.md` §12.5.6's task-77 row (1)): a form posting to the API, which records the request, gives it its reference and delivers it to the support address through the outbox. UC-85's precondition that "a support request exists with a ticket reference" now has its source, and a support-access request must cite one (FR-78).

### S-44 — Monitored-client roster

**Added 17 Nov 2026 (project owner), and an addition to the inventory** — UX-7 makes a new screen an amendment, and the identifier is appended after S-43. UC-218 … UC-220 (FR-216, FR-217) had no screen; task 245.3 builds this one. **No artboard existed until task 293 (OQ-28); composed from the shared archetypes as S-40 is, on the Index skeleton.** What follows states the screen's job and its edges and nothing of its appearance.

- **Purpose:** show a monitoring organization every client it has added or been granted — where each stands and until when — and be where it adds a client, or ends a relationship.
- **Primary actors:** MO — the Administrator, who sees every client; an officer sees the clients assigned to them (FR-214).
- **Archetype:** Index.
- **Content and data shown:** every client in the six relationship states of S-40 (FR-216), the end date where one was set, and for a pending request to a company not yet registered, that it has not registered. No plan is shown, since no monitoring plan exists (`use_cases.md` §7.1).
- **Controls and actions:** add a client (to S-45); end a relationship or withdraw a request (UC-220); open a client's report (UC-230); filter, search, sort, page. Ending is a consequence dialogue (UX-70) naming what follows: officer sessions inside end at their next action, the monitor's figures for the client are removed, and the client's Administrators are told.
- **Exits:** S-45; the client's report (FR-225); S-47.
- **Built 7 Dec 2026 (task 245.3; OQ-28 for this screen, `architecture.md` §12.5.6's task-245 row (9))** as S-40 is: the Index skeleton over the api's order, a state facet, *add a client* for the Administrator, and per row the state, the end date, *not registered* for a waiting request, and a ⋯ with *end relationship* or *withdraw request* behind its consequence dialogue, the Administrator's alone. Opening a client's report is 248's, and the requests column is 247's. The monitor's sections are *Clients · Organization · Users*, and its Home leads here.
- **Use cases:** UC-219, UC-220.
- **FRs:** FR-216, FR-217.
- **Amended 22 Dec 2026 (project owner, task 293): as the design review drew it** (`S-44-monitor-clients`). The search, the state facet and *Add a client* stand on one row above the list card; the state is a pill, coloured as S-40's. The Administrator's rows end in a ⋯: *End relationship* on a granted one, *Withdraw request* on a waiting one, ***Ask again*** on a closed one. *Ask again* leads to S-45 with the company's name filled in and the administrator's address to type, on S-40's terms and for its reason: only where that company has no waiting or granted entry. A closed entry beside a live one has no menu, and keeps its place in the column.

### S-45 — Add a client

**Added 17 Nov 2026 (project owner), and an addition to the inventory**, appended after S-44. UC-218 (FR-215) had no screen; task 245.3 builds this one. **No artboard existed until task 293 (OQ-28); composed from the shared archetypes as S-41 is, a Focus screen inside the workspace chrome.**

- **Purpose:** let a monitoring organization ask a company to let it follow its reporting — and nothing more: the monitor asks, the company grants (D-17).
- **Primary actors:** MO.
- **Archetype:** Focus, inside the workspace chrome.
- **Content and data shown:** the company's organization name as easyESG holds it and an Organization Administrator's email *(amended 7 Dec 2026, task 245: the IDNO no longer identifies; `functional_requirements.md` OQ-15, closed)*; what the request does, stated before it is sent — a pending request confers no access and nothing is shared until the client's Administrator grants; and, for a company not on the platform, that the email invites it to register and the request waits. **The answer says which happened**: the request reached the company, or the company was invited and the request waits (`architecture.md` §12.5.6's task-245 row (5)). **Built 7 Dec 2026 (task 245.3)** as S-41 is: the Focus column, the two fields, the statement, *send request* and *cancel* to S-44; an officer meets a statement in the form's place, since adding a client is the Administrator's (row (7)).
- **Controls and actions:** identify the client; send the request; cancel to S-44.
- **Exits:** S-44.
- **Use cases:** UC-218.
- **FRs:** FR-215.
- **Amended 22 Dec 2026 (project owner, task 293): as the design review drew it** (`S-45-monitor-add`), which is S-41's shape: the Back bar, one white card, the two fields, what sending does as three steps, and a rule above *Send request* and *Cancel*. **Reached from S-44's *Ask again*, the company's name is filled in** and may be changed; the address names the closed entry (`?again=<entry>`) and never the company, and an entry the reader's roster does not hold fills nothing in.

### S-46 — Report requests

**Added 17 Nov 2026 (project owner), and an addition to the inventory**, appended after S-45. UC-225 and UC-226 (FR-221) had no screen; task 247.2 builds this one. **No artboard existed until task 293 (OQ-28); composed from the shared archetypes.**

- **Purpose:** let a monitoring organization state what it needs of one client or many — year, scope, due date — and change or withdraw it.
- **Primary actors:** MO.
- **Archetype:** Index, with a form to ask.
- **Content and data shown:** each request with its client, year, scope (Basic or Comprehensive), due date in Chișinău, and whether the client has named a report — *awaiting answer*, or *report named* with the day it was (`functional_requirements.md` OQ-12, closed 7 Dec 2026).
- **Composed 7 Dec 2026 (project owner, task 247.2; OQ-28 for this screen; `architecture.md` §12.5.6's task-247 row (4)):** the Index skeleton S-44 is, reached by a section *Requests* after *Clients*. *Ask for a report…* opens a dialogue choosing one client or many among the active ones the reader follows, the year, the scope and the due date, refused before today beside the field; *Change…* is the same dialogue over one request; *Withdraw…* is the consequence dialogue. Each is addressable (`?panel=ask|change|withdraw&request=…`, UX-4). A request withdrawn, or whose relationship has left active, is not listed. States: empty — no request yet, with *Ask for a report…*, or no active client to ask, with the way to S-45; loading; failed.
- **Controls and actions:** select one client or many and ask; change; withdraw (a consequence dialogue naming that the monitor's figures for it are removed); filter, search, sort, page.
- **Exits:** S-44; S-47.
- **Use cases:** UC-225, UC-226.
- **FRs:** FR-221.
- **Amended 22 Dec 2026 (project owner, task 293): as the design review drew it** (`S-46-monitor-requests`). The search, the answer facet and *Ask for a report…* stand on one row above the list card. The answer is a pill, blue while the company has yet to answer and green once it has chosen a report, the day beneath it. Every row ends in its ⋯.

### S-47 — Portfolio progress board

**Added 17 Nov 2026 (project owner), and an addition to the inventory**, appended after S-46. UC-228, UC-232 and UC-233 (FR-223, FR-227, FR-228) had no screen; task 250.1 builds this one. **No artboard existed until task 293 (OQ-28); composed from the shared archetypes, as S-42 is.**

- **Purpose:** answer, on one screen, which clients have not started, are in progress, have filed or are overdue against what the monitor asked.
- **Primary actors:** MO — the Administrator sees all; an officer sees their assigned clients.
- **Archetype:** Index, with export and reminder actions. Not Dashboard, as S-42 (§4.6).
- **Content and data shown:** per request, its state — not started, in progress with its completion percentage, filed, overdue — and the portfolio's counts of each; every figure saying whether it is from a draft or a filed report. The completion percentage and the filed mark are read from the progress row the shared copy holds for each named report (`architecture.md` OQ-63, closed 17 Nov 2026).
- **Controls and actions:** filter, search, sort, page; export the board to Excel (FR-227); select late clients and send a reminder (FR-228); open a client's report (FR-225).
- **Exits:** S-44; S-46; S-48; the client's report.
- **Composed 8 Dec 2026 (project owner, task 250.1; OQ-28 for this screen; `architecture.md` §12.5.6's task-250 row (1), (2), (9)):** the Index skeleton S-46 is, reached by a section *Progress* after *Requests*. Above the list, the counts of each state over the rows the reader sees; per row the client, the year and scope asked, the due date, the state as one of five words, and beside *in progress*, *filed* and *overdue* where one exists the completion percentage marked *from a draft* or *from a filed report*; per row *Open the report* where one is named. *Export to Excel* writes every row the reader may see, whatever the state facet and the search hold — those two are the screen's, applied in the browser over the api's whole board, and the counts above the list count every row too. The reminder is task 251.2's. States: empty — no open request, with the way to S-46; loading; failed.
- **The reminder, 8 Dec 2026 (task 251.2; `architecture.md` §12.5.6's task-251 row (4)) — composed as S-46's ask is, an assumption this screen's artboard will settle (OQ-28):** for every member — the Administrator over every client, an officer over their assigned clients (OQ-17) — *Send a reminder* at the filter row's end, shown while a row can be reminded; a dialogue the address names (`?panel=remind`) ticks among the rows the api marks remindable — overdue, not reminded in the last 24 hours — each with its year and due date, and takes an optional note of up to 500 characters, counted at the field; the outcome is reported above the list, and each reminded row says beneath its state when it was last reminded. A refusal is said inside the dialogue and nothing is sent.
- **Use cases:** UC-228, UC-232, UC-233.
- **FRs:** FR-223, FR-227, FR-228.
- **Amended 22 Dec 2026 (project owner, task 293): as the design review drew it** (`S-47-monitor-progress`). The five counts are figure tiles in their states' colours, the same as the table's pills: blue *awaiting an answer*, grey *not started*, amber *in progress*, green *filed*, red *overdue*, each at nought too. The link to S-48 stands beside the title. Completion is S-42's thin bar and percentage, with *from a draft* or *from a filed report* beneath, or *Not yet known* in grey. *Send a reminder*, which the board does not draw, keeps its place beside *Export to Excel*.
- ***Open the report* is on every row, disabled where there is none to open (project owner, 22 Dec 2026, task 293)**, where above it was absent. The row says why beneath its state, in words a reader need not press to find: the company has not chosen a report yet. It is S-06's rule for a report that cannot be deleted. *Declined:* the control absent.

### S-48 — Combined figures

**Added 17 Nov 2026 (project owner), and an addition to the inventory**, appended after S-47. UC-229 and UC-232 (FR-224, FR-227) had no screen; task 250.2 builds this one. **No artboard existed until task 293 (OQ-28); composed from the shared archetypes.**

- **Purpose:** show each client's figures side by side and added up, live, with drafts included.
- **Primary actors:** MO — the Administrator sees all; an officer sees their assigned clients.
- **Archetype:** Index, as a table with totals.
- **Content and data shown:** a row per client and a column per figure; every numeric figure of the standard is available, and the defaults are Scope 1 emissions, Scope 2 emissions, energy, water, waste, headcount and accidents — **a recorded assumption** from conversations with prospective banks, to be revisited when a bank confirms (`functional_requirements.md` OQ-11). Each figure says whether it is from a draft or a filed report; the totals say how many clients they cover and how much comes from drafts. The figures are read from rows that belong to the monitor's own tenant (D-18).
- **Controls and actions:** add or remove a column; sort; filter; export to Excel (FR-227); open a client's report (FR-225).
- **Exits:** S-47; the client's report.
- **Composed 8 Dec 2026 (project owner, task 250.2; OQ-28 for this screen; `architecture.md` §12.5.6's task-250 row (1), (3) … (9)):** the Index skeleton S-46 is, reached by a section *Figures* after *Progress*, as a table: a row per named request of the year the filter holds — the latest by default, so one row per client —, the client, whether its figures are *from a draft* or *from a filed report*, and a column per figure, its unit in the header; beneath the table and its pages, a table of totals — a line per column and unit with how many rows it covers, how many of them are drafts and how much comes from them, or *not added up* for a percentage, an intensity, an average, a rate or a ratio — over every row of the year, not the page. *Columns…* opens a dialogue choosing among the figures offered, applied together on *Apply*, and the choice is addressable (`?columns=<key>,<key>`, UX-4), as are the order (`?sort=<column>&dir=desc`), the year, the source and the search; a column header sorts. *Export to Excel* writes the year, the columns, the source and the search the screen holds, every row and the totals. States: empty — no report shared for the year, with the way to S-47; loading; failed.
- **Use cases:** UC-229, UC-232.
- **FRs:** FR-224, FR-227.
- **Amended 22 Dec 2026 (project owner, task 293): two views, *By client* and *Totals*, in place of the totals beneath the table** (`S-48-monitor-figures`, `S-48-monitor-totals`). Each is an address (`?view=totals`, UX-4) under one title and one toolbar, and moving between them keeps the year, the source, the columns, the search and the order. The totals are every row of the year the filters leave, as before, and the view has no pager. **Its caption says *Totals are added up before rounding***, so a reader who adds the rounded rows and comes to another last digit knows why. Where clients are shown and none holds a figure of the chosen columns — a report just named — *Totals* says there is nothing to add up yet, with the way to S-47, never that no client matches. *Declined:* the totals beneath the table; the views without the sentence.
- **As the boards drew them besides (task 293).** The link to S-47 stands beside the title. *Figures from* is a pill, grey for a draft and green for a filed report. A column's heading wraps and carries its unit, a figure that is a share reads as a percentage, and **each figure is rounded once, as FR-29's behaviour 4 rounds it** — with what the company reported, where it was converted, beneath. The seven default columns fit without scrolling sideways at the 1440 px the board draws and on a 1366 px laptop, in the three languages; on a narrower screen, and with more columns than the card holds, the table scrolls inside the card.

### S-49 — Review a migrated report

**Added 18 Nov 2026 (task 67.20), and an addition to the inventory** — UX-7 makes a new screen an amendment, and the
identifier is appended after S-48. `architecture.md` §12.5.6's task-67.20 row carries the decisions behind it, 182/43
the rule it serves: for a breaking taxonomy change the Organization Administrator of each affected organization reviews
and accepts or declines its own migrated report. **No artboard existed; composed from the shared archetype** — S-43's
Focus card under the report's bar, as S-10 and S-11 sit (the wizard's group, UX-5), `Panel`, `Callout`, two `Button`s and `ConsequenceDialogue` (UX-89).

- **Purpose:** let the Organization Administrator keep a report the platform moved to a new version of the standard
  under a change that alters or removes fields, or put it back exactly as it was before the move.
- **Primary actors:** OA.
- **Archetype:** Focus (under the report's bar).
- **Entry points:** the report-update notice a breaking migration raises (FR-70, FR-166), whose link opens this screen
  for one report and S-06 for several, where each such report's status cell carries *Awaits your decision* beneath its chip. Nothing else in the product links to it.
- **Layout and regions:** single column, centred, the decision's two actions at its foot.
- **Content and data shown:** the report — its entity and fiscal year, as the heading; the version of the standard it
  used and the one it uses now, and when it was moved; **the fields the change touches, each by its label and its kind
  of change** — added, removed, changed meaning — from the pair's published mapping (a field the release cannot name in
  the reader's language is left off rather than shown by an internal key); that the answers themselves were not changed;
  and what each decision does — *keep the new version* leaves the report as it is now, and *put the report back*
  restores its answers, its inputs and its version as they stood before the move, **discarding anything entered since**.
- **Controls and actions:** *Keep the new version* (primary); *Put the report back* (secondary, through
  `ConsequenceDialogue`, which restates what is discarded before it is confirmed); *Open the report* — S-07, to look
  before deciding.
- **States:** loading — initial; ready; pending — async (a decision's submission); success — kept (the report stays on
  the new version; a link to it); success — put back (the report is as it was; a link to it); nothing to decide (no move
  awaits a decision — never one, or a colleague decided first; a link to the report); error — recoverable (the report's
  period was locked since the move, so it cannot be put back until reopened — S-14); error — recoverable (no answer
  arrived).
- **Validation behaviour:** none a reader can meet; the decision has no fields.
- **Exits:** S-07, the report, from every state; ↑ to Reports.
- **Use cases:** UC-78, UC-79.
- **FRs:** FR-69, FR-70.
- **Amended 22 Dec 2026 (project owner, task 291): as the design review drew it** (`S-49-migration`). The heading says what happened — the report was moved to a new version of the standard — and one sentence says when, which report and from whom. The two versions stand side by side, *before the move* and *now*, over a line that the answers were not changed by it. **Each touched field carries its kind of change as a pill** — *Meaning changed*, *New*, *Removed* — and one sentence for each kind present says what to do about it: a changed one is to be read again, a new one to be answered, a removed one is no longer asked and its answer stays with the report. **The two decisions are matching cards titled by where each leads** — *Stay on* the new version, *Go back to* the old one — each saying what it leaves the report as, the second carrying the loss as a warning of its own. *Open the report* is a link beneath them. Putting the report back still asks through `ConsequenceDialogue`, which the artboard does not draw.

### 5.2 Administrative screens

The administrative console shares tokens and primitives with the tenant application and deliberately diverges in density and composition (§12). All administrative screens: are designed for `wide` and `extra` and adapt below them (UX-77 as amended 24 Sep 2026); use compact density; are keyboard-first and bulk-capable; and sit behind a separate auth realm on a separate host with mandatory MFA (§3.2). Those properties are stated once here and are not repeated per screen. Every operation with cross-tenant blast radius follows the single pattern of UX-123 (§12.2).

**The console chrome** (task 67.1, as `EasyESG Admin Console Screens.dc.html` draws it on every signed-in frame): a dark top bar — the wordmark, the realm chip and the operator's realm at one end, the account menu at the other — above a dark side navigation in two headed sections, *Platform* and *Billing*, marking the current destination (*its colours, its chip and its two sections until 22 Dec 2026, below*). **Two rules bound what it shows, both the project owner's (13 Sep 2026).** **It carries what renders** — `GlobalTier`'s standing rule on the tenant surface, applied here: a destination enters the navigation with its screen, and the artboard's environment chip, command hint, build line and queue badges each arrive with what they point at. **And an operator sees their own realm's section only**: actors.md gives PA no billing authority and BO no platform authority. That is presentation and not a boundary — `AdminRealmGuard` (task 67.3) is what refuses. An administrator account holds an address and a role, so the bar names the realm and the menu the address, with no monogram (UX-137 derives one only from a name). **A-19, the operator's own credentials, is the menu's first item** (project owner, 14 Sep 2026, task 151), for both privilege levels — never a navigation destination, since the navigation is drawn per realm and A-19 belongs to neither.

**Amended 22 Dec 2026 (project owner, task 294): the console as the design review drew it.** Four answers, each the option the boards draw.

- **The bar is the tenant band's green and the side navigation is light**, in place of a dark neutral bar and side navigation in both schemes; in the dark scheme both take the dark palette, as every surface does. **What is given up is said**: the console no longer says by its colour that it is another application, which task 67.1 chose the dark surface for. *Declined:* keeping the dark surface without the chip.
- **The realm chip is gone.** The bar reads the wordmark and the operator's realm in words, and the drawer's head the same below `medium`. A-01's two steps, its recovery step and A-20 show the wordmark alone in the bar, and neither names the host there; the card says *Administrarea platformei* above its title, and A-20's first sentence names the address and the realm the invitee is joining, so what the chip was for is still said before anything is typed.
- **The destinations stand in four headed groups** (§4.7's table).
- **A screen of several views draws them as tabs, each an address** (§4.7).

**One page frame.** A screen stands on the sunken ground, 32 px from the band and 40 px from each side — 24 px below 1280 px and 16 px on a phone — with 28 px between its sections. The title is the `heading-1` role, 28 px, and a section's the `heading-2`, 21 px — §11.6's scale has no 20 px step, which is what the boards draw — and the description is body text in the body colour to 760 px, a fact about the collection in a quiet line beneath it. The page's primary action stands at the title's end. **A list is §4.6's list card, its toolbar above it and its pager in its foot**, on every console list — two boards drew the pager beneath the card, and the shared convention governs. Everything else a screen holds stands on white cards of the same edge. **Nothing scrolls sideways at 1024 px**, where the navigation leaves a table 736 px: a heading there breaks over several lines, a sortable one's arrow stands beneath its word, a moment's time beneath its date, and a long name or address breaks inside its column; from 1280 px each is on one line. On a phone a table scrolls inside its own box, as UX-77 has it.

**How a console screen lists, opens and pages its records** — four decisions by the project owner, 24 Sep 2026 (task 170), stated once here and applying to every console screen, A-02, A-07, A-08, A-17 and A-18 among them. Each replaces what a screen row below said before that date, and the rows say so where they did.

- **A record opens in a dialogue, never beside the list.** The list keeps the full width; a record — and a form that creates or edits one, A-08's invitation among them — opens in a modal dialogue over it, still addressable (UX-4), so a reload or a pasted link reopens it. A consequence it asks to confirm (UX-70) opens over the dialogue. §4.6's *Panel* archetype is unchanged: a record is not auxiliary context beside a task, it is the task. The artboard's 372px right panel is superseded for these screens.
- **Every row that opens something carries its actions in a last column.** A labelled button — *edit* where the record holds something the operator may change, *view* where it is read-only — and, where the row has actions of its own, an overflow menu (**⋯**) holding them: an account's suspend, reactivate, remove, lockout release and an invitation's resend and revoke; a provider's enable and disable; an organization's support-access request. **Every menu item also exists in the record** (the Components sheet's overflow-menu rule), and a destructive one still confirms. A row with nothing to open — the system audit log's — carries no action column.
- **A paged list numbers its pages and offers a page size.** Its footer is always shown — the position, a rows-per-page choice of 25, 50 or 100 with 25 the default, and the pages by number between previous and next — and every part of it is in the URL. The lists the api answers whole by design — the operator roster, the providers, the notification categories — are not paged, and say how many rows they hold beneath the table.
- **A filter row is symmetric.** Its fields share one width and one height with its buttons, which stand at the row's end on the fields' baseline; below `wide` the fields stack one to a row, the buttons last.

### A-01 — Admin sign-in (MFA)

- **Purpose:** admit an internal operator to a realm with cross-organization visibility.
- **Primary actors:** PA, BO.
- **Archetype:** Focus.
- **Entry points:** direct arrival at the administrative host; A-20's success, which lands here with the new operator's account created and a notice saying so (task 67.4). **An arrival carrying a live console session is answered by this screen's own exit rather than by the form** (UX-136, task 113) — by address as well as by control, so a bookmark and a typed address are gated like a link. It follows that an operator who accepts an invitation for a **second** account while signed in as their first is returned to their first account's home, and signs out before using the new one; the arrival notice buys no exemption, since it is in the address and anyone could put it there.
- **Layout and regions:** single column, centred, one primary action. No further per-screen layout is specified in the source.
- **Content and data shown:** credential entry; the second factor challenge; **the recovery sign-in — the address, the password and one recovery code together** (task 144).
- **Controls and actions:** authenticate; complete the second factor; **sign in with a recovery code instead, where the authenticator is lost or the account is locked** — the one way back from a lock that needs no other operator (`architecture.md` §12.5.6's task-144 row). **It is a third step in the same card, with two ways in** (project owner, 14 Sep 2026, task 151): the factor step's *Use a recovery code · Lost your device?*, which the artboard draws, carrying the address the challenge verified; and the lockout refusal on the credential step, carrying the address just typed — a locked account never reaches the factor step. The step asks for the address (prefilled from either way in, and never put in the URL), the password again, and one recovery code; *use another account* returns to the credential step.
- **States:** loading — initial; error — recoverable (failed credential, failed factor; **a recovery sign-in refused — one answer for a wrong address, password or code, or a code already used**); error — permission; **success after a recovery sign-in — the operator lands on A-19, whose arrival notice says how many codes remain and that a lost authenticator is set up again there**.
- **Validation behaviour:** multi-factor authentication is mandatory (FR-75). Elevated credentials are held apart from ordinary tenant accounts. **UX-108** applies: no cognitive function test, and password managers and paste shall work. **A recovery sign-in judges the code before the password**, so a lock still ends password guessing, and it spends the code and releases the lock together.
- **Exits:** the console home for the operator's privilege level — **A-02 for a Platform Administrator, A-10 for a Billing Operator** (project owner, 13 Sep 2026, task 67.1). PA's is the register support triage starts from; BO's is the reconciliation workspace — the largest of the daily exception queues actors.md gives the role, and the one A-11, A-13 and A-14's work routes from. A same-app address carried by the realm guard's `?redirect=` still wins over the home. **Until a billing screen renders, a Billing Operator lands on an address whose screen has not shipped**, which is the consequence accepted with the choice rather than a gap in it. **After a recovery sign-in, A-19, whatever `?redirect=` carried** (project owner, 14 Sep 2026, task 151): the screen that can re-enrol one and issue new codes is the one that should say so.
- **Use cases:** UC-68, UC-212.
- **FRs:** FR-75, FR-80.

### A-02 — Organization register

- **Purpose:** support triage and operational oversight without crossing the tenant-data boundary.
- **Primary actors:** PA.
- **Archetype:** Index.
- **Entry points:** console navigation — its first destination, and a Platform Administrator's console home (A-01's exit); a support request.
- **Layout and regions:** dense table (compact density, §12.1), with the selected organization's account-level record in a dialogue over it (task 170, 24 Sep 2026; §5.2's preamble). **No saved filters** — the project owner's decision, 13 Sep 2026 (task 67.3): every view the artboard draws asks a billing or report-state question (*suspended with drafts*, *no report yet*, *trial ending*), and this screen may ask neither.
- **Content and data shown:** account-level metadata only — the organization's **name** and an **IDNO** (how support finds an account) — **since 29 Sep 2026 that of its earliest entity holding one**, the IDNO being each entity's (FR-16 as amended), with every entity, its IDNO and whether it is archived in the record — **registration date**, **active entity count**, **report count**, and **activity**, defined as the most recent sign-in by any active member. **Never report content** (FR-76, FR-77, D-5): a report *count* is account-level metadata, while a report's stage, drafts, findings and values are content and are not shown. **Plan is read through a port from the billing context** (project owner, 5 Oct 2026, task 182, 182/53): with billing disabled the port answers none and the register shows no plan, and with billing on an organization with no subscription record is on Free (182/57). PA holds no billing authority (actors.md): the column reads and edits nothing. The artboard's owner name, member counts, unpaid amounts and billing trail are not shown for the same two reasons. **The selected organization's record also lists its active members** (project owner, 23 Sep 2026, task 167): each person's name, sign-in address and role — how support reaches the person an account belongs to — and, **where the person gave a phone number, a *Show* control for it, one person at a time**, each reveal written to the system audit log that A-08 reads. A member who gave none is said to have given none. A phone is contact data given for support (FR-9), not report content.
- **Controls and actions:** search by name or IDNO — an IDNO finds the organization any of whose entities holds it (29 Sep 2026); sort; pagination — each held in the URL (UX-4), the selected record too; open an organization's account-level record; raise a support-access request (A-07). The artboard's CSV export, column picker and j/k/⏎ keyboard model are not built (same decision). **Reveal a member's phone** (task 167), in the record's member list. **Release a locked tenant account** (FR-209, UC-214; added 5 Oct 2026, project owner, task 182, 182/1): an action on a member of the record, asking for a reason of at most 500 characters, refused for an account that is not locked, and written to the system audit log with the reason. It is a consequence-disclosing action in UX-70's sense: it names the person and says the lock and the failure count are cleared.
- **States:** empty — first use (no organization has registered; an Index always carries both empty states, §4.6); empty — filtered; loading — initial; loading — refresh; error — recoverable; error — permission (the boundary explained, naming what would be required to cross it — a Platform Administrator's account; a Billing Operator reaching this address is refused by the server, `AdminRealmGuard`).
- **Validation behaviour:** the absence of report content is a designed state, not an empty state: the console shall make the boundary explicit rather than showing a blank region — the record panel says what it holds, what it never holds, and that reading an organization's content takes a support-access grant.
- **Exits:** A-07.
- **Use cases:** UC-69, UC-214.
- **FRs:** FR-76, FR-77, FR-209.

### A-03 — Content and translation console

- **Purpose:** make the content edited by people who cannot deploy — help-centre articles and plan presentation copy — editable as data, and hold the locale registry and the translation-gap queue. Label, help-text and validation-message wording is not edited here: it ships in committed message catalogues, and a catalogue gap fails a build-time parity gate rather than reaching this queue (`architecture.md` OQ-43, 19 Aug 2026).
- **Primary actors:** PA.
- **Archetype:** Editor + Publish.
- **Entry points:** console navigation; the untranslated-key queue; a content review gate (§13.4).
- **Layout and regions:** editor for the FR-61 content set per locale; publish surface following UX-123 — preview → scope disclosure → confirm → progress → result → revert.
- **Amended 22 Dec 2026 (project owner, task 294): three views, as the design review drew it** (`A-03-content`, `A-03-content-fallback`, `A-03-content-locales`). *Elemente* — the content list, with what starts a new item and the publication in a row beneath the description, on this view alone; *Texte fără traducere* — FR-64's queue; *Limbi oferite* — which built locales are offered, **its tab shown only to an operator who may publish**, the registration being that role's (task 67.13): an address naming it opens the first view for anyone else. An item's editor and the publication open in a dialogue 896 px wide.
- **Content and data shown:** FR-61 content keys with their value per locale; platform-authored terms marked as such (UX-93); the queue of keys that fell back to the default locale at runtime in that content (UC-74). **The diff against the EFRAG template on a version rollout is drawn on A-04**, beside the version pair it compares (project owner, 18 Nov 2026, §12.5.6's task-67.5 row (6)).
- **Controls and actions:** edit an article or plan description, one locale at a time; send a draft to review or drop it; choose which built locales are offered; publish a reviewed set, signing off each locale it carries; revert one item to its previous version; review the fallback queue. **Amended 18 Nov 2026** (project owner, §12.5.6's task-67.5 row): the editor is one generic form over the three kinds, publishing and the registration need the content-publishing role (task 67.13), and the scope disclosure is every organization and no report.
- **States:** empty — filtered; loading — initial; pending — async (publication in progress); partial; error — recoverable; success.
- **Validation behaviour:** publication is an explicit, versioned, reversible step rather than a side effect of editing, so half-finished translations are never live (FR-62). Scope disclosure names how many organizations and reports are affected before confirmation (UX-123). **Amended 5 Oct 2026** (project owner, task 182, 182/36, 182/37, 182/38): a reviewed set is published in one transaction and reverts per item; an unpublished edit is a draft and then in review, with the sign-off of each locale recorded on the publication; the fallback queue holds one row per key and locale with first seen, last seen and a count, and a row leaves when a published translation exists.
- **Exits:** back to the queue; the system audit log (A-08) records the publication.
- **Use cases:** UC-71, UC-72, UC-73, UC-74.
- **FRs:** FR-61, FR-62, FR-63, FR-64, FR-74.

### A-04 — Taxonomy versions, mappings, migration runs

- **Purpose:** absorb an EFRAG version change without silently restating anybody's filed report.
- **Primary actors:** PA.
- **Archetype:** Editor + Batch.
- **Entry points:** console navigation; an EFRAG release.
- **Layout and regions:** editor for the version record and the field mapping; batch surface for the migration run following UX-123.
- **Amended 22 Dec 2026 (project owner, task 294): three views, as the design review drew it** (`A-04-taxonomy`, `A-04-taxonomy-mapping`, `A-04-taxonomy-migrations`, `A-04-migration-run`). *Versiuni și adoptare* — the registered versions and the adoption schedule; *Corespondențe* — a pair's mapping and EFRAG's changed labels; *Rapoarte și mutări* — the exposure and the migration runs. A run keeps its page, whose way back leads to the third view. **The scaffold's `/taxonomy/migrations` leads there too.**
- **Content and data shown:** the diff of EFRAG's official labels between the two versions of a pair, per locale where EFRAG publishes one (moved here from A-03, 18 Nov 2026, §12.5.6's task-67.5 row (6)); registered template and taxonomy versions with their registered artefact, committed in the release and not uploaded (182/48), the explicit backwards-compatibility determination being shown on each pair of versions with its mapping (182/39); the field mapping between outgoing and incoming versions, covering added, removed and semantically altered fields; the exposure view — every report still pinned to a superseded version, grouped by organization and by version (UC-77); the preserved pre-migration state.
- **Controls and actions:** register a version; author a mapping; list affected reports; execute a migration run in bulk or report-by-report with manual review; notify affected organizations.
- **States:** loading — initial; pending — async (migration run, with progress); partial (some reports migrated, some failed, with one retry that re-runs the reports that failed — amended 30 Nov 2026, `architecture.md` §12.5.6's task-67.23 row); error — recoverable; success with result summary and one-step revert or documented compensation (UX-123).
- **Validation behaviour:** migration is a versioned transformation with a preserved pre-migration state, never an in-place overwrite (FR-69). A breaking change is migrated report-by-report with manual review. Blast radius — how many organizations, how many reports — is disclosed before confirmation. **Amended 5 Oct 2026** (project owner, task 182, 182/40, 182/43): the mapping records a field's kind alone; each semantically altered field goes to the review of the Organization Administrator who owns the report, who accepts or declines the migrated result, and this console shows the Platform Administrator counts and outcomes, never values.
- **Exits:** the notification path (FR-70, FR-166) reaching tenants; A-08.
- **Use cases:** UC-75, UC-76, UC-77, UC-78, UC-79.
- **FRs:** FR-65, FR-66, FR-67, FR-68, FR-69, FR-70. **Also** FR-51, FR-166 — their blocks name this screen.

### A-05 — Factor sets, thresholds, validation rules

- **Purpose:** hold the calculation and rule layer as configuration, because thresholds move with the standard and with Moldova's transposing legislation.
- **Primary actors:** PA.
- **Archetype:** Editor.
- **Entry points:** console navigation; an annual factor update; a legislative change.
- **Layout and regions:** editor per rule family, with the UX-123 publication pattern where the change has cross-tenant blast radius.
- **Amended 22 Dec 2026 (project owner, task 294): a view per rule family** (`A-05-rules`, `A-05-thresholds`, `A-05-validation`): *Factori de emisie*, *Praguri de aplicabilitate*, *Reguli de verificare*. **The scaffold's `/rules/validation` leads to the third.**
- **Amended 23 Dec 2026 (project owner, task 295): each view is a table, and no JSON is typed** (`A-05-rules`, `A-05-thresholds`, `A-05-validation`). **A change is made in a draft** — one per set, shared by every operator who may publish it, saved and published later, touching no report until it is published — for the factors, the thresholds and the validation rules alike; the last two boards draw no *Salvați ciorna* and gain it. A published revision never changes and is read only.
  - ***Factori de emisie*.** The set's revisions as cards — each with its label, its window and *Publicată* or *Ciornă* — over the one chosen. A draft's label, start and optional end are fields; its sources a row each, grouped by scope, with the factor typed in place in t CO₂e per MWh, its units and its reference's first line, and opening to its conversions, its scope and its whole reference. A search, and *Toate · Domeniul 1 · Domeniul 2 · Schimbate*. **From a published revision an operator starts the next one or a correction of it.** *Adăugați o sursă* offers the sources the release has a name for and the draft does not hold; a source nobody has named needs its name in a release first (OQ-43).
  - ***Praguri de aplicabilitate*.** A row per rule, read as a sentence, grouped by the number of employees, the sector, the sites and any other answer; a limit is typed in the sentence, and a sector rule opens to all twenty-two sections of NACE Rev. 2.1 as boxes — the classification a report stores, where the board draws the twenty-one of the national classifier's earlier revision, whose letters part from it at J (`architecture.md` §12.5.6's task-295 row (9)). A rule opens from its menu to the questions it asks for and its condition.
  - ***Reguli de verificare*.** The rules grouped by module, each with its check, its question, when it applies and its result as a tag; the year-on-year limit typed in place. A rule opens to its check, its result, its questions, its *only when* condition and its message, **chosen among those the release has written** and shown in its three parts with the languages it is written in.
  - **What changed stands out.** A changed row is tinted, with its old value beneath, and the footer counts the changes and says what publishing means beside its buttons.
  - **An open-ended revision ends where the next one starts.** Publishing a factor revision that starts inside a published one with no end closes that one on the same day; its factors do not change, and the footer says so before the publication. Any other overlap is refused, naming the revision it meets.
  - ***Reveniți la revizia N*.** A published revision that replaced another in its window offers the one before it, after a confirmation that says what changes. A revision that opened a window of its own has none before it, and a correction is its compensation (UX-123). It is offered beside a saved draft, which stays.
  - Every name on the three tables is the release's Romanian one, never a key.
- **Amended 23 Dec 2026 (project owner, task 296): *Publicați* opens a dialogue that says how many it reaches** (UX-123; `architecture.md` §12.5.6's task-296 row), for the factors, the thresholds and the validation rules alike, and *Reveniți la revizia N* says it in the dialogue it already has. No artboard draws it; it is `ConsequenceDialogue`, as the draft given up is.
  - **The number is of organizations and of their open reports**: for a factor set, the reports last calculated with the revision it replaces, whose organizations are told; for the thresholds, the reports whose questions the change adds or removes, whose organizations are told; for the validation rules, every open report, which nobody is told of. *None* is said in words, not as a zero.
  - **While it is being counted** the dialogue says so and its confirmation cannot be pressed; giving up can. A factor set's and a validation rule set's arrive with the dialogue; the thresholds' take seconds.
  - **Where it cannot be counted** — the count failed, or did not answer in a minute — the dialogue says the number is not known and offers *Numărați din nou* beside a confirmation that says it goes on without it.
  - **A change that would be refused is refused here**: the dialogue closes and the set says why, as it does for a publication refused.
- **Content and data shown:** versioned, effective-dated emission and conversion factor sets; conditional-applicability thresholds (the ≥ 50-employee turnover threshold, the ≥ 150-employee gender pay gap threshold, sector-driven and site-driven applicability); validation rule definitions, each in one of a closed vocabulary of kinds and naming the verdict it fires and the message key whose wording it shows (task 40; `architecture.md` §12.5.6's task-40 row).
- **Controls and actions:** start a factor revision or a correction of one, and add, edit or remove a source; add, edit or remove a threshold; add, edit or remove a rule, its check, its result, its condition and the message it names; undo a row's change; save the draft; give it up; publish, and go back to the revision before, each confirmed over how many it reaches; count again.
- **States:** loading — initial; pending — async (a draft saved, a publication, a revert, a reach being counted); a reach that could not be counted, which does not stop the change (task 296); error — recoverable; a set a colleague changed since it was read, whose change is refused rather than overwritten; leaving with changes not saved asks first; success with revert.
- **Validation behaviour:** existing computed results retain the factor version they were computed under, so a factor update never silently restates a filed report (FR-35, FR-71); the interface shall state that consequence at the point of publication. Content-only and rule-only changes apply without a redeploy (FR-74). **Amended 5 Oct 2026** (project owner, task 182, 182/50, 182/51): a factor-set payload the reader could not parse is refused at publication with a stated reason, and so is a rule whose message key has no wording in some locale's catalogue; nothing is published in either case.
- **Exits:** the notification path to affected organizations (FR-166); A-08.
- **Use cases:** UC-80, UC-81, UC-82.
- **FRs:** FR-71, FR-72, FR-73, FR-74. **Also** FR-35, FR-166 — their blocks name this screen.

### A-06 — Adoption metrics

- **Purpose:** hold the evidence the Phase 2 go/no-go decision rests on.
- **Primary actors:** PA.
- **Archetype:** Dashboard.
- **Entry points:** console navigation.
- **Layout and regions:** Dashboard fixed elements — figures with confidence marking, period filter, export. Charts are admin-only at MVP (§11.5).
- **Amended 22 Dec 2026 (project owner, task 294): as the design review drew it** (`A-06-metrics`, `A-06-metrics-rules`). The filters stand in a card, *Export* at the title's end, the four figures side by side beneath their own heading, each saying what it is, how many organizations it is counted over and, where it is, that its confidence is low. **The two views stand beneath the figures**, since the figures belong to neither: *Parcursul pe module* and *Regulile declanșate*. The period and the segment are kept from one to the other.
- **Content and data shown:** SMEs completing a full report; exports by format; average completion time; export-usage rate; filterable by period and segment. Low-volume figures are **marked low-confidence** rather than presented as reliable (FR-83). **Amended 5 Oct 2026** (project owner, task 182, 182/54, 182/55): the four figures are defined over metering events; a segment is the plan, the interface locale or the legal form, never report content; each metric has its own threshold held in configuration, and a metric with none set marks every figure low-confidence.
- **The funnel and the rule firings** (project owner, 30 Nov 2026, task 69; `architecture.md` §12.5.6's task-69 row): beneath the four figures, the artboard's funnel — a row per Basic module, B1 … B11, then *Review → filed*, with *Reached*, *Completed*, *Stalled here*, *Median time* and *Support tickets* — and its *Top rule firings*, each rule named by the field it sits on and the kind of check it makes, most first. Each carries its confidence mark. The artboard's headline tiles, its language panel and its suppression of small cohorts are not built: FR-83's four figures and its low-confidence marking stand in their place.
- **Controls and actions:** filter by period and segment; export the metrics as a CSV of the filtered figures with their confidence marks, which the system audit log records (182/56). **Who may**: `metrics.read`, held by the Operations role (task 69).
- **States:** empty — filtered; loading — initial; partial; error — recoverable.
- **Validation behaviour:** the confidence marking is a required presentation, not an optional annotation.
- **Exits:** the exported extract.
- **Use cases:** UC-83, UC-84.
- **FRs:** FR-83. **Also** FR-105 — their blocks name this screen.

### A-07 — Support access request and audit log

- **Purpose:** make it possible to help a customer, and evident that the help was observed.
- **Primary actors:** PA.
- **Archetype:** Focus + Index.
- **Entry points:** console navigation (§4.7); A-02 (an organization's record); a support ticket.
- **Layout and regions:** Focus for the request; Index for the log, whose entry opens in a dialogue (task 170, 24 Sep 2026; §5.2's preamble). While access is active, the console shall display **its own expiry countdown** (UX-124), beside the organization's reports, read-only.
- **Amended 22 Dec 2026 (project owner, task 294): two views, as the design review drew it** (`A-07-support-access`, `A-07-support-log`): *Acces în curs* — the request, what runs, the grants made with a request and the reports under a grant — and *Jurnal*, the log.
- **Grants made with a request (2 Dec 2026, project owner, task 238; `architecture.md` §12.5.6's task-238 row (1), (3))**: a list of the running grants an Organization Administrator gave with a support request — the organization, the request's reference and the time left — each opening that one report, read-only, on the reads a grant has; any Platform Administrator holding the support-access permission may open one, and end it. The log lists them with their origin.
- **Content and data shown:** the request — organization, ticket reference, reason (which the organization reads), duration (**60 minutes, fixed**) and mode (**read-only, fixed**); requests awaiting the organization's answer; the active grant with its countdown and, under it, the organization's reports and each module's values, read-only; the log — requester, organization, ticket, reason, what the organization decided and who decided it, how the grant ended, and what was accessed (FR-79).
- **Controls and actions:** raise a request; open the organization's reports under a live grant; end access early — **any Platform Administrator, on any grant**; review the log — **every Platform Administrator reads the whole of it** (project owner, 14 Sep 2026, task 67.9). **There is no extension**: a longer need is a new request with its own reason, which needs its own grant.
- **States:** loading — initial; pending — async (a request awaiting the organization; a grant in effect, with countdown); error — permission; success; read-only (the log is reviewable but not editable from within the console, FR-79; the reports under a grant).
- **Validation behaviour:** a stated reason and a ticket reference are mandatory. **The organization grants it** (FR-78, amended 14 Sep 2026): an Organization Administrator of the named organization answers a request, nobody at the platform can grant it on the organization's behalf, and **a request nobody answers lapses after 24 hours**. Access expires automatically without administrator action (FR-78). Standing access to tenant report data does not exist at any point (FR-77, D-5).
- **Exits:** the organization's reports, read-only, for the granted window; A-02.
- **The organization's side** (project owner, 14 Sep 2026, task 67.9) is not a screen but a banner across the signed-in tenant screens (UX-124): **every active Organization Administrator** sees a pending request — the operator's address, the ticket, the reason — with *Grant* and *Decline*; while access lasts **every member** sees it, with the time left, and **any Organization Administrator** can end it. No notification carries a request, so it is seen when an administrator next opens the application.
- **Use cases:** UC-85, UC-86.
- **FRs:** FR-78, FR-79.

### A-08 — Admin accounts and system audit log

- **Purpose:** separate internal privileges from one another, and make a platform-side change explicable after the fact.
- **Primary actors:** PA.
- **Archetype:** Index.
- **Entry points:** console navigation (§4.7).
- **Layout and regions:** two dense tables on one screen, as the artboard draws them: the accounts, with the selected account's record — or the invitation form — in a dialogue over them (task 170, 24 Sep 2026; §5.2's preamble), and below them the system audit log. **The log's filters are held in the URL, and there are no named saved views** (task 67.4, 13 Sep 2026): the artboard draws none, and a view kept is its address, which is A-02's decision applied to a second Index.
- **Amended 22 Dec 2026 (project owner, task 294): two views, as the design review drew it** (`A-08-accounts`, `A-08-audit-log`): *Conturi*, with the invitation at the title's end, and *Jurnalul de sistem*. **Every row that anything can be done to carries a ⋯, the operator's own included.** Nobody suspends or removes themselves, so their own holds *Datele de autentificare*, which opens A-19, before a lockout's release where there is one; their own record offers the same. A removed account, which nothing can be done to, keeps the slot empty (§4.6).
- **Content and data shown:** **the accounts** — each operator's address, realm (Platform Administrator or Billing Operator), state (active, locked, suspended, removed; and for a pending invitation, invited or lapsed), and last sign-in. **Every account has its second factor by construction** — an account comes into existence only when its invitee confirms one (A-20) — so the artboard's MFA column reads *not enrolled* only for an invitation, and is drawn as its state. The artboard's person names are not shown: an administrator account holds an address and a realm (the console chrome's reason, task 67.1). **The support-access column counts each operator's support-access requests in the last 30 days, whatever became of them** (project owner, 14 Sep 2026, task 67.9) — who leans on the privilege is what reviewing it needs. **The record** states what the realm may and may not do — powers are by realm, not by person. **The log** — time, operator, action, and the account or invitation it acted on — holds administrator account changes and every admin sign-in attempt from task 67.4, and version rollouts, content publications, migration runs and factor-set updates join it with A-03, A-04 and A-05. The artboard's **scope** column arrives with the first operation that discloses a blast radius (UX-123), and its **audit export** is not built (A-02's precedent). **Access is role-based** (project owner, 5 Oct 2026, task 182, 182/3; it supersedes the 13 Sep 2026 deferral of privilege levels): a permission is the unit, one for each guarded action or screen capability; a role is a named set of permissions; an account holds one or more roles, and this screen assigns them (a permission of its own, audited). FR-80's separation of content, operations and support is roles composed of permissions. The realm still decides which console an account enters.
- **Controls and actions:** **invite an administrator** — an address and a realm — which emails a single-use link valid for 24 hours (§12.5.6); **resend** an invitation, which replaces its link, and **revoke** it; **suspend** an account and **reactivate** it; **remove** an account's access, finally — a removed account cannot be restored, and inviting its address again creates a new account with its own history; **release a lockout**; filter the log by operator, action and date range. **A Platform Administrator manages both realms' accounts** (`actors.md` OQ-6, closed 13 Sep 2026). **There is no realm change** — the two realms are separate accounts, not two checkboxes on one, so an operator who changes function is removed and invited anew — and **no second-factor reset**: a lost device is the operator's own re-enrolment, A-19 (tasks 144, 151). An operator cannot suspend or remove their own account, nor the last active Platform Administrator.
- **States:** empty — first use (the log holds no event yet); empty — filtered (the log); loading — initial; loading — refresh; pending — an action in flight on a row; error — recoverable; error — permission (a Billing Operator reaching the address, refused by `AdminRealmGuard`); success (the action's result announced in place); read-only (the log — no edit affordance anywhere, as the artboard states).
- **Validation behaviour:** **suspension and removal are consequence-disclosing actions** naming the account and what happens to what it holds (UX-70): its sessions end on their next request; removal also states that it cannot be undone and that every entry the account made stays attributed to it. An invitation to an address already held by an account that is not removed, or already carrying a pending invitation, is refused with its resolution. Content, operations and support functions do not require one another's rights (FR-80) — by roles composed of permissions, as above.
- **Exits:** A-20, for the invitee, by the emailed link.
- **Use cases:** UC-87, UC-88.
- **FRs:** FR-80, FR-81. **Also** FR-62, FR-159 — their blocks name this screen.

### A-09 — Plan catalogue, entitlements, pricing, discounts

- **Purpose:** let packaging and pricing change more often than the compliance core, without a release.
- **Primary actors:** BO.
- **Archetype:** Editor.
- **Entry points:** console navigation.
- **Layout and regions:** editor per plan version; the publication of a plan version change follows UX-123, since it has cross-tenant blast radius.
- **Content and data shown:** plan record with code, description and positioning; entitlements and quotas as declarative data — entities, seats, reports in total (**amended 5 Oct 2026**, project owner, task 182, 182/79), exports by format, API allowance, module access, support tier; prices per currency and per cycle, authored rather than converted; version and grandfathering choice; publication and retirement state; discount codes and trial terms per plan version.
- **Controls and actions:** create a plan; set entitlements; set prices; version a plan with an explicit grandfathering choice; publish a plan version; retire a plan, naming its successor plan (**amended 5 Oct 2026**, project owner, task 182, 182/60, 182/80); define a discount; define trial terms.
- **States:** loading — initial; pending — async (version publication); error — recoverable; success with revert or documented compensation.
- **Validation behaviour:** a plan version change discloses scope — how many subscriptions are affected, and under which grandfathering outcome — before confirmation (UX-123). Retirement closes a plan to new subscriptions without terminating anyone's service, and the interface states that, and which plan its subscribers move to at renewal and when. Retiring without a successor is refused (**amended 5 Oct 2026**, project owner, task 182, 182/80).
- **Exits:** A-16 for the revenue consequence.
- **Use cases:** UC-89, UC-90, UC-91, UC-92, UC-93, UC-94, UC-95. **Also** UC-208 — the Advisor plan, the advisor amendment of 6 Oct 2026.
- **FRs:** FR-84, FR-85, FR-86, FR-87, FR-88, FR-89. **Also** FR-202 — their blocks name this screen.
- **Amended 6 Oct 2026 (project owner): A-09 holds the Advisor plan (UC-208, FR-202).** The plan is a plan version like the others, with **four advisor-scoped keys** beside the entitlements the record already lists — the maximum clients on the roster, advisor staff seats, access to the consolidated board, and its export — and a price per currency and cycle, all declarative and published through UX-123 with no release (task 120.3). **Every key is evaluated on the advisor organization and none raises a client's entitlements** (D-16), which the editor states beside the keys. The Advisor plan is a catalogue plan bought at self-serve checkout, not an Enterprise contract (182/150), so A-15 is not engaged. 

### A-10 — Reconciliation workspace

- **Purpose:** keep the bank transfer rail from becoming a manual back office, and work the exceptions when it does.
- **Primary actors:** BO.
- **Archetype:** Exception queue.
- **Entry points:** console navigation; a statement import; an unmatched-payment event.
- **Layout and regions:** dense table, saved filters, bulk action, per-item resolution with mandatory rationale (Exception queue fixed elements); keyboard-first.
- **Content and data shown:** imported statement lines; open orders and invoices; confident automatic matches; exceptions — missing or mistyped reference, partial payment, overpayment, third-party payment, duplicate.
- **Controls and actions:** import a statement by file (**amended 5 Oct 2026**, project owner, task 182, 182/100: the bank-API pull follows the file import); accept or reject a proposed match; resolve an exception; manually mark an invoice paid.
- **States:** empty — first use; empty — filtered; loading — initial; loading — refresh; partial; error — recoverable; success.
- **Validation behaviour:** **UX-125** — every manual resolution requires a rationale, because each is a financial assertion. Manual settlement is written to the immutable billing audit ledger (FR-134). Provisioning follows a confident match.
- **Exits:** A-12 for the invoice; A-16 for the ledger entry.
- **Use cases:** UC-137, UC-138, UC-139, UC-140.
- **FRs:** FR-131, FR-132, FR-133, FR-134.

### A-11 — Collections and dunning

- **Purpose:** escalate an unpaid invoice on a schedule that is configuration, and stop the moment it is paid.
- **Primary actors:** BO.
- **Archetype:** Exception queue.
- **Entry points:** console navigation; a dunning-exhausted event.
- **Layout and regions:** dense table, saved filters, bulk action, per-item resolution with mandatory rationale; keyboard-first.
- **Content and data shown:** overdue invoices with amount, due date passed, dunning stage, and the date service will be restricted; suspended subscriptions; write-off candidates.
- **Controls and actions:** configure the sequence and intervals; advance or halt a sequence; suspend; restore; write off with reason and accounting treatment (**amended 5 Oct 2026**, project owner, task 182, 182/92: suspend and restore are Operator exceptions with a stated rationale, written to the ledger, and restoration is automatic once no overdue amount remains).
- **States:** empty — filtered; loading — initial; loading — refresh; error — recoverable; success.
- **Validation behaviour:** **UX-125** applies to a write-off. Suspension makes out-of-entitlement reports and entities read-only and blocks new exports while leaving previously generated documents downloadable, and the tenant-side statement of exactly what changed and how to restore it is mandatory (FR-136, UX-54). A write-off leaves the fiscal document in the ledger rather than deleting it, and the interface offers no affordance implying deletion.
- **Exits:** A-12; A-16.
- **Use cases:** UC-141, UC-142, UC-143, UC-144.
- **FRs:** FR-135, FR-136, FR-137, FR-138.

### A-12 — Invoicing, credit notes, numbering series

- **Purpose:** issue and correct fiscal documents under Moldovan constraints, without ever editing an issued one.
- **Primary actors:** BO.
- **Archetype:** Index + Record.
- **Entry points:** console navigation; A-10; A-11; A-14.
- **Layout and regions:** Index for the document register; Record for a single document and for the numbering series configuration.
- **Content and data shown:** proformas and fiscal invoices with supplier and buyer fiscal identifiers, service description, net amount, VAT rate and amount, total, and the stated VAT basis; credit notes and corrective invoices referencing their original; the numbering series per document type per fiscal year, including the annual roll; the recorded National Bank of Moldova rate on a foreign-currency document; e-Factura acknowledgement and identifier; delivery timestamp and channel.
- **Controls and actions:** issue a credit note or corrective invoice; configure and monitor a numbering series; inspect a document; inspect its transmission and delivery record.
- **States:** loading — initial; loading — refresh; pending — async (transmission); partial; error — recoverable; **read-only for every issued document** — an issued invoice is immutable and its effect changes only through a credit note (FR-125, D-10); success.
- **Validation behaviour:** issuing an invoice and consuming an invoice number are irreversible-by-design actions under **UX-71**: they shall be visually and verbally distinguished from ordinary actions and shall state the compensating mechanism, which is the credit note. Numbers are allocated at issuance under a lock and never reserved optimistically (FR-123). An untransmitted invoice is never marked delivered.
- **Exits:** A-13 on a transmission failure; A-16 for the ledger.
- **Use cases:** UC-126, UC-127, UC-128, UC-129, UC-130, UC-131, UC-132, UC-133, UC-134, UC-135, UC-136.
- **FRs:** FR-121, FR-122, FR-123, FR-124, FR-125, FR-126, FR-127, FR-128, FR-129, FR-130.

### A-13 — e-Factura transmission exceptions

- **Purpose:** treat a failed B2B transmission as a compliance exposure rather than a delivery inconvenience.
- **Primary actors:** BO.
- **Archetype:** Exception queue.
- **Entry points:** console navigation (§4.7); A-12; a transmission rejection event.
- **Layout and regions:** dense table, saved filters, bulk action, per-item resolution with mandatory rationale; keyboard-first.
- **Content and data shown:** the rejection reason per invoice — schema failure, unknown or mismatched fiscal code, platform outage; the underlying data that must be corrected; reissue state.
- **Controls and actions:** inspect a rejection; correct the underlying data; reissue.
- **States:** empty — filtered (the healthy state); loading — initial; pending — async (retransmission); error — recoverable; success.
- **Validation behaviour:** the invoice is never silently marked delivered on a failed transmission (FR-127). A rejection caused by an invalid buyer fiscal code routes back to the tenant's billing account data (S-23), which cannot be fixed by editing the invoice.
- **Exits:** A-12.
- **Use cases:** UC-130.
- **FRs:** FR-127. **Also** FR-126 — their blocks name this screen.

### A-14 — Refunds and chargebacks

- **Purpose:** reverse money and entitlements as two separate, evidenced steps.
- **Primary actors:** BO.
- **Archetype:** Exception queue.
- **Entry points:** console navigation; a chargeback notification from the acquirer.
- **Layout and regions:** dense table, saved filters, per-item resolution with mandatory rationale; keyboard-first.
- **Content and data shown:** refund cases with rail and amount; the generated credit note; chargeback cases with the evidence pack assembled from the order, the recorded terms acceptance and usage records; outcome.
- **Controls and actions:** issue a full or partial refund; assemble and submit evidence; record an outcome.
- **States:** loading — initial; pending — async (rail processing, dispute in flight); error — recoverable; success.
- **Validation behaviour:** **UX-125** applies. Refund authority is separated from invoice issuance authority, so no single account can both raise a charge and reverse it (FR-139) — a separation the console must make visible rather than merely enforce server-side (**amended 5 Oct 2026**, project owner, task 182, 182/93: it is two permissions, issue corrections and refund, which no account holds together). Entitlement reversal applies read-only treatment rather than deletion (FR-141).
- **Exits:** A-12 for the credit note; A-16 for the ledger.
- **Use cases:** UC-145, UC-146, UC-147.
- **FRs:** FR-139, FR-140, FR-141.

### A-15 — Enterprise quotes and contracts

- **Purpose:** keep sold terms and configured terms from drifting apart.
- **Primary actors:** BO.
- **Archetype:** Record.
- **Entry points:** console navigation; an S-25 quote request.
- **Layout and regions:** Record per opportunity, quote and contract — identity header, grouped fields, explicit save, change attribution.
- **Content and data shown:** the tracked opportunity; the quote as **structured data** — negotiated entitlement set, price, currency, billing schedule, validity date; the executed contract — term length, notice period, negotiated entitlements, SLA, price protection, and any non-standard clause with billing consequences; the additive per-subscription entitlement overrides; the custom billing schedule; approaching expiry and renewal state.
- **Controls and actions:** prepare and issue a quote; record a signed contract; provision a subscription from the contract; schedule custom billing; initiate renewal; record renegotiation or expiry.
- **States:** loading — initial; error — recoverable; success; read-only (an accepted quote, an executed contract).
- **Validation behaviour:** provisioning is by additive entitlement override, not a bespoke plan per customer (FR-145), which the editor must make structurally impossible to bypass. An unrenewed contract follows the standard lapse path rather than abrupt termination (FR-147), and the interface states that.
- **Exits:** A-12 for invoicing; A-16.
- **Use cases:** UC-153, UC-154, UC-155, UC-156, UC-157, UC-158, UC-159.
- **FRs:** FR-142, FR-143, FR-144, FR-145, FR-146, FR-147.

### A-16 — Revenue, VAT export, billing audit ledger

- **Purpose:** know what was charged, what was received, and be able to evidence both.
- **Primary actors:** BO.
- **Archetype:** Dashboard + Index.
- **Entry points:** console navigation.
- **Layout and regions:** Dashboard for the revenue view (figures with confidence marking, period filter, export); Index for the ledger and the settlement reconciliation.
- **Content and data shown:** recognised and deferred revenue, active subscriptions by plan, monthly recurring revenue, churn, collection rate, days sales outstanding; VAT rates and the rules selecting treatment by residency and VAT status, each with an effective date; the period's invoices, credit notes, payments and VAT summary including MDL equivalents of foreign-currency documents; the append-only ledger of every financial event, attributed and timestamped; acquirer and instant-rail settlement reports reconciled against recorded payments, with missing settlements, fee discrepancies and timing differences identified.
- **Controls and actions:** maintain VAT rates and rules; filter; export the revenue and VAT report; reconcile settlements; review the ledger.
- **States:** empty — filtered; loading — initial; loading — refresh; partial; error — recoverable; success; **append-only read-only** for the ledger.
- **Validation behaviour:** **UX-126** — the billing audit ledger shall be presented as append-only: entries are superseded, never edited, and the interface shall offer no affordance that implies otherwise. A VAT rate change is effective-dated and requires no deployment (FR-148).
- **Exits:** the exported extract; A-12.
- **Use cases:** UC-160, UC-161, UC-162, UC-163, UC-164.
- **FRs:** FR-148, FR-149, FR-150, FR-151, FR-152.

### A-17 — Notification categories and templates

- **Purpose:** make a notice's behaviour — channels, classification, lead times, repeat interval — configuration rather than a release. Template wording ships in the committed message catalogues (`architecture.md` OQ-43, 19 Aug 2026): a category cannot exist without code calling `raise()` for it, so its words always arrive with that release. What an operator tunes here is behaviour.
- **Primary actors:** PA.
- **Archetype:** Editor + Publish.
- **Entry points:** console navigation.
- **Layout and regions:** editor for the category catalogue; publish surface following UX-123. Template wording is shown read-only, resolved from the catalogue by category key. **The categories are a list and the chosen category's editor opens in a dialogue** (24 Sep 2026, task 170; §5.2's preamble).
- **Content and data shown:** the category catalogue — default channels, transactional-or-optional classification, deadline lead times, and the interval at which an outstanding-report notice repeats; the rendered in-app and email wording per locale, read-only, so an operator can see what a classification change affects.
- **Controls and actions:** edit a category's behaviour; publish; revert.
- **States:** loading — initial; pending — async (publication); error — recoverable; success with revert.
- **Validation behaviour:** transactional classification determines non-suppressibility on S-27, so reclassifying a category is a consequence-disclosing action naming what changes for recipients (FR-163, UX-65). **A mandatory system category cannot be reclassified at all** (task 49.3, 21 Sep 2026): code declares it, so the editor shows its classification as fixed rather than offering a choice the platform would refuse to obey. **Amended 8 Oct 2026** (project owner, task 51.2, `architecture.md` §12.5.6's task-51.2 row (5)): the outstanding-report notice's repeat interval and the deadline notice's lead times are edited here, each offered only on the category whose cadence code declares, and a publication that moves one discloses *when* recipients will hear, beside who and where. Email templates shall degrade to plain text and shall not depend on images or external CSS to be comprehensible (UX-66) — a template-level obligation this editor must enforce.
- **Exits:** A-08 records the publication.
- **Use cases:** UC-176.
- **FRs:** FR-173. **Also** FR-74 — their blocks name this screen.

### A-18 — Identity provider configuration

- **Purpose:** withdraw or rotate a provider without stranding users or redeploying.
- **Primary actors:** PA.
- **Archetype:** Editor — **built as §4.6's Record** (14 Sep 2026, task 67.11): §4.6 defines no Editor, and the layout below lists Record's fixed elements word for word.
- **Entry points:** console navigation; a credential expiry or leak.
- **Layout and regions:** editor per provider — identity header, grouped fields, explicit save, change attribution. **The providers as a list — name, state, the accounts using it, the last change — with the chosen provider's record in a dialogue over it, the choice in the URL** (UX-4). The record, its connection form included, is beside the list (project owner, 24 Sep 2026, task 170; §5.2's preamble).
- **Content and data shown:** registered providers with client credentials, requested scopes and redirect configuration; enabled or disabled state. (project owner, 14 Sep 2026, task 67.11): **the providers are the two FR-2 names**, each registered once it holds a client id; the requested scopes are shown read-only at FR-2's three, with the reason; **the client secret is shown as held or not held by the server — never a value — with the setting that holds it and that a change to it takes a restart**, so the screen says which half it edits rather than implying it edits both (the deferral in `architecture.md` §12.5.6's task-24 row, until task 154); **the accounts linked to the provider, and how many of them hold no other credential** — the one figure taken from the artboard; the operator and time of the last change.
- **Controls and actions:** register; enable; disable; rotate credentials. register is saving a provider's first client id; rotation is saving a new client id, while the client secret rotates in the environment until task 154; edit the issuer and the redirect addresses; save and cancel.
- **States:** loading — initial; **pending — a save, enable or disable in flight**; error — recoverable; **error — permission (a Billing Operator reaching the address, refused by `AdminRealmGuard`); error — conflict (another operator saved this provider first)**; success.
- **Validation behaviour:** disabling a provider is a consequence-disclosing action: it stops new registrations and links through that provider while leaving existing accounts able to authenticate by another credential, and the interface shall state which of the two it does (UC-70, FR-82, UX-70). Credential rotation happens here rather than through a redeploy. **Amended 14 Sep 2026** (task 67.11): the disabling confirmation names the provider, the accounts using it, and those with no other credential — who recover through a password reset, which gives them a first password (UC-09) — and states that nobody is signed out; **enabling is refused, with the reason, while the provider has no client id, no redirect address or no client secret held**; saving an enabled provider's settings is confirmed, because it changes live sign-in within seconds. **Declined from the artboard** (project owner, 14 Sep 2026): the national eID gateway and SAML (D-6 keeps enterprise SSO out of MVP); sign-in and failure counts, the degraded state and the connection test (the platform records no per-provider sign-in telemetry to draw them from); and the seven-day advance notice before disabling (a leaked secret cannot wait a week).
- **Exits:** the effect is visible on S-01.
- **Use cases:** UC-70.
- **FRs:** FR-82. **Also** FR-74 — their blocks name this screen.

---

### A-19 — My credentials

- **Purpose:** let an operator rotate their own password, second factor and recovery codes without another operator acting.
- **Primary actors:** PA, BO — **a Billing Operator holds the same password and mandatory second factor, and A-08 has no second-factor reset** (project owner, 14 Sep 2026, task 144).
- **Archetype:** Record.
- **Entry points:** **the account menu, for both roles** (project owner, 14 Sep 2026, task 151) — not the console navigation, which is drawn per realm, so a personal screen filed under one of its groups would read as that realm's work; a lost or replaced authenticator device; **A-01, after a recovery sign-in, arriving with a notice**.
- **Layout and regions:** Record archetype — identity header, grouped sections per credential, explicit save per section, change attribution.
- **Amended 22 Dec 2026 (project owner, task 294): on S-28's shape, as the design review drew it** (`A-19-credentials`). *Înapoi* stands above the title; then a card for each of the password, the second factor and the recovery codes, its heading and what stands at the left and its one act at the right, a pill saying whether it is in order. **One card is open at a time**: its act gives way to the form it opens, which takes the focus, and closing it gives the focus back; opening another card leaves the one before, an enrolment under way included. While a card's write runs, or a new set of codes is on screen, the other acts wait. *Înapoi* is the one way back, wherever the reader came from.
- **Content and data shown:** password state; second-factor state; how many recovery codes remain unspent **and when the set was issued — or that none has been, since this screen is the only thing that mints them** (task 144); **during re-enrolment, the Enrolment code component — the QR symbol beside the base32 secret it encodes** (§11.5).
- **Controls and actions:** change password, optionally terminating other sessions; re-enrol a second factor; issue or re-issue recovery codes. **Every one of them asks for the current password**, on the rule task 27.5 established for the tenant realm: a route that changes a credential from behind a session must not let a stolen session outlive the password its owner reaches for. **Here that includes the confirming step of a re-enrolment**, which carries the current password as well as the code (§12.5.6's task-144 row), so a stolen session alone never completes one — the card asks for it once, on opening, and keeps it until the enrolment ends (*one field for the three credentials until 22 Dec 2026, task 294*).
- **States** (UX-90's pass, task 151): **loading — initial**, for the recovery-code region only — the password and the second factor need no read, since every operator holds both; **empty — first use** — *no recovery codes issued*, a warning saying what they are for, the card's act issuing a set; **partial** — the recovery-code read failed while the password and the second factor stay usable, with a retry for that region alone; **error — recoverable** — a refusal as the api words it, in three parts (a wrong current password, a code that is not current, the attempt window spent); **success** — what changed and what comes next, standing until the next action begins; **enrolling** — the staged secret and its QR until a current code confirms it; **showing codes** — the new set, shown once, with *shown once* said before the list and an acknowledgement before it goes; **attention — no codes left** — a set issued and every code spent, a warning beneath the card's act, which issues a new one; **arrival after a recovery sign-in** — a notice naming how many codes remain, that a lost authenticator is set up again here, and that a new set replaces the old. **Not applicable, each for its reason:** empty — filtered and loading — refresh (there is no list and no poll); error — permission (every operator of either role holds credentials, and a lost session is A-01's to answer); read-only (none of UX-13's causes reaches a credential); offline / queued and pending — async (every action completes in its request and nothing queues); error — not found and error — not yet available (the address is the operator's own and always resolves).
- **Validation behaviour:** re-enrolment activates only on a confirming code, so a scan that silently failed cannot lock the operator out — the factor in force keeps signing them in until then. A recovery code is single-use and the remaining count is shown rather than the codes themselves. Consequence disclosure on *terminate my other sessions* (UX-70).
- **Exits:** back to the console home. A password change that terminates other sessions leaves this one live — FR-7's *other*, applied here.
- **Use cases:** UC-212.
- **FRs:** FR-80.

**Not on A-08, and not a variant of S-28.** A-08 manages other administrators (UC-87); this screen is the operator's own credentials, and the two answer different questions about different people. S-28 is the tenant equivalent and shares its *shape* but not its realm — NFR-65 keeps the credentials, tables and session disjoint, so the two screens are siblings rather than one screen with a flag.

### A-20 — Accept an administrator invitation

- **Purpose:** turn an invitation into an operator account holding its own credential and its mandatory second factor, without either passing through another person.
- **Primary actors:** PA, BO — the invitee, who holds neither role until this screen completes.
- **Archetype:** Focus.
- **Entry points:** the link in the invitation email A-08 sends — the only one. No navigation reaches it.
- **Layout and regions:** Focus fixed elements — single column, one primary action per step — inside the console's Focus layout, as A-01 is: the invitee should know which realm they are joining before typing anything, which the card's first line and its first sentence say (§5.2's preamble, 22 Dec 2026; the realm chip said it until then).
- **Content and data shown:** the invited address and realm; the password policy's requirements as the password is typed (OQ-51); **the Enrolment code component — the QR symbol beside the base32 secret it encodes** (§11.5); the confirming code.
- **Controls and actions:** set a password; scan or type the secret; confirm with a current code, which creates the account; continue to A-01.
- **States:** loading — initial (the link is being read); ready; **enrolling** — the staged secret and its symbol, until a code confirms them; error — recoverable (a password the policy refuses, a code that is not current); error — not acceptable (the link expired, was revoked, was replaced by a resend, or was already used — each stated as what happened, and that a Platform Administrator can send a new invitation); error — system; success (the account exists; continue to sign in).
- **Validation behaviour:** **the account exists only once the code confirms** — a scan that silently failed creates nothing, which is A-19's and S-28's rule for the same reason. UX-108 applies: no cognitive function test, and paste and password managers work. The link is single-use and lives 24 hours from when it was last sent (§12.5.6's task-67.4 row).
- **Exits:** A-01, where the new operator signs in with the password and factor just set — the one path that records a sign-in, so acceptance issues no session of its own.
- **Use cases:** UC-87 (the invitee's half of account creation); UC-68's precondition, *an elevated administrator account exists with MFA enrolled*.
- **FRs:** FR-80, FR-75.

**A screen of its own, not a step of A-01.** A-01 admits someone who already holds a credential; this one creates the credential, and the two share a layout and nothing else. **Added 13 Sep 2026 with task 67.4**, when the project owner chose invitation over a handed-over secret: a password and a TOTP seed shown to the inviting operator would pass a credential through a second person, which is the thing UC-68's "elevated credentials are held apart" exists to prevent.

### A-21 — The platform operator

- **Purpose:** keep the facts the legal documents state about who runs the platform true without a release.
- **Primary actors:** PA.
- **Archetype:** Record — **no artboard exists**, so the layout is Record's fixed elements as A-19 draws them (added 13 Oct 2026, project owner, task 75).
- **Entry points:** console navigation (§4.7).
- **Layout and regions:** identity header with a lede saying where the facts are shown; one group of four fields; explicit save and cancel; change attribution — the operator and the time of the last change, or that the values in force are the platform's starting values.
- **Content and data shown:** the operator's registered name, IDNO, registered address and data-protection contact (an email address) — the controller the terms of service and the privacy notice name (`architecture.md` §12.5.6's task-75 row (7)). Each is one value as registered, not per locale.
- **Controls and actions:** edit the four; save; cancel, which restores the values in force.
- **States:** loading — initial; error — recoverable (a refusal as the api words it: a blank field, an IDNO whose shape or check digit is wrong, an address that is not an email address, a save identical to what is in force); **error — permission** (a Billing Operator reaching the address, refused by `AdminRealmGuard`); **error — conflict** (another operator saved first — the form reloads with their values); pending — a save in flight; success. **Not applicable:** empty (the seed always holds values, and with none readable the read answers *unavailable*, the recoverable error).
- **Validation behaviour:** the IDNO is checked by the same rule a reporting entity's is (`packages/validation`), at the field and again at publication. **A save changes the published documents within seconds**, and the screen says so beside the save; it does not version them (the task-75 row (7)). Each save is a row in the system audit log, read on A-08.
- **Exits:** the effect is visible on S-30's terms of service and privacy notice.
- **Use cases:** none of its own; it maintains what UC-178's documents name.
- **FRs:** FR-205.

### A-22 — Support requests

- **Purpose:** let support say where each request stands — answered, closed, or with support again — so the sender sees it on S-34 and the median reply time S-34 shows is counted from it; and, since 14 Dec 2026 (task 196), record the data-subject requests among them once carried out, and read those records for the six years they are kept; and carry out an erasure (task 197) or a member's data export (task 198) among them.
- **Primary actors:** PA — read and mark under `support_requests.manage`, which the support role holds (`architecture.md` §12.5.6's task-239 row (5)); erase, export, record and read the data-subject requests under `data_subject_requests.manage`, the same role's (the task-196 row (1)).
- **Archetype:** Index — **no artboard exists**, so the layout is Index's fixed elements as A-08's log draws them (added 2 Dec 2026, project owner, task 239).
- **Entry points:** console navigation (§4.7).
- **Two views (14 Dec 2026, project owner, task 196):** the screen's first control is a segmented pair, *Requests* and *Data requests*, held in the address (`?view`), *Requests* first. An operator holding one permission of the two sees the other view's refusal in place, not a missing control. What follows describes *Requests* unless it says otherwise.
- **Layout and regions:** identity header with a lede saying the sender sees the status in the help centre, the median is counted from these marks, and the question itself is in support's mailbox, found by the reference; the status as four toggles — every one, with support, answered, closed; then the table, paged.
- **Amended 22 Dec 2026 (project owner, task 294): as the design review drew it** (`A-22-support-requests`, `A-22-data-requests`). The two kinds are the screen's tabs, beneath its title, and the status filter stands beneath them, above the list. A request's two marks and its ⋯ share one row, and two below 1280 px, where one would leave the request no room.
- ***Data requests* — layout and content:** a lede saying the list holds what was done for each data request, that each record is kept six years and names no one, and that the request is found by its reference; then the table, newest recorded first, paged — the reference; the kind (access, rectification, erasure, portability); the day it arrived, the day it was fulfilled, and *late* beside it where that was past the thirtieth day, with that day; the categories it was carried out on, and on an erasure those kept; when it was recorded. A record that was corrected is marked *replaced*, and the one that corrects it says which record it corrects. No person is named, since none is recorded.
- **Content and data shown:** each request's reference; its first line, cut at 80 characters, with the sender's name and the organization it was sent for, or that a visitor sent it; its topic; when it was sent; its status with its colour beside the word, and since when. The question in full, the address and the attachments are not shown — they stay in support's mailbox.
- **Controls and actions:** the status filter, held in the address; on each row the two statuses it does not stand at — *Answered*, *Close*, *Reopen* — each acting at once, its accessible name naming the reference; the page and its size. **On a request's row, *Record data request…*** (task 196), in the row's ⋯ menu; **on a record that stands, *Correct…***. Both open one form in a dialogue: the reference — carried in and read-only from a request's row, editable on a correction, since the wrong ticket is one of the mistakes a correction mends; the kind; the day it was fulfilled; the categories as boxes, under the words the kind gives them (*What was disclosed*, *What was corrected*, *What was erased*, *What was exported*); and on an erasure a second set, *What was kept*. A category ticked in one set is not offered in the other. The arrival day is shown as information on a correction and is never asked. **Between that and the last, *Export account data…*** (task 198): a dialogue saying what the file holds, by category; that each change in it says when, where and to what kind of thing it was made but not what was typed, which the reply should tell the person; that the file goes attached to the reply to the request's address, is kept nowhere and can be downloaded again; and that downloading it records the request as carried out today. Where the request was sent signed out, the same box an erasure asks for. *Download the file* saves it, with no second confirmation, since it takes nothing from anybody. **Last in a request's ⋯ menu, *Erase account data…***, drawn destructive (task 197): a dialogue saying what the erasure would do before it offers to do it — what will be erased and what is kept, by category; that the address has no account and only what is recorded under it goes, where that is so; and the organizations it would leave with nobody in them, by name. Where the request was sent signed out, a box to tick: the person confirmed it, answering from that address. *Erase…* then opens the consequence dialogue (UX-70, UX-71), whose confirmation erases. Nobody is named and no address is typed or shown: whose data it is follows from the request.
- **States:** loading — initial; loading — refresh (the previous page stays readable); error — recoverable (the read failed, with a retry); **error — permission** (roles without the permission, refused by the api); empty — first use (no request yet; in *Data requests*, none recorded yet, saying where one is recorded from) and empty — filtered (none at the status chosen, with *show every request*); pending — a mark in flight, the pressed row busy and every other mark waiting; error — a refused mark above the list, as the api words it, which leaves after a while; success — the row's status changes; a recorded or corrected data request closes the dialogue on *Data requests*, its record first in the list, and a refused one keeps the dialogue open with the api's words above the fields, which leave after a while. **The erasure's dialogue** (task 197) loads what it would do and offers nothing until it has; where an organization holds it back it names that organization, says to have someone promoted there first, and offers no erasure; where one is already on record it says so; carried out, it closes on *Data requests* with its record first; refused, the api's words stand in the dialogue and what it would do is read again. **The export's dialogue** (task 198) reads nothing before it is asked to: its button is busy while the file is made; the file saved, it closes on *Data requests* with the request's record in the list; refused, the api's words stand in the dialogue, nothing is saved, and they leave after a while.
- **Validation behaviour:** the form requires a kind, the day and at least one category — on an erasure, at least one kept — and refuses a day after today at the field; the api refuses a day before the request arrived, a second record for a ticket and kind already recorded, and a correction that changes nothing. An erasure asks for the confirmation box at the field where one is shown, and the api judges the rest again when it runs: whose data it is, and whether an organization holds it back. Any status may follow any; marking a request with the status it holds is refused. The first time a request is marked answered is kept, whatever follows, and is what the median counts to. Each mark is a row in the system audit log, read on A-08.
- **Exits:** the effect is visible on the sender's S-34.
- **Use cases:** UC-182, the support half — answering the request a reader sent, recording a data-subject request once carried out (task 196), and carrying out an erasure (task 197) or an export (task 198).
- **FRs:** FR-212, FR-207; the decisions are `architecture.md` §12.5.6's task-239, task-196, task-197 and task-198 rows.

### A-23 — What readers search for

- **Purpose:** show the content team what readers of the help centre look for and do not find, and let them choose the searches S-32 offers as *Others searched for*.
- **Primary actors:** PA — read under `content.edit`, choose and remove under `content.publish` (`architecture.md` §12.5.6's task-232 row (4)).
- **Archetype:** Index — **no artboard exists**, so the layout is Index's fixed elements as A-06 and A-03 draw them (added 1 Dec 2026, project owner, task 232).
- **Entry points:** console navigation (§4.7).
- **Layout and regions:** identity header with a lede saying nobody who searched is named and searches are kept twelve months, the window's two days in Chișinău, and the help language as three toggles; then three regions — the searches shown as *Others searched for*, each with the recorded words it was chosen from and when, and *Remove*; *Searched most*, a table of words, searches, articles the latest search found, the latest search's time and the row's action; *Unanswered*, a table of words, how many times, how many readers sent, the latest time and the row's action.
- **Content and data shown:** the last 30 days in Chișinău for one help language — searches grouped by their folded words (marks stripped, lower-cased), most first, at most 50 a list; the unanswered are searches that found no article together with what readers sent from S-32's *Nothing here answered it?*. No reader, account, organization or address is shown, since nothing recorded names one.
- **Controls and actions:** the help language; *Show to readers* on a listed search, opening a dialogue whose one field starts from the recorded words for the operator to write as readers will read it — marks and capital restored — and *Show*, which puts it on S-32 at once; *Remove* on a shown search, at once. A search already shown reads *Shown* in place of its action. An operator without `content.publish` sees the lists and no action.
- **States:** loading — initial; error — recoverable (the read failed, with a retry); **error — permission** (roles holding no content permission); empty, per region (nothing searched in the window; every search found something and nobody sent; nothing shown); pending — a choice or a removal in flight; error — a refused choice in the dialogue, as the api words it (words nobody searched in the window, a sixth search, words shown already), and a refused removal beneath the list, which leaves after a while; success — the list changes.
- **Validation behaviour:** a search is chosen only from words searched in that language in the window, at most five a language, one per words; the label is 1 to 200 characters. Each choice and removal is a row in the system audit log, read on A-08.
- **Exits:** the effect is visible on S-32 for a signed-in reader reading in that language.
- **Use cases:** UC-236 (added 3 Dec 2026, project owner, at Stage 4's close: built with none of its own, which UX-7 forbids).
- **FRs:** none names it; the decisions are `architecture.md` §12.5.6's task-232 row.

### A-24 — The platform's status

- **Purpose:** let operations tell readers of the help centre how the platform is doing, and of maintenance ahead, without a release.
- **Primary actors:** PA — read and publish under `platform_status.publish`, which the operations role holds (`architecture.md` §12.5.6's task-233 row (6)).
- **Archetype:** Record — **no artboard exists**, so the layout is Record's fixed elements as A-21 draws them (added 1 Dec 2026, project owner, task 233).
- **Entry points:** console navigation (§4.7).
- **Layout and regions:** identity header with a lede saying the status is the team's statement, not a measurement; change attribution — the operator and time of the last publication, the platform's starting status, or that none readable is in force; one group of fields with an explicit publication.
- **Amended 22 Dec 2026 (project owner, task 294): two columns, as the design review drew it** (`A-24-platform-status`). The form is a card: the state as three options, a message row per language with a rule at its edge, and planned maintenance behind a checkbox that says what it does. Beside it, what S-32's reader will see as the form stands, and what is published now; beneath the form where the frame has no room for both.
- **Content and data shown:** the state — operating normally, degraded or an outage — each with what readers will see; the message in Romanian, English and Russian; planned maintenance, a start and an end, each a day and a 24-hour time in Chișinău whatever the browser's zone.
- **Controls and actions:** choose the state; write the messages; announce a maintenance window or not; publish; cancel, which restores the status in force.
- **States:** loading — initial; error — recoverable (the read failed, with a retry; a refusal as the api words it: a window ending before it starts or already over, a publication identical to what is in force); **error — permission** (an operator whose roles do not hold the permission, refused by the api); **error — conflict** (another operator published first — the form reloads with their status); pending — a publication in flight; success. **Not applicable:** empty (the seed always holds a status; with none readable the attribution says so and the form publishes one).
- **Validation behaviour:** a state is chosen; each message is at most 500 characters; an English or a Russian message needs the Romanian one (row (3)); a window's four parts are each given, the times 24-hour — at the field, and again by the api. **A publication reaches S-32 within seconds**, which the screen says beside it; each is a row in the system audit log, read on A-08.
- **Exits:** the effect is visible on S-32 for a signed-in reader.
- **Use cases:** UC-237 (added 3 Dec 2026, project owner, at Stage 4's close: built with none of its own, which UX-7 forbids).
- **FRs:** none names it; the decisions are `architecture.md` §12.5.6's task-233 row.

## 6. Key interaction patterns

Patterns are defined once here and referenced from the screen specifications. This section carries the substance of the specification.

### 6.1 The report authoring wizard

**UX-9** The wizard shall present the report's sections as a persistent, always-visible list with a per-module state indicator, and shall permit free navigation between them. Sequence is guidance, not a gate — except that **B1 shall be completed before any conditional module is presented**, because B1 answers determine applicability (UC-19, P2). The list holds eleven or twenty sections depending on the report's scope flag (D-A; `problem_overview.md` OQ-12, 25 Aug 2026), and B1's precedence gates C's conditional sections for the same reason it gates B's.

**UX-10** Opening a report shall place the user at the module where work last happened and, where nothing has been answered, at the first incomplete step — never at the beginning (UC-18, UC-36). FR-39's restored position and this rule are one rule (project owner, 2 Sep 2026, task 35.3; `architecture.md` §12.5.6).

**UX-11** Each module step shall show, without scrolling: the module name in plain language alongside its standard reference (`B8 — Workforce characteristics`), its completion and validation state, and how many fields remain outstanding.

**UX-12** A module shall be completable in any order internally, and shall never block on an adjacent module's data. Where a value is derived elsewhere (B3 from the calculator), the field shall show its provenance and a route to the source rather than being disabled without explanation.

**UX-13** Read-only mode — a locked period (UC-57), a view-only membership, or a suspended entitlement (UC-142) — shall use the *same* layout as edit mode with affordances removed and a persistent banner stating which of the three causes applies and what restores editing. Three different causes shall never produce one indistinguishable read-only screen.

The eleven Basic Module steps, with their conditional dependencies, are:

| Step | Module | Conditional behaviour |
|---|---|---|
| B1 | Basis for preparation | Drives applicability for every subsequent module; pre-populated from entity master data (FR-27) and editable in place |
| B2 | Practices, policies and future initiatives | Principal narrative module with structured yes/no anchors |
| B3 | Energy and GHG emissions | Normally derived from the carbon calculator (§6.8); completable by direct entry |
| B4 | Pollution | Commonly resolves to not-applicable **by rule** (FR-28, VSME ¶13), which asks for no rationale (§6.5) |
| B5 | Biodiversity | Applicability is site-driven from the B1 site geolocations |
| B6 | Water | Sector-driven relevance, resolved by rule; VSME carries no materiality assessment, so there is no determination to document (amended 9 Sep 2026, task 36.13) |
| B7 | Resource use, circular economy and waste | Narrative and quantitative content captured together |
| B8 | Workforce characteristics | Employee turnover appears once B1 headcount reaches 50 or more |
| B9 | Health and safety | Zero is an affirmative disclosure (`nil_return`) |
| B10 | Remuneration, collective bargaining and training | Unadjusted gender pay gap appears once B1 headcount reaches 150 or more |
| B11 | Corruption and bribery | Nil return is an affirmative disclosure (`nil_return`) |

### 6.2 The disclosure field

The single most-repeated component in the product. Its anatomy is normative.

```
┌────────────────────────────────────────────────────────────────┐
│ Label (plain language)                          [state marker] │
│ Help text — one or two sentences, plain language               │
│ ┌──────────────────────────┐ ┌──────────┐                      │
│ │ value input              │ │ unit     │  ← unit fixed or     │
│ └──────────────────────────┘ └──────────┘    chosen, never free│
│ Prior period: 1 240 MWh  ·  [Carry forward]   ← where a prior  │
│ ⓘ state message: what / consequence / action    period exists  │
│ [Mark not available ▾]                        ← always present │
│ ⌄ Why this is asked · standard reference · example             │
└────────────────────────────────────────────────────────────────┘
```

This anatomy is the source's only screen-level layout diagram. The field-level conventions it implies are stated in §7.

### 6.3 Conditional and dynamic field applicability

**UX-26** Conditional fields (turnover at ≥ 50 employees, gender pay gap at ≥ 150, site-driven biodiversity, sector-driven water) shall appear and disappear live as B1 answers change (UC-26, UC-28, UC-81).

**UX-27** When a field appears or disappears, the change shall be announced — a brief, non-modal, dismissible explanation naming the B1 answer that caused it. Fields shall not materialise silently; an unexplained new required field at deadline reads as a system fault. **Cross-logged 9 Oct 2026 (task 95, `architecture.md` §12.5.6's task-95 row (1)):** every rule's field is in another module than its B1 driver, so the explanation is a dismissible note at the field, read off each step read — one per cause, naming the B1 answer and linking to it — and a dismissal is forgotten when the field is next seen not asked, so the note returns with the field. An unanswered field that stops applying is not announced; the module list says why a module asks less. **Cross-logged 29 Oct 2026 (task 80.1, `architecture.md` §12.5.6's task-80.1 row):** a follow-on's question can be in the same module as the field it brings, or in another than B1 — C6's policy on C6, B2's target for C2 — so the note names the answer by where it is, *in B2* or nothing on its own step, and links to it in its module; *the B1 answer* reads *the answer* wherever the driver is not B1's.

**UX-28** Where a conditional field disappears after being answered, the entered value shall be retained and restored if the condition returns, and the user shall be told it has been retained rather than discarded. **Cross-logged 9 Oct 2026 (task 95, `architecture.md` §12.5.6's task-95 row (2)):** the telling is a notice where the hidden field stood — its label, why it is hidden, that the answer is kept and returns with the condition, and the kept answer — with no control, so the field itself stays not rendered (task 36.9).

### 6.4 Validation presentation and finding-to-field navigation

Eight terminal states. They are a design vocabulary, not merely a data enum.

Marks and colour roles below are from the delivered visual layer (18 Aug 2026, §11.3). **Every state carries a mark, a text label and a colour role** — remove the colour and the state still reads, which is what makes the monochrome print layer possible and what UX-23 requires.

| State | Mark | Meaning to the user | Field treatment | Colour role | Counts as resolved? |
|---|---|---|---|---|---|
| `ok` | ✓ | Answered and coherent | Neutral, no marker in the field itself | `state.ok` | Yes |
| `missing` | ! | Required and unanswered | Attention marker, non-alarming — nothing is wrong yet | `state.attention` | No |
| `inconsistency` | ≠ | Conflicts with another value | Warning, with a link to the conflicting field | `state.warning` | No |
| `error` | × | Violates a rule outright | Error, blocking within the field | `state.error` | No |
| `invalid_url` | × | Address is not a well-formed absolute URL (*amended 5 Oct 2026, 182/25: the form of the address is checked, and the address is never reached*; *7 Oct 2026, task 40: absolute means an `http` or `https` scheme and a host, so a bare `www.` address is invalid where the template accepts it*) | Error role, failing URL shown verbatim | `state.error` | No |
| `not_available` | — | Declared unavailable with reason | Reasoned marker, reason shown inline | `state.reasoned` | Yes — reasoned |
| `not_material` | ⊘ | **Unreachable since 9 Sep 2026** (task 36.13): VSME permits no omission on materiality grounds, so nothing writes this state. It remains in the vocabulary and the migration's `CHECK` because a `CHECK` is frozen history. The section omission it used to describe is now a **B1 disclosure** (FR-31), not a field state | — | `state.reasoned` | Yes — reasoned |
| `nil_return` | 0 | Affirmatively zero | Neutral, labelled as an affirmative zero — **never an empty box** | `state.neutral` | Yes |

Eight design states, **six colour roles** — `error` and `invalid_url` share one, `not_available` and `not_material` share another. That is deliberate: colour carries severity, the mark and label carry identity.

**UX-20** Validation state shall be shown inline at the point of entry *and* rolled up per module and per report (UC-37, UC-38). Neither presentation replaces the other.

**UX-21** The roll-up shall discount modules declared omitted as classified or sensitive information, so a legitimate omission does not depress the completion figure (UC-38). (FR-31)

**UX-22** Every finding shall be a link that moves focus to the originating field, scrolls it into view, and displays the rule explanation (UC-39). Silent scroll without focus movement is a failure of §10.

**UX-23** Colour shall never be the sole carrier of state (§10.2). Each state has an icon, a text label and a colour role.

**UX-24** Validation shall be runnable at any completeness and shall be idempotent (UC-40). The interface shall present it as a working tool, not a pre-export gate — the primary control is *check my report*, not *submit*.

**UX-25** Export shall be permitted with unresolved findings after an explicit warning listing what is unresolved, and the gaps shall appear visibly marked in the produced document (UC-42, FR-44, BR-VAL-4; OQ-8).

> **Vocabulary note — resolved 18 Aug 2026 (OQ-4). The machine states are canonical.** UC-37 and FR-40's enum is the contract: it is the API value, the stored value and the name used in `packages/contracts`, normalised to `SCREAMING_SNAKE_CASE` on the wire. The eight design states above remain the design vocabulary and become presentation labels derived from it, with the mapping declared once in `packages/contracts` and nowhere else.
>
> Reconciling the two exposed that the eight-state list is not a superset of six — it **conflates three different axes**, and separating them is the substance of this decision:
>
> | Design state | Canonical home |
> |---|---|
> | `ok` · `missing` · `inconsistency` · `error` · `invalid_url` · `not_available` | `ValidationState` — `OK`, `MISSING_VALUE`, `VALUE_INCONSISTENCY`, `ERROR`, `INVALID_URL`, `NOT_AVAILABLE`. Six field-level validation outcomes (UC-37, FR-40) |
> | `not_material` | **Not a field validation state, and since 9 Sep 2026 not a state at all** (task 36.13) — what the roll-up discounts is a section declared omitted as classified or sensitive, which is a B1 disclosure. Historically: section-level materiality (FR-41, UX-21). Its own enum, on the module, not the field |
> | `nil_return` | **Not a validation state.** An affirmative zero is a property of the *answer*, not of its validation — a field carrying `nil_return` is `OK`. Belongs to answer semantics (UX-119's zero-versus-gap distinction) |
>
> The practical consequence is that a field can be `OK` *and* an affirmative zero *inside* a module declared omitted, which the flat eight-state enum could not express — it forced one of the three to win. §6.4's table stands as the design's presentation contract; §10's requirement that each state carry an icon, a label and a colour role applies to all eight as displayed, across all three axes.
>
> **Amended 5 Oct 2026** (project owner, task 182, 182/17). *The stored value* above is the **answer** axis only: a value row's `state` holds `ok`, `nil_return` or `not_available`, and the other design states (`missing`, `inconsistency`, `error`, `invalid_url`) are verdicts that live in the findings table and nowhere else. A value is always stored; an error is a finding about it. The verdict members the row's database check still lists are frozen history, and nothing writes them.

### 6.5 Omitted, not applicable, not available

**UX-29** Declaring a section omitted as classified or sensitive information (UC-30) shall be reversible, and shall visibly change the module's state in the module list to a distinct third value — neither complete nor incomplete. No rationale is asked (project owner, 9 Sep 2026, task 36.13): VSME permits no omission on materiality grounds (¶19, ¶21), and ¶24(b) asks only *which* disclosure was omitted, which the declaration itself states. The third state and the reversibility are unchanged and are what this rule is for.

**UX-30** The declaration shall be presented as a statement a third party will read in the export, and the interface shall say so at the point of entry. This is the difference between a stated omission and an evasion. What a reader sees is the omission itself, listed in B1 under ¶24(b) (project owner, 9 Sep 2026, task 36.13). The obligation this rule carries — *say so at the point of entry* — is unchanged and is the half that had to be built. **Cross-logged 9 Oct 2026 (task 94, `architecture.md` §12.5.6's task-94 row):** the statement is the declaration field's own help, which the platform authors and keeps platform-authored in every taxonomy version, rather than a notice the screen shows in the help's absence.

### 6.6 Prior-period comparatives and carry-forward

**UX-31** Where a prior period exists, its value shall be shown adjacent to the current input at the point of entry, not in a separate comparison view (UC-45).

**UX-32** Carry-forward shall be a per-field action with an optional module-level bulk action, and every carried value shall remain visibly marked as carried until edited or explicitly confirmed (UC-46). **Amended 5 Oct 2026** (project owner, task 182, 182/29): *explicitly confirmed* is a per-field confirm action on a carried value, which rewrites it unchanged with the mark cleared. **As built (task 191):** the confirm sits in the field's message line, after a sentence saying what the mark means — *carried forward from last year and not edited; it stays marked until you change it or confirm it still holds* — as `EasyESG Reporting Core.dc.html` draws the field's carried variant; it is offered where the value can be written and nothing of the field is unsent, and a finding on the same field comes first.

**UX-33** A year-over-year movement beyond a configured proportional threshold shall raise an `inconsistency`, not an `error` — the movement may be real. The message shall state both values and the change.

### 6.7 Autosave, offline queueing and draft recovery

**UX-34** There shall be no save button in the wizard. Values persist on blur or step change (UC-35).

**UX-35** Save state shall be continuously visible in one fixed location with four states: *saved*, *saving*, *queued — no connection*, *failed*. The indicator shall be text-labelled, not an icon alone, and shall be announced to assistive technology on change (§10.4).

**UX-36** Acknowledgement shall follow durable commit, not optimistic local state, within the p95 ≤ 250 ms budget. Where the budget is exceeded the indicator shall move to *saving* rather than showing a false *saved*.

**UX-37** Offline changes shall queue locally and retry. The user shall be warned while anything is unsynced, and shall be warned again — with a chance to cancel — on any navigation away, sign-out or organization switch that would abandon a queue (UC-06, UC-35).

**UX-38** Session expiry shall not lose work: on re-authentication the user returns to the exact screen and record, and queued changes are submitted (UC-07). Inside the report wizard (S-07), re-authentication shall be presented inline over the preserved context and the wizard never left (task 92; project owner, 5 Oct 2026, task 182). Everywhere else — a reload, a typed address, the global tier's links, any screen's read answered with an ended session — the user is redirected to sign-in carrying the address as `?return=` and returns to it on re-authentication (task 161) — by way of S-28 when the second factor was answered with a recovery code, whose arrival notice offers the address as its way on (task 190). 

**UX-39** Resumption shall restore field values, wizard position and validation state on any device (UC-36). **Cross-logged 2 Sep 2026 (task 35.3):** field values and position are restored from the store — position as the module where work last happened, per report; validation state is recomputed by task 41's validation rather than resumed, which FR-43's idempotent validation makes equivalent (`architecture.md` §12.5.6).

### 6.8 The carbon calculator

**UX-40** The calculator shall accept consumption **in the units of the user's own invoices**, by source and by site (UC-32). Unit conversion is the system's work, never the user's.

**UX-41** Raw inputs shall remain visible and editable after calculation, presented as the permanent record they are — the assurance trail depends on them.

**UX-42** Results shall be shown with their derivation available in one step: input → conversion → factor applied → result, naming the factor set version (UC-33).

**UX-43** An override (UC-34) shall require a reason, shall display the superseded computed value alongside the substituted one, and shall carry an attribution marker into the preview and the export. An unexplained substituted figure shall never be presentable.

**UX-44** Where a factor set is updated after a result was computed, the report shall show a non-blocking notice naming the pinned version and offering recalculation. A filed figure is never silently restated (P7).

### 6.9 Preview and export flow

**UX-45** Preview shall be a faithful rendering of the export — same content, same order, same marked gaps — not an approximation (UC-41).

**UX-46** Export shall be presented as an asynchronous job from the first interaction: the user requests it, receives immediate acknowledgement with a place to watch, and may leave the screen. Where a job exceeds 30 s the result is delivered by notification (§8.5).

**UX-47** The export dialogue shall require two decisions and no more: **format** (PDF · EFRAG Excel) and **language** (independent of interface language, UC-48). Where a language whose VSME labels are platform-authored is selected, the dialogue shall state that those labels carry no official EFRAG standing, and shall recommend the language that does for a bank or EU buyer. At `2026-05-01` English alone carries official standing: of the taxonomy's 23 label linkbases twelve carry labels, and `ro` holds none (project owner, 31 Aug 2026; task 33.2; `problem_overview.md` OQ-5). The rule names *which labels are official* rather than locales, because EFRAG ships the `ro` linkbase as a file it may fill; NFR-12's quarterly watch re-checks it, and task 33.2's extractor fails if a stub becomes populated.

**UX-48** Where a report is pinned to a superseded taxonomy version, the dialogue shall offer migration or export-against-original with an explicit notice, and shall not proceed silently (UC-43). **Amended 5 Oct 2026** (project owner, task 182, 182/35): a migration run is the Platform Administrator's act (FR-69), so the *offer* of migration is the notice that the platform runs migrations and organizations are told when (FR-70), and the dialogue offers the export against the original version now.

**UX-49** Export history shall show format, language, taxonomy version, timestamp and generating user, and every prior artefact shall remain re-downloadable exactly as distributed (UC-44).

### 6.10 Entitlement, quota and read-only

**UX-50** A quota block shall state the limit reached, what the current plan allows, current consumption, and the upgrade path — in that order (UC-150). "Upgrade to continue" alone is non-compliant with NFR-79.

**UX-51** Reporting work in progress shall never be lost to a quota block, and a started report shall always be finishable and exportable (UC-150). Quota gates apply at creation boundaries, never mid-task.

**UX-52** Approaching-limit warnings shall appear against the counter in context (UC-66, UC-149), before the limit, not only as a notification.

**UX-53** Before any entitlement reduction — downgrade, cancellation, lapse — the interface shall list **by name** the entities and reports that will become read-only under the deterministic retention rule (UC-101, UC-151, NFR-80). Nothing is deleted, and the interface shall say so explicitly, because "downgrade" is otherwise read as "data loss".

**UX-54** Suspension (UC-142) shall keep previously generated documents downloadable, and shall state the exact amount, the date, and the single action that restores service.

### 6.11 Checkout and the external payment round-trip

**UX-55** The order summary shall show net, VAT rate and basis, gross, and currency before confirmation (UC-112).

**UX-56** Payment rails shall be presented with availability reasons. Where MIA is excluded because the total exceeds the configured ceiling, the option shall be shown as unavailable **with the reason**, never omitted (UC-112, P8).

**UX-57** The hand-off to an external provider shall warn the user they are leaving, name the provider, and state what returns them. The platform shall never imitate a payment form — no card fields exist anywhere in the product (PCI SAQ-A).

**UX-58** The return path shall be designed for all four outcomes: success, failure, cancellation and **abandonment mid-challenge**. An order shall survive the round trip without duplication, and a user returning to an indeterminate state shall see *pending*, with what happens next and when, rather than an error (UC-117).

**UX-59** The bank-transfer path shall present the payment reference as the single most prominent element, copyable in one action, alongside the proforma and the consequence of omitting the reference (UC-121).

**UX-60** Saved-card consent (UC-118) shall be an explicit, separately-recorded act, distinct from paying once, and worded as a recurring authorisation.

### 6.12 The notification centre and notification model

**UX-61** Every SYS use case shall terminate in a named destination: the notification centre, an admin exception queue, or a visible state change on the affected object. No system action shall be invisible to the humans it affects.

**UX-62** The notification centre shall be persistent storage with an unread count visible from any screen — not transient toasts (UC-165). A notice raised while the user was signed out is waiting on return.

**UX-63** Every notification shall be a link to the object that raised it (UC-166, P6).

**UX-64** Read state shall be per-user; one recipient reading an organization-wide notice shall not clear it for colleagues (UC-167).

**UX-65** Preferences shall be per category, per channel, and transactional categories — security, account, invoice delivery, payment failure, service restriction, and the advisor access notices — shall be shown as mandatory and non-disableable, with the reason stated (UC-168). **Amended 5 Oct 2026** (project owner, task 182, 182/130): FR-163 is the authority, and the advisor access notices (FR-203) join them.

**UX-66** Email shall render in the recipient's own language, degrade to plain text, carry a working unsubscribe on optional categories only, and shall not depend on images or external CSS to be comprehensible. **Applied 24 Oct 2026** (project owner, task 225): an email is the brand band — the ring mark and the wordmark on `--pine-800` — over a white card holding the category's name, a heading, the wording, one full-width `--pine-600` button with the link written out beneath it, and the footer; an HTML part composed with its plain-text part from one set of catalogue parts, inline styles and table layout only, the ring mark its one image, embedded (FR-169 behaviour 4; `architecture.md` §12.5.6's task-225 row). The template anatomy lives in `apps/api/src/infrastructure/adapters/email/templates/`.

**UX-67** Transient toasts are permitted **only** for confirmation of a user's own immediate action, shall never carry information available nowhere else, and shall never be the sole carrier of an error. **Scope stated 28 Sep 2026 (project owner):** a submit's message in an Expiring callout (§8.1's Success row) is not held to this requirement — a message the server repeats on every submit leaving after its dwell is the system's normal behaviour. The next submit brings it back.

### 6.13 Traceability and change history

**UX-68** Field-level history — who, when, previous value — shall be reachable from the field itself, not only from a separate audit screen (UC-47).

**UX-69** History shall remain attributed to users removed from the organization; removing access shall never erase the trail (UC-63), and the interface shall state this at the point of removal.

### 6.14 Destructive and irreversible actions

**UX-70** Every destructive, overwriting or irreversible action shall require explicit confirmation that **names the specific object and the specific consequence** (NFR-80). Generic "Are you sure?" is prohibited.

**UX-71** Actions that are irreversible by law or design — issuing an invoice, consuming an invoice number, locking then reopening a period, publishing a content set, executing a migration run — shall be visually and verbally distinguished from ordinary actions, and shall state the compensating mechanism where one exists (a credit note, a revert, a preserved pre-migration state).

**UX-72** Reopening a locked period shall require a stated reason and shall display, thereafter, that the period was reopened (UC-58) — an amendment must look like an amendment.

---

## 7. Form and input design conventions

### 7.1 Field anatomy and required elements

Every disclosure field follows the anatomy in §6.2: plain-language label, state marker, help text, value input, unit, prior-period comparative with carry-forward where a prior period exists, state message, the always-present "not available" declaration, and progressive disclosure carrying the rationale, standard reference and example.

### 7.2 Units

**UX-14** Every quantitative field shall carry an explicit unit, either fixed by the taxonomy or chosen from a constrained list. Free-text units are prohibited — they are the primary source of unusable ESG data.

Units the standard requires are captured as such: MWh for energy, tCO₂e for emissions, m³ for water, kilogrammes or tonnes for mass, hectares or km² for area, and the hazardous/non-hazardous split for waste (FR-29). Headcount and FTE are not units the standard states (project owner, 9 Sep 2026, task 36.9): they are B1's admitted *bases* for a count (`TypeOfNumberOfEmployees`), a disclosure, and B8's counts carry no unit — OQ-22. Derived intensity figures are computed, not typed. In the calculator, the user enters the unit their own invoice uses and conversion is the system's work (UX-40).

**Cross-logged 8 Sep 2026 (task 91.4), amended 22 Dec 2026 — every quantity the standard measures now has its unit.** EFRAG states admitted units in a `measurementGuidance` label role: **25 elements fix one unit** (shown) and **13 admit several** (chosen from). **Two more take theirs from EFRAG's Digital Template** (project owner, 22 Dec 2026, OQ-22): `EnergyConsumptionFromFuels` and `EnergyConsumptionFromSelfGeneratedElectricity` are in **MWh**, which the template says over their rows and the label role leaves out. The remaining **38 of the 78 quantitative elements** state none, and they are counts, averages, ratios, rates, percentages and money: they render and store no unit, and a unit the standard does not state is never invented for one. The four intensity elements are correctly excluded: their guidance is a *ratio* in prose, and *derived intensity figures are computed, not typed*.

### 7.3 Required, optional and conditional

Applicability is resolved before display, never validated after entry (P2). A field is therefore in exactly one of three conditions:

| Condition | Presentation |
|---|---|
| Applicable and required | Shown; `missing` until answered; counts against the module's outstanding count (UX-11) |
| Applicable and conditional | Shown or hidden live from B1 answers, with the appearance or disappearance announced and its cause named (UX-26, UX-27); a value entered before disappearance is retained (UX-28) |
| Not applicable | Not rendered. The system never renders a field and then refuses its value on grounds it already knew (P2) |

### 7.4 "Not available, with reason"

**UX-15** Every field shall offer the "not available, with reason" declaration (UC-31) as a first-class action, not as an alternative discovered after failing to answer.

It is a terminal state distinct from `missing` (D-4, FR-32), it satisfies validation as a *reasoned* resolution rather than suppressing it, and the stated reason is carried into both export formats.

### 7.5 Nil and zero as affirmative disclosure

**UX-16** Zero shall be enterable and distinguishable from unanswered in every numeric field. In B9 and B11 zero is an affirmative disclosure (`nil_return`) and shall be labelled as such, not rendered as an empty box.

### 7.6 Help text and progressive disclosure

**UX-17** Help text shall be visible by default at one to two sentences. Standard references, worked examples and rationale sit behind progressive disclosure. The user shall never have to open anything to answer a normal question (P1). **Cross-logged 2 Sep 2026 (task 91.1, `architecture.md` OQ-59):** EFRAG's own `documentation` labels cover 22 of 143 elements at `2026-05-01` and are shown; the remaining 121 render no help until task **94** authors it — the requirement is unmet there, stated rather than paraphrased. **Met 9 Oct 2026 (task 94, `architecture.md` §12.5.6's task-94 row):** the other 121 carry the platform's own help in three locales, platform-authored in every locale and said so per entry, so every field shows help.

**UX-18** Field labels, help text and validation messages are content, not code (UC-71). No design shall depend on a specific string length; every layout shall tolerate a **+40 % expansion** from the Romanian source (§9.5).

### 7.7 Narrative inputs

**UX-19** Narrative fields shall show a length indication and a soft target derived from the reference corpus, never a hard limit unless the taxonomy imposes one, and shall support paragraph structure only — no rich formatting that the PDF and Excel exports cannot faithfully carry. **The soft target is deferred (task 36.2, 3 Sep 2026): no reference corpus exists in this repository**, so the control ships with the count, the paragraph-only structure and no hard limit, and the target arrives with a corpus — `architecture.md` §12.5.6 records what is assumed meanwhile. **Amended 22 Nov 2026 (project owner, task 259; `architecture.md` §12.5.6's task-259 row): the standard's file imposes a limit, and the field shows it.** One cell of the EFRAG Digital Template holds 32,767 characters, so a narrative answer, a text field's and a not-available reason are held to that, counted as the workbook counts. The count reads against it — *9 caractere din 32.767* — and a text past it shows NFR-79's three-part message at the field and is not sent, as a number that is not one is not; the reason's *Confirm* is not offered. Never a `maxlength`, which would cut a pasted text short without saying so.

**UX-74** applies to narrative inputs specifically: they shall match the 60–75 character reading measure, because a full-width textarea produces unreadable text and worse writing.

### 7.8 Redundant entry

**UX-109** Information already supplied is never re-requested — entity master data pre-populates B1 (UC-19) rather than being retyped. The pre-populated values remain editable in the report, because B1 is a disclosure rather than master data (D-2, FR-27).

### 7.9 Form control inventory

The form controls a component library must supply, each with every applicable state from §8.1: Text · Textarea · Number-with-unit · Select · Combobox · Multi-select · Radio group · Checkbox · Switch · Date · Date range · Currency · File upload · Fieldset · Form-level error summary.

---

## 8. Feedback, messaging and error handling conventions

### 8.1 The state model

**UX-90** Every screen, panel and domain component shall define all applicable states before implementation. An undefined state is a defect, not an omission.

| State | Requirement |
|---|---|
| **Empty — first use** | Teaches what the object is and offers the one action that creates it. Never a bare "no data". |
| **Empty — filtered** | Distinguishes "nothing matches" from "nothing exists", and offers to clear the filter. |
| **Loading — initial** | Skeleton matching final layout; no layout shift on resolve. |
| **Loading — refresh** | Prior content stays visible and readable; never blanked. |
| **Partial** | Some data resolved, some failed: shows both, names what is missing, offers retry for that part only. |
| **Error — recoverable** | Three-part message (§8.2) plus retry. |
| **Error — permission** | Explains the boundary and names who can grant access (UX-1). |
| **Read-only** | Names which of the three causes applies and what restores editing (UX-13). |
| **Offline / queued** | Explicit, persistent, non-alarming; states what is queued and what happens next. |
| **Pending — async** | Names the job, where the result appears, and roughly when. |
| **Success** | Confirms *what* happened and offers the next step; never a bare toast for a consequential action. **It shows only while nothing on screen differs from what was stored** (project owner, 11 Sep 2026; decided on S-15 in task 129, written here and applied to S-13 and S-14 by task 134). **A message the server returns for the reader's own submit — a success, a warning or a refusal — leaves on its own once it has been readable for eight seconds, and carries a close control** (project owner, 28 Sep 2026: *"Success/warning/error message from server that repeats on every submit should disappear after some time"*, which the owner called the system's normal behaviour). This replaces the 11 Sep clause *"a refusal stands until the next attempt, edits included"*. The eight seconds count only while the message is at least half on screen, neither hovered nor focused, in a visible tab — a record's save is at its foot and its message at its head, so on a long form the message lands out of view — and it leaves by collapsing (UX-88), so the form beneath does not jump. The next submit's message shows again whatever its words. **Not a submit's message, and unchanged:** a result that replaces its form (an email confirmed, an account set up), a load failure, a standing condition (Banner) and an inline field message. Built as the Expiring callout (§11.5). |
| **Error — not found** | The address resolves to nothing and never will. Names the address as what is wrong rather than the reader, and offers a route back into the product. |
| **Error — not yet available** | The address is a real route whose screen has not shipped. Says so plainly — never an error, never a bare `404` — and names where the reader can go instead. |

**Reconciled 9 Sep 2026 (task 103) — §4.6 named a state this table did not carry.** The **Content**
archetype's row has read *"a reading surface's are ready, error — recoverable and error — not
found"* since OQ-17 closed on 24 Aug 2026, while the table above listed no `error — not found` at
all. UX-90 makes an undefined state a defect, so an archetype was requiring a state the model never
defined. The two rows above close that. The second is the one the archetype did not anticipate: an
address that is real and has simply not shipped yet is a different fact from one that does not
exist, and it earns a different sentence and a different next step.

### 8.2 The message formula

**UX-92** Every error and system message shall state, in this order: **what failed · what the consequence is · what action resolves it** (NFR-79). No message ships without all three parts.

> *Not:* "Validation error in B8."
> *But:* "Employee turnover is required because you reported 50 or more employees in B1. Until it is answered, B8 stays incomplete and the report cannot be marked ready. Enter the number of employees who left during the period."

### 8.3 Message placement

| Vehicle | Permitted use |
|---|---|
| Inline field message | The state of one field, at the point of entry (UX-20) |
| Form-level error summary | At the top of the form, with links to each field (UX-111) |
| Callout (information · tool · success · warning · error) | Context-scoped feedback within a region; *tool* offers something to use, the calculator above all. The message of a reader's own submit is the Expiring callout, which leaves after its dwell (§8.1's Success row, 28 Sep 2026) |
| Banner (persistent, page-level) | A standing condition: read-only cause (UX-13), unsynced queue (UX-37), superseded version pin |
| Consequence dialogue | Before a destructive, overwriting or irreversible action, naming object and consequence (UX-70) |
| Toast | **Only** confirmation of a user's own immediate action. Never information available nowhere else, and never the sole carrier of an error (UX-67) |
| Notification centre | Anything the user must still see after they leave the screen or the session (UX-61, UX-62) |

### 8.4 Finding-to-destination discipline

Every error, warning and notification resolves to the exact field, record or screen that fixes it (P6, UX-22, UX-63). A message that says something is wrong without saying where is a defect, not a rough edge.

### 8.5 Performance-shaped feedback

The NFR budgets are design constraints, not backend-only concerns.

| Budget | Design consequence |
|---|---|
| Interactive read p95 ≤ 300 ms | No loading affordance below ~300 ms — a flashing skeleton reads as instability |
| Autosave ack p95 ≤ 250 ms | Indicator moves to *saving* only beyond the budget (UX-36) |
| Validation p95 ≤ 2 s | Inline progress on the roll-up; the wizard stays interactive throughout |
| Calculation p95 ≤ 1 s | Synchronous presentation is acceptable; anything slower moves to the async pattern of §6.9 |
| Export p95 ≤ 10 s, async beyond 30 s | Always presented as a job (UX-46); notification is the delivery channel past 30 s |
| Entitlement p95 ≤ 20 ms | Gating shall not produce a visible delay; never render an action then retract it |
| LCP ≤ 2.5 s · INP ≤ 200 ms at p75, 4G mid-range | Above-the-fold content is server-rendered; heavy panels (history, preview, charts) load on demand |

**UX-115** Skeletons shall match the final layout so that resolution causes no layout shift. Spinners are reserved for indeterminate waits with no known shape.

**UX-116** Under the April–May load, no interface element shall depend on a background poll more frequent than the state it reflects actually changes.

**Amended 12 Sep 2026 with `architecture.md` AD-15.** Where a surface is accelerated by the push accelerator, the accelerator is how it updates **sooner** without raising a poll frequency — it is this rule's remedy, not an exception to it. Intervals do not change because a socket exists, and `architecture.md` OQ-36 sets them: unread count 60 s, S-16's access list 30 s, order state 3 s within its bounded window, export job state 5 s. Every poll stops while the tab is hidden, which is the control that makes the budget hold rather than the intervals themselves.

**UX-138** *(Added 12 Sep 2026 with AD-15.)* A surface accelerated by the push accelerator shall be **indistinguishable from the same surface on its poll, except that it updates sooner**. No control, no copy and no screen state shall depend on the connection being live: there is no *connected*, *disconnected* or *reconnecting* affordance, and §8.1's state set gains none.

This is the reason S-26 and S-16 need no new states under UX-8 and UX-90, and it is **honest only because the polling floor makes the connection genuinely invisible** — a reader whose socket never connects sees a correct screen on its own schedule, not a degraded one. Were the floor removed, the connection would become a thing the reader must know about, and this rule would have to be withdrawn rather than reinterpreted. It also settles a question that would otherwise be asked once per screen: an accelerated surface shows no *live* badge, because a badge for a channel that carries no content tells the reader nothing they can act on.

---

## 9. Localization and content design

### 9.1 Locales supported — resolved 18 August 2026

The sources did not agree on how many locales are live at MVP. **Settled by the requirements owner: three — Romanian as source, English and Russian, each separately authored.** Ratified into NFR-23 and FR-63; the table below is the record of the disagreement and what each source said before it was closed.

| Source | Statement |
|---|---|
| *Interface and Interaction Design Specification (MVP)* | "Three live locales — Romanian (source), English, Russian." Scope line: "three locales". Russian VSME labels are platform-authored and carry no official EFRAG standing, stated at the point of export selection (UX-47, UX-98) |
| *Use Case Register (MVP)*, UC-14 | "The user selects Romanian or English for the application interface." |
| *Functional Requirements (MVP)*, FR-63 | "…with Romanian and English live at MVP and no architectural limit to two" |
| *Use Case Register (MVP)*, UC-73 | Registering an additional locale is described as adding one "beyond Romanian and English" — a PA configuration task, not a development task |

Both readings were internally coherent: RO/EN as the requirement baseline, with Russian either an admitted third locale or one registered through UC-73 after MVP. The decision takes the interface specification's reading, so **all three design consequences are in MVP scope**: the Russian caveat pattern (UX-47, UX-98) ships, Cyrillic typeface coverage (UX-84) is an MVP procurement constraint, and the +40 % expansion budget is measured across three locales. NFR-23 and FR-63 are amended accordingly; UC-73 continues to govern any *fourth* locale.

**The caveat covers two of the three locales.** Russian is not an EU language and is in neither EFRAG's template nor its taxonomy label set; and at `2026-05-01` the `ro` label linkbase is empty (task 33.2, 1 Sep 2026). So of the three live locales **NFR-24 binds English alone**; Romanian and Russian VSME labels are both platform-authored, and UX-47's statement covers both — a correct disclosure, not a defensive one. See OQ-1, closed, and T-14 as amended.

### 9.2 Translatable content model

**UX-93** A single glossary shall be the source of truth for every domain term in every locale. Where EFRAG publishes an official translation of a VSME label, it is used verbatim and diffed against the template on every version rollout. Platform-authored terms are marked as such in the content console.

Content is data, not code (FR-61), in the narrowed sense of `architecture.md` OQ-43 (19 Aug 2026): help-centre articles and plan presentation copy are versioned, editable through A-03 and published as an explicit, reversible, all-tenant step (FR-62). The wording of labels, help text, validation messages and notification and email templates ships in the release as committed catalogues; A-17 edits notification channels, classification and behaviour, not wording. Every string is a content key; none is hardcoded (§13.4).

**UX-97** Where FR-61 content (help-centre articles, plan presentation copy) falls back to the source locale at runtime, the user sees the fallback without decoration; the gap is logged to the translation review queue (UC-74). A string missing from a committed catalogue fails the build (OQ-43, FR-64) and so never reaches this fallback. A visible "missing translation" marker is prohibited in the tenant interface.

### 9.3 Export language independence

Interface language, export language and email language are three independent selections:

| Selection | Where set | Rule |
|---|---|---|
| Interface language | S-27, per user profile | Persists across devices and sessions (FR-10) |
| Export language | S-11, per export — starting from the default chosen on S-27 (amended 23 Sep 2026, task 52.3) | Independent of interface language (UX-47, UC-48, FR-52); recorded in export history |
| Email language | S-27, per user profile — chosen apart from the interface language, and starting as it (amended 23 Sep 2026, task 52.3) | Email renders in the recipient's own language, resolved per recipient rather than per notification (UX-66, FR-169) |

**UX-98** The platform-authored-label caveat (§6.9, UX-47) shall appear at the point of export language selection and on the exported document itself, not only in documentation. At `2026-05-01` it covers Romanian as well as Russian — the source locale included, which most readers export in (31 Aug 2026, with UX-47).

### 9.4 Voice and term handling

Plain, specific, unhurried, second person. The reader is a competent business owner who does not know the standard. Regulatory vocabulary is translated at first use and never used to establish authority.

**UX-91** The interface shall not use "ESG", "materiality", "Scope 2", "value chain" or "double materiality" in a primary label without a plain-language gloss available in one step.

### 9.5 Localization constraints on layout

**UX-94** Layouts shall tolerate **+40 %** string expansion from the Romanian source without truncation, reflow into unreadability, or loss of an action.

**UX-95** No layout shall depend on string length, sentence structure or word order. Concatenated sentence fragments are prohibited; every message is a whole, translatable unit with named placeholders.

**UX-96** Numbers, dates, currency and units shall be formatted per locale, and the same value shall never appear in two formats on one screen.

**Amended 19 Oct 2026 (project owner, task 220; `architecture.md` §12.5.6's task-220 row): it binds what a reader types, too.** A typed number is read by the interface language's own marks — in Romanian a dot groups thousands and a comma is the decimal — and a stored one is shown in the reader's format, grouped while the field is not being edited and plain while it is. Where the text reads two ways — one dot or comma that is not the language's decimal mark, with three digits after it, as `1.240` — the field asks which was meant, in NFR-79's three parts beneath it, its two answers the two readings; nothing is stored until one is chosen. A spreadsheet's text cell that reads two ways is reported as a row the import cannot read (FR-211).

---

## 10. Accessibility requirements

**Target: WCAG 2.2 AA on every tenant-facing screen; PDF/A-2a + PDF/UA-1 on record-intended exports** (NFR-75 as amended, NFR-82 as amended, EN 301 549 v4.x aligned).

This exceeds the WCAG 2.1 baseline of the Moldovan Unified Design Model (§11.7) and of EU Directive 2016/2102 as commonly transposed, so a MUD-themed public-sector deployment inherits a higher standard rather than a lower one (UX-133).

### 10.1 Structure

**UX-99** Every screen shall have a correct heading hierarchy, landmark regions, a skip link, and a document title reflecting the current object and state.

**UX-100** Semantic elements shall carry semantic meaning natively; ARIA is a supplement to correct structure, never a substitute for it.

### 10.2 Perception

**UX-101** Contrast: ≥ 4.5:1 for body text, ≥ 3:1 for large text, non-text UI components and state indicators — in both colour schemes.

**UX-102** No information shall be carried by colour alone (UX-23), by shape alone, or by position alone.

**UX-103** Content shall reflow without loss at 400 % zoom and shall remain usable with author styles overridden.

### 10.3 Operation

**UX-104** Every function shall be reachable and completable by keyboard, in a logical order, with no traps.

**UX-105** **Focus Appearance (2.4.11/2.4.13):** the focus indicator shall meet the minimum area and contrast requirements against every background it can appear on, and shall never be suppressed.

**UX-106** **Target Size (2.5.8):** interactive targets shall meet the 24 × 24 minimum, with exceptions used only where the criterion permits. This binds inline field actions — "not available", "carry forward", finding links — which are exactly where the temptation to shrink is greatest.

**UX-107** **Dragging Movements (2.5.7):** any reordering or drag interaction shall have a single-pointer alternative.

**UX-108** **Accessible Authentication (3.3.8):** no cognitive function test shall be required to sign in. Password managers and paste shall work everywhere. This constrains the sign-in and MFA design from the outset, not at audit.

**UX-109** **Consistent Help (3.2.6)** and **Redundant Entry (3.3.7):** help is in the same place on every screen, and information already supplied is never re-requested — entity master data pre-populates B1 (UC-19) rather than being retyped.

### 10.4 Forms and dynamic content

**UX-110** Every input shall have a programmatically associated visible label; placeholders are never labels.

**UX-111** Errors shall be identified in text, associated with their input, and summarised at the top of the form with links to each field.

**UX-112** Asynchronous state changes — autosave, validation completion, export ready, applicability change — shall be announced through polite live regions. Autosave shall not produce announcement noise on every keystroke; it announces on transition only (UX-35).

**UX-113** Focus shall be managed explicitly on step change, dialogue open and close, panel open, and finding navigation, and shall always return to a sensible origin.

### 10.5 Verification

**UX-114** Automated checks in CI, plus manual keyboard and screen-reader audit of the wizard, plus veraPDF conformance validation of exports, plus moderated usability testing with ≥ 8 representative Moldovan SME participants before launch and on any wizard restructure (NFR-75, NFR-76, NFR-82).

---

## 11. Visual design system references

> **The visual identity layer was delivered on 18 August 2026 and this section now carries values.** The original source deliberately omitted them — "pixel values, brand colour values and font families are deliberately absent — they are supplied by the visual identity layer and swapped without touching this document" — and §11 accordingly specified only structure. That layer now exists.
>
> **`packages/ui/src/styles/tokens.css` is the single source of truth for every value below**, authored against UX-78's three tiers; it moved there from `design/tokens.css` in Phase 0 — moved, not copied, because two token files is how a design system dies. The rendered reference is `design/screens/` (the hi-fi prototypes); `design/HANDOFF.md` is the as-delivered record and is **superseded by this section** — where the two differ, §11 governs, and the handoff is provenance.
>
> Values below are reproduced from the token set rather than restated independently, so a change is made in `tokens.css` and reflected here, never the reverse. **OQ-2 is closed**: the handoff covered colour, type, space, shape, elevation and motion, and UX-73's grid geometry — the one gap it left — was set from standard conventions on the same date, using steps the space scale already contained.

### 11.1 Layout grid and measure

**UX-73** Layout shall be defined by a **12-column fluid grid**. Column counts, not pixel widths, are the unit of layout description in any design artefact. Design frames are **1440 · 834 · 390**, and every screen in `design/screens/` is drawn at all three.

**Values set 18 Aug 2026, closing OQ-2** — standard conventions, taken from the existing space scale rather than invented:

| Token | Value | Notes |
|---|---|---|
| `--content-max` | **1200px** | Shell maximum. Regions inside may be narrower and are — the delivered screens use an ~1080px content card and a ~700px reading column |
| `--grid-columns` | **12** | Fluid: each column is `1fr`, so no integer column width is implied or needed |
| `--grid-gutter` | **24px** (`--space-6`) | At ≥ 1024, the `wide` threshold of §3.3 |
| `--grid-gutter-narrow` | **16px** (`--space-5`) | The column gutter below 1024. the page margin is `--page-gutter` (10 Sep 2026, below) |
| `--page-gutter` | **16px** (`--space-5`) · **32px** (`--space-7`) · **48px** (`--space-8`) | The page's inline inset at compact · medium · wide. Added 10 Sep 2026 |
| `--page-block` | **24px** (`--space-6`) · **48px** (`--space-8`) | The page's block inset at compact · medium and above |

**The page margin is its own token, and it is not 16px at every width** (project owner, 10 Sep 2026). `--grid-gutter-narrow` is the gutter *between columns*; the distance from the frame to the content is a different value. `(workspace)`'s `<main>`, the global bar and the workspace nav are the only three places `--page-gutter` is applied, so the page has one edge, and no screen or archetype shell declares its own.

**The values are measured, not conventional.** `EasyESG Workspace.dc.html` insets content and both bands by 16px at the 390 frame, 32px at 834 and **56px** at 1440. The wide step is **48px**, the nearest space step, because no gutter may be off the scale; the 8px deviation is recorded here.

**The workspace column is fluid.** No `max-inline-size` is applied to it: the artboards draw the
content edge to edge at every frame, so `--content-max` remains a ceiling available to surfaces that
want one — the public tier uses it — and is not a default this group imposes. Regions inside still
bound themselves, and prose holds `--measure-text`.

**A window wider than the drawings is used, 28 Dec 2026 (task 309, project owner).** The frames stop at 1440, and beyond it
several screens kept a measure meant for text around things that are not text: at 1880 px a question's card stopped 441 px
short of S-08 beside it. The owner asked for the width to be used on every page. **What is read keeps its measure; what is
answered, listed or pressed takes the room.** S-07 is as drawn at 1440 px, and at 834 and 390.

- **S-07's cards run up to S-08**, which stands beside them, and stop at `--content-max`, with the panel still at their edge.
  **On a laptop, from `wide` to 1440 px, they run to the page's own edge** (owner, the same day): S-08 is a bar at the foot
  there and left some 270 px empty beside them at 1366. The bar ends where they do.
- **A question is answered beside its words once its card is 768 px wide**: the name, its state and its help at the start,
  the answer and all that follows it at the end, five parts to seven — so a card is shorter, a line of help is 40 to 70
  characters, and a narrative answer keeps UX-74's measure. The reading and keyboard order is the document's, unchanged. The
  card's own width decides, not the window's, so this settles nothing of OQ-13.
- **A group's columns take the card's width** and so stand more to a row: an address's four short parts on one line.
- **S-01's family is one card of 560 px** (§4.6). A form that asks for two or three things does not grow with the window.
- **S-28 fills the workspace** as S-27 does, where it held 78 characters; the form a row opens keeps a measure.
- **S-30 stands in the middle at the help centre's measure**, `--public-max`, its text still at 70 characters: longer lines
  would read worse, and the text no longer sits at the window's start with half of it empty.

**The middle step reuses an existing boundary rather than inventing one.** `medium` has no specified
pixel width — that is **OQ-13**, still open — so the 640px boundary already in
`global-bar.module.css` carries the change of step, and `wide` uses §3.3's stated 1024px. If OQ-13
closes on a different value, this token's breakpoint moves with it and nothing else does.

Two consequences worth stating rather than leaving to be rediscovered. **The gutter is not a free value** — it is a space step, so a layout cannot introduce a gutter the scale does not contain, which is UX-85 applied to layout. And **`--content-max` is a ceiling, not a target**: it bounds the shell, while UX-74's reading measure independently bounds text at `--measure-text` (68ch, ≈ 700px at body 15/24). A screen that stretches prose to 1200px satisfies this rule and violates UX-74.

**UX-74** Body text and help text shall be constrained to a comfortable reading measure (approximately 60–75 characters). Narrative disclosure inputs shall match that measure — a full-width textarea produces unreadable text and worse writing.

### 11.2 Token architecture

**UX-78** All visual values shall be expressed as tokens in three tiers, and no component shall reference a tier-1 token directly.

```
Tier 1  primitive     --pine-600 · --slate-100 · --space-4 · --radius-2 · --motion-quick
   ↓    (raw literals — the only place a literal exists; tier 2 may read it, nothing else)
Tier 2  semantic      --surface-default · --text-muted · --border-focus · --accent
   ↓    --state-ok · --state-attention · --state-warning · --state-error
   ↓    --state-reasoned · --state-neutral · --state-pending
Tier 3  component     --field-border-rest · --field-border-invalid · --field-border-missing
        --field-surface-reasoned · --wizard-step-complete · --savestate-queued
```

**These are the authored token names, not examples.** A component reading a tier-1 variable is a defect, catchable in review and in CI by grepping component sources for `--pine-`, `--slate-`, `--space-`, `--radius-` and the raw hue names.

**UX-79** Swapping the entire visual identity shall require editing tier 1 only — and tier 3 only where a component maps to a different role. Components never change. This is the operational meaning of "framework-agnostic" and shall be verified by producing a second, deliberately different theme before launch; the MUD-approximating theme of §11.7 is that verification.

**Where the dark scheme sits in these two rules** (12 Sep 2026, task 82). A **scheme is not an identity**: the same brand on a different ground. The dark palette is authored as a second set of **tier-1 ramp** literals and applied by **re-pointing tier 2** inside one `prefers-color-scheme` block.

Two qualifications:

- **Not every literal is on tier 1, and the cascade diagram's parenthesis overstates.** `--scrim`, the three elevation levels and the global bar's three white-alpha rules hold their own values at tier 3. Each is an **alpha over black or white** rather than a palette colour, and the reason is recorded where they are declared: an alpha composites correctly against any tier-1 brand colour, which is what keeps UX-79's re-skin true for them. Read the parenthesis as *every palette literal*.
- **The dark block re-points the tier-3 tokens that read tier 1 directly, and UX-79's tier-3 clause is not what permits it.** That clause covers a *component* whose semantic role changes under a re-skin. These tokens are re-pointed for a different reason: they **read tier 1 directly**, bypassing tier 2, which the diagram above says only tier 2 may do. `tokens.css` states the departure at the skeleton greys — *"Tier 1 directly, as other tier-3 tokens here already do, because neither grey has a tier-2 role"* — and the dark block is that departure's running cost, paid by hand every time the scheme moves. It is a **standing departure**, not a thing UX-79 sanctioned; `tokens.spec.ts` is what keeps it from growing silently.

**Components change in neither case**, which is the property both rules exist to protect.

**UX-80** Every semantic token shall be defined for both light and dark schemes and shall satisfy §10.2 contrast in both. Dark scheme support is a token obligation from the start, whether or not the toggle ships at MVP — retrofitting it after twenty screens is the expensive path.

**UX-80a** Focus shall be a **two-layer ring** — `0 0 0 2px var(--border-focus), 0 0 0 4px var(--border-focus-halo)` — applied globally to `:focus-visible` on every interactive element. **No component may remove an outline without replacing it.** Two layers rather than one because a single ring is illegible on either `--surface-default` or `--surface-sunken` depending on its colour; two are legible on both.

### 11.3 Colour roles

Colour is specified by role, never by hue — application code names the role, never the hue. The ramps below are tier 1 and exist so tier 2 can point at them.

**Accent — pine, exactly one.** `#2E6A4F` (`--pine-600`). Primary action and active state only, **never a validation state**, so an accent button is never mistaken for a success marker.

Pine: `50 #EDF5F0` · `100 #D6E8DE` · `200 #ADD1BE` · `300 #7CB49A` · `400 #4E8F72` · `500 #3A7A5C` · **`600 #2E6A4F`** · `700 #245540` · `800 #1B4031` · `900 #132C22`

**Neutral — slate, cool, chroma under 0.02.** Carries roughly 90% of every screen.
`0 #FFFFFF` · `25 #FAFBFC` · `50 #F4F6F8` · `100 #E8ECF0` · `200 #D5DBE2` · `300 #B4BDC7` · **`400 #838D99`** · **`500 #65717C`** · `700 #3A434C` · `900 #161B20`

**Steps `400` and `500` were moved on 12 Sep 2026 (task 82)** after the contrast spec shipped with the dark scheme measured `--border-strong` at **2.77:1** and `--text-muted` at **4.47:1** on `--surface-sunken`, under UX-101's 3:1 and 4.5:1 (§11.5 requires a field at rest to look enterable); each step had one consumer, so the correction was made at tier 1. The live figures for every pairing are in `packages/ui/src/styles/contrast-record.md`, regenerated by the spec that gates them.

**The dark palette's literals are the one set §11 does not reproduce.** Task 82 added 25 tier-1 values — `--pine-dark-50 … 900`, `--slate-dark-0 … 900`, and one legible step plus one dark tint per state hue. They live in `packages/ui/src/styles/tokens.css` and are **measured** rather than restated here, because a second copy of 25 hexes is the drift this section's own preamble exists to prevent. This narrows the preamble's *"§11 carries every value"*, a narrowing taken 12 Sep 2026 with the scheme.

**State hues — one text-safe step and one tint each, no ramps.** Deliberate: there is no room to improvise a shade.

| Role | Hue | Text-safe | Tint |
|---|---|---|---|
| Attention | amber | `#9A6510` | `#FDF4E3` |
| Warning | rust | `#B4501A` | `#FDF0E8` |
| Error | crimson | `#B32318` | `#FDEDEB` |
| Reasoned | iris | `#5A4FA3` | `#F0EFF9` |
| Pending | azure | `#0E6FA8` | `#E9F3FA` |

**Iris for `reasoned` is load-bearing, not decorative.** A declared gap is neither an answer nor an omission: green reads as complete, amber as outstanding. A hue from neither family is the only honest option, and it leaves the accent free for actions. This is UX-81 given a value.

Steps at 600 and above pass 4.5:1 on `surface.default`; 300 and below are surfaces and tints only.

**Semantic roles, with measured contrast:**

| Token | Source | Applied to | Contrast |
|---|---|---|---|
| `--surface-default` | slate.0 | Card, field, panel — the reading plane | — |
| `--surface-sunken` | slate.50 | Page ground, well, read-only field | — |
| `--text-default` | slate.900 | Labels, values, headings | 16.4:1 |
| `--text-body` | slate.700 | Help text, prose, message bodies | 10.3:1 |
| `--text-muted` | slate.500 | Captions, units, metadata — never sole carrier | 4.99:1 |
| `--border-default` | slate.200 | Card edge, divider, table rule | 1.4:1 |
| `--border-strong` | slate.400 | Input at rest — a field must look enterable | 3.37:1 |
| `--border-focus` | pine.600 + pine.200 | Two-layer ring, legible on every surface | 5.9:1 |
| `--accent` | pine.600 | Primary action, active nav | 5.9:1 |

| Role | Applied to |
|---|---|
| `surface` / `surface.raised` / `surface.sunken` | Page, card, panel, well |
| `text.default` / `text.muted` / `text.on-accent` | Content hierarchy |
| `border.default` / `border.strong` / `border.focus` | Separation and focus |
| `accent` | Primary action, active state — exactly one accent |
| `state.ok` · `state.attention` · `state.warning` · `state.error` · `state.reasoned` · `state.neutral` | The eight disclosure states of §6.4, mapped onto six roles |
| `state.pending` | Asynchronous work in flight — export, payment, reconciliation |

**UX-81** `state.reasoned` — covering `not_available` and `nil_return`, and historically `not_material`, which task 36.13 made unreachable — shall be visually distinct from both `ok` and `missing`. A reasoned gap is neither a completed answer nor an omission, and conflating it with either misrepresents the report.

### 11.4 Responsive strategy and density

Breakpoint names and capabilities are in §3.3.

**UX-75** The design target is `wide`. `medium` shall be a complete, non-degraded implementation of the same tasks. `compact` shall guarantee reading, reviewing, notification handling, approval and payment — the tasks an owner performs away from a desk — and shall present sustained data entry as possible but not optimised.

**UX-76** No task shall be *unavailable* at `compact` without an explicit statement of why and what device to use. Silent hiding of functionality by viewport is prohibited.

**UX-77** The administrative console targets `wide` and `extra` only, and shall state this rather than degrading (§12). **Amended 24 Sep 2026** (project owner, task 170): the console **adapts** below `wide` rather than stating that it does not. `wide` and `extra` stay the design target and the compact density still applies; below `wide` the side navigation becomes a drawer opened from the console's bar (**amended 25 Oct 2026**, project owner: the navigation is a collapsible sidebar — its icon strip from `medium` to `wide`, and the drawer below `medium`; §11.5), a screen's filters stack one to a row, a record's dialogue fills the frame at `compact`, and a table keeps its columns and scrolls sideways inside its own box — no column is hidden, which is UX-76's rule applied to the console.

**Density.** Two density modes sharing one token set: **comfortable** (tenant default — infrequent users, high stakes per field) and **compact** (admin queues — trained operators, high volume). No third mode, and no per-user density switching at MVP.

**The steps, set 12 Sep 2026 (project owner), closing `architecture.md` OQ-44.** Under `[data-density="compact"]` the tier-1 space scale's **steps 4 through 8 each take the value of the step below** — `--space-4` becomes 8 px, `--space-5` 12 px, `--space-6` 16 px, `--space-7` 24 px, `--space-8` 32 px. Steps 1–3 and 9–10 do not move, type roles do not move, and radius, colour, elevation and motion do not move. It is authored once in `packages/ui/src/styles/tokens.css`, which is what UX-127 requires and what `apps/admin` has been waiting on since it declared the attribute and deliberately authored no values.

**Why the scale itself rather than a semantic layer.** The textbook shape is a tier-2 role — `--pad-control`, `--gap-stack` — that the density selector remaps, and it was declined on a count: the delivered library holds **172 direct `var(--space-N)` references across 32 files** against four tier-2 spacing roles, so a role-based remap is a 32-file sweep before the selector does anything, where redefining the scale changes no component at all. The cost is that `--space-6` does not mean 24 px inside the console — which is what a density mode is, rather than a side-effect of one.

### 11.5 Component inventory

The contract a component library must satisfy. Each entry requires every applicable state from §8.1. **Every specimen is rendered in every variant and state in `design/screens/EasyESG Components.dc.html`**, which is the reference for anything ambiguous below.

Six additions the delivered set makes to this inventory, each recorded because it is a decision rather than a detail:

- **Buttons are four variants and there is no fifth** — primary, secondary, subtle, destructive. **Destructive has two weights since 21 Dec 2026** (task 288, project owner): filled where the act is confirmed, and *outlined* — the error state's edge and words on the card's surface — for the control that only opens that confirmation from beside a form (S-13's *Archive the entity*, S-14's *Lock the period*), where a filled red block would outweigh the save. **Subtle has two weights since 22 Dec 2026** (task 291, project owner): words alone for the act that stands by, and *tinted* — the accent's words on its own tint — for the act that adds to a page whose one solid button does something else (S-09's *Add a source* beside *Use these figures in B3*). Minimum target 24×24 everywhere, and 40 px height on anything a first-time user must hit (WCAG 2.2 Target Size, NFR-75).
- **A field at rest uses `--border-strong`, not `--border-default`** — a field must look enterable. This is the single most repeated mistake in enterprise form design and it is a token-level decision, not a per-component one.
- **Nothing in Feedback ships with fewer than three parts** — what happened, so what, and what now. Toasts confirm the *user's own* action; anything the *system* decided gets an inline message or banner.
- **The reporting-period picker is its own component**, separate from the date picker: reporting periods are the one place where a wrong date is expensive and invisible. **Its fiscal year is chosen from a list, not typed** (30 Sep 2026, project owner): a text field did not say it wanted a year, and a typed *2025/2026* reached the api as no number at all. The screen supplies the years and marks those already taken, each with its own words; the picker renders the ids a form's error summary links to.
- **The reference sheet's library column binds only where the library is already pinned** — decided 26 Aug 2026 (project owner), on task 26.4's component review. `EasyESG Components.dc.html` names a shadcn/ui file and a Radix primitive under each entry ("the library supplies behaviour, focus management and ARIA; the values here supply the identity"), and this repository pins **Radix** but never shadcn/ui, `cva` or TanStack Table. So the sheet is authoritative for **anatomy, states and tokens** — which is all the sentence above it claims — and its library column is a note on how the specimen was built, *except* for Radix, which the delivered set adopts wherever the sheet names it. Select is Radix Select; the consequence dialogue is Radix AlertDialog; the data table stays hand-authored until a screen needs a column model.

  The reason is not fidelity to the sheet. **Every floating surface must live in one stacking world.** A native modal `<dialog>` occupies the browser's top layer while a Radix menu portals to `document.body`, so a select inside a native dialogue renders *behind its own backdrop* — a defect invisible until the two are composed, which UX-47's export dialogue (format and language, both chosen inside a dialogue) is the first screen to do. Choosing one world removes the bug class instead of the bug. The cost is paid knowingly: the platform's own top layer, `inert` background and `::backdrop` are better than any JS reimplementation of them, and are given up so that menus, tooltips, popovers, comboboxes and date pickers all compose with dialogues by construction.

- **A control carries a *tone* beside its variant, and the two are orthogonal** — added 4 Sep 2026 with task 74.1's public chrome. The variant says what the action **is**; the tone says what surface it is **on**. This is not a fifth button variant and the bullet above stands unamended: `--accent` is `--pine-600` and both dark bands are `--pine-800`, so a primary button on the chrome band sits at about 1.4:1 and the pairing has to **invert** rather than dim. `LanguageSwitcher` had already reached this answer alone (`SWITCHER_TONE`, task 20's dark Focus header); `Button` now shares the word rather than inventing a second one for it, and the tokens are tier 3 (`--button-band-*`) so UX-79's "re-skinning edits tier 1 only" survives.

  **Navigation's *Global bar* row serves both chromes, and there is no second band.** §4.2 describes the authenticated tier and §5.1b the public one, and neither names a component; UX-89's test for an inventory addition is a difference in **anatomy**, and there is none — brand at one end, actions at the other, one row, with the bar's own documented empty state (no organization plate) being exactly what an unauthenticated screen renders. Two differences are real and are the caller's, not the band's: the public actions slot holds three nodes where the authenticated corner holds one, so it wraps at the 390 frame where the authenticated band must not; and the section nav the marketing prototype draws arrives with the sections it points at (`task.md` task 74.3), which is the point at which this row should be re-read rather than assumed.

**Domain components** exist in no library and each owns its own state machine: **disclosure field** (the most-repeated component in the product — label, help text, input, unit, state marker, reason capture, prior-period value, carry-forward action, change-history entry point) · **module card** · **wizard shell** · **validation panel** · **completeness meter**, which reports resolved / reasoned / outstanding and **never a single percentage** · **carbon calculator row** (invoice quantity in the user's own unit → derived tonnes CO₂e, factor set, override).

**Five system states** the inventory must carry beyond the disclosure states of §6.4: loading, partial, pending, offline, success. No loading affordance appears below 300 ms; skeletons match the final layout; spinners are only for indeterminate waits with no known shape.

**Primitives** — Button (primary · secondary · subtle · destructive) · Link · Icon · Badge · Tag · Avatar · Divider · Skeleton · Spinner · Progress · Tooltip · Popover.

**Form controls** — Text · Textarea · Number-with-unit · Select · Combobox · Multi-select · Radio group · **Segmented control** · Checkbox · Switch · Date · Date range · Currency · File upload · Fieldset · Form-level error summary · **One-time code** · **Phone** · **Choice cards** · **Tick-box tiles** · **Search** · **Read-only value** (the last five by task 286).

**Radio group was built 1 Oct 2026** (task 179.2), the row catching up rather than a new one, at its first consumer: S-07's short choices. It is drawn as `EasyESG Reporting Core.dc.html`'s option cards — each answer a card holding its radio and its words, the chosen one on the accent's tint with the accent's edge — rather than as the Components sheet's bare list, the owner's choice after a mockup of both (1 Oct 2026); one look, not two variants, *until 22 Dec 2026, when it gained the joined list below (task 291)*. Real `<input type="radio">`s under one name inside a `radiogroup`, so the arrow keys, the single tab stop and every screen reader's announcement are the platform's. Its applicable §8.1 set is rest · hover · focus · checked · disabled · invalid; a read-only step draws the answer as text, which is the caller's (UX-13).

**File upload was built 7 Oct 2026** (task 204.2), the row catching up as Radio group's did, at its first consumer: S-09's spreadsheet import (FR-211). It is drawn as the Components sheet's specimen — a dashed field boundary on the page ground, its line saying what to drop and a second saying which files and how large, ending in *browse* — and named as the sheet names it, a *composed dropzone*: a real `<input type="file">`, visually hidden, under a label that is the whole zone, so a click anywhere opens the system's dialogue, Enter and Space are the platform's, and the zone's words are the chooser's accessible name. A file held over it turns the boundary solid on the accent's tint, so the state does not rest on colour alone. It reports one file, chosen or dropped, and holds none; whether the file is one the screen can use is the screen's to say, through the control's error. Its applicable §8.1 set is rest · hover · focus · active · invalid · disabled; its tier-3 tokens are `--dropzone-border-rest`, `--dropzone-border-active`, `--dropzone-surface` and `--dropzone-surface-active`, and both boundaries are measured against their grounds in both schemes.

**Number-with-unit was built 19 Oct 2026** (task 221; `architecture.md` §12.5.6's task-221 row), the row catching up as Radio group's and File upload's did, at its first consumers: S-07's quantitative fields and S-09's figures. It is drawn as the Components sheet's specimen — the value's box filling the row, left-aligned, its numerals equal-width and lining at weight 500 (`field.value.font`), and the unit in its own box beside it — **with the unit drawn as the project owner chose on 19 Oct 2026, where the sheet draws otherwise**: a unit fixed by the taxonomy, or by the filing for a currency, is a box the value's height on the unit surface, in the value's type and with the value's edge rather than the sheet's lighter one and 14 px; a unit chosen from a list is the list's own box on the unit surface, with no frame around it, where the sheet draws an ordinary white select. Where the row carries a figure's label, the label stands above both boxes, as the sheet draws it. **When a typed figure is recorded in a spelling other than the one typed** — `1240` shown as *1.240* — a quiet line beneath the row says what was recorded, unit included (the same row).

**Segmented control added 11 Dec 2026** (task 265, project owner) — a pressed choice of one view among a few, which S-08's filters, the notification panel's two views, A-22's status filter and A-23's language each drew by hand until then: a choice that takes effect when it is made, which is not the anatomy of the console's filter bar, whose fields submit. **Drawn as the Components sheet's *Segmented control* specimen**, the owner's choice over the two looks the screens' artboards drew — separate bordered toggles on the Commerce artboard's panel, pills with the chosen one filled on S-08's — so one look serves all four: one strip on the page ground at a field's height, the chosen segment raised on the card's surface at weight 600, its width reserved at that weight so choosing moves nothing. **The chosen segment is edged with the field's resting boundary**, where the sheet draws a shadow alone, because the raised white on the sunken track measures 1.08:1 and the edge is what clears UX-101's 3:1 (`segment.border.chosen`, measured by the contrast record). **Real `<input type="radio">`s under one name inside a `radiogroup`, the owner's choice the same day** — the Radio group's method, where the sheet's library column had named Radix's toggle group: one tab stop for the strip, the arrow keys moving the choice, and every screen reader's announcement are the platform's, where Radix's toggle group moves focus alone on the arrows and lets the chosen segment be pressed back to nothing. Always one chosen, held by the caller. Its applicable §8.1 set is rest · hover · focus · chosen: the choices are the caller's before it draws, so nothing loads and nothing is empty; choosing a view cannot be refused; and choosing what to see is not an edit, so a reader who may not write chooses too and no segment is read-only or disabled. A choice among values that submit stays a Radio group or a Select. **Since task 295 a segment may carry a count** beside its name — how many rows that view holds, in the muted tier — which A-05's three tables draw as the boards do; it is part of the segment's name, so it is heard.

**One-time code was added 26 Aug 2026** (task 27.4), and it is the first true addition to this enumeration rather than a variant of something already in it — which is what UX-89 means by *an addition to the inventory, reviewed once and reused*. The A-01 artboard draws it as six cells; S-01's second-factor step (UC-194) is its second consumer, and a one-off in either screen would be the defect UX-89 names.

**It is one input painted to look like several, and that is UX-108 rather than a preference.** Accessible Authentication requires paste and password managers to work everywhere, and the platform's own autofill — the code an authenticator sheet offers, and what a browser fills from an SMS — targets a *single* field carrying `autocomplete="one-time-code"`. Six inputs, which is how this control is usually built, defeat all of it: autofill has no single target, a paste lands in one cell, and a screen reader announces six unlabelled fields where there is one question. The cells are presentation, hidden from assistive technology, painted from the value.

**The code-window countdown the artboard draws beside the label is a slot, not part of the control.** Its two consumers time different things — a 30-second TOTP step on A-01, and the five-minute challenge of `architecture.md` §12.5.6's task-27.3 row on S-01 — so a timer inside the component would count a window it cannot know, and every consumer would inherit a per-second re-render of a shared control.

**Skeleton was built 11 Sep 2026 (task 115)**, the row catching up rather than a new one. `Spinner`'s rule (*"spinners are only for indeterminate waits with no known shape"*) needs the known-shape case to have a home. **Its applicable §8.1 set is empty, stated rather than left to infer**: it *is* the affordance loading resolves into, as `ChromeDrawer`'s row says of its own short set. It carries two requirements: *no loading affordance appears below 300 ms*, built as a delayed animation because a server-rendered fallback has no "before" for a transition to run from; and *skeletons match the final layout*, which the consumer owns, since a bar fills its container and each screen's measurements stay in its stylesheet.

**Feedback** — Inline field message · Callout (information · tool · success · warning · error; amended 21 Dec 2026, below) · **Expiring callout** (28 Sep 2026) · Banner (persistent, page-level) · Toast (UX-67) · Empty state · Error state · Confirmation dialogue · Consequence dialogue (§6.14) · **Dialogue** (task 170).

**Expiring callout added 28 Sep 2026 (project owner)** — the message of a reader's own submit, §8.1's Success row as amended that day: a Callout of any intent, announced as a Callout is, with a close control at its end, centred on the message (24 Oct 2026, below), **outside** the status region, so announcing the message does not read the button's name as a fourth part. It leaves once it has been readable for eight seconds — counted only while at least half of it is on screen, neither hovered nor focused, in a visible tab — or when the reader closes it, collapsing over `--motion-panel`, a millisecond under reduced motion. **A row of its own rather than a Callout variant flag**: a Callout that stands (a result that replaces its form, a load failure) is unchanged, and the difference is anatomy — the close control — and a lifetime. **It never removes itself**: it tells its caller it is done, and the caller stops rendering that outcome, recognised by identity, so the next submit's message shows again even when its words are the same. **Not the Toast**: the Components sheet's toast is a one-line surface floating over the page; this stays in the flow where the Callout was and keeps its three parts. Applicable §8.1 states: rest · held (drawn as rest) · leaving · hover and focus on the close control.

**Navigation** — Global bar · Organization switcher · Workspace nav · **Chrome drawer** · **Console nav** · **Notification bell** · **Locked nav entry** (task 173) · Wizard step list · **Stepper** (task 286) · **View tabs** (tasks 289 and 294) · Breadcrumb · **Back bar** (task 286) · Pagination · **Overflow menu** (task 170) · Back-to-context control.

**Console nav added 13 Sep 2026 (task 67.1)** — the administrative console's side navigation, drawn on every signed-in frame of `EasyESG Admin Console Screens.dc.html`: vertical, in headed sections, the current destination marked by a left rule and a weight change beside `aria-current`. **A row of its own rather than a Workspace nav variant**, because the anatomy differs — headed sections, a vertical list, and a count slot beside each destination that the artboard fills with exception-queue badges — which is UX-89's test rather than a skin. Its applicable §8.1 states are rest · hover · focus · current, and **empty**: a section with no destinations is omitted, and a navigation with none renders nothing. **The Global bar serves the console through a tone, not a second band**: the anatomy is the band's — brand at one end, actions at the other — and what differs is the surface, dark neutral where the tenant band is brand-dark, which is what `BUTTON_TONE` and `SWITCHER_TONE` already express. The account menu takes the same tone, and on the console it has no language row — the console is Romanian-only (architecture.md OQ-42), so a one-choice submenu would decide nothing. Both the band and the navigation hold the same dark values in both schemes, as the global bar's own rules do. Its present form (icons, folding, 240px and 64px) is the 25 Oct 2026 paragraph below.

**Four additions for the console's lists, 24 Sep 2026 (task 170)** — §5.2's preamble is what they serve. **Dialogue**, the Components sheet's `ui/dialog.tsx`: a modal surface for a record or a form, titled, with a close control and an optional closing row of actions, Radix `Dialog` in the stacking world §11.5's fifth recorded addition requires, so a consequence dialogue opens above it; it fills the frame at `compact`. Distinct from the consequence dialogue, which interrupts a decision and cannot hold a form. **Overflow menu**, the sheet's own specimen: a **⋯** trigger named for its row, items given as data with a destructive one set apart by a rule, and an item that opens a dialogue ending in an ellipsis. **Console nav gains its drawer** (`ConsoleDrawer`): a menu control in the band opens the same sections in a panel on the navigation's surface — below `medium` since 25 Oct 2026 (the collapsible-sidebar paragraph below). **Pagination numbers its pages and takes an optional size choice**: pages by number, with a gap past the first and before the last, between previous and next; and where the caller offers sizes, a rows-per-page choice beside the position — the footer then stays when one page holds everything, since the choice that made it one page must stay reachable. Without sizes, the one-page rule stands and the tenant screens are unchanged.

**The overflow menu's trigger, the Back-to-context arrow and the notification bell are 40 × 40, and every one-line field's box and the language switcher's trigger are 40px tall, 24 Oct 2026 (project owner)** — the height of the Button they stand beside, so a list row's *view* and its ⋯, a heading's arrow and its actions, a filter row's fields and its button, and the band's controls read as one row. The field box is one token for the text field, select, date, combobox and a fixed unit, since task 170. **The three squares' glyphs keep their drawn share of the box**: the ⋯ and the arrow 20px, the bell 24px (the icon set's grid). Where the drawings and this disagree, this governs. **Amended 21 Dec 2026 (task 286, project owner): inside a list card a row's labelled control and its ⋯ are 32 px tall**, both of them, so they still read as one row; the rest of this paragraph stands, a list's toolbar and pager included.

**The Callout, the Banner and the close controls, 24 Oct 2026 (project owner)**. **The intent icon is centred on the message's height**, in the Callout and the Banner alike, rather than set on the title's line (*until 21 Dec 2026: the icon's circle stands at the message's start, below*). **A Callout whose action is a Button stands it at the end of the line, centred on the message** — the Banner's place for its action — so a callout with a button is no taller than one without; where standing there would leave the message narrower than 16rem — a narrow column, or a label carrying an address — it stands under the message instead, by the callout's own width rather than the screen's. **An action that is a link or a sentence stays under the message**, as its third line, at every width: it is the message's *what now*, and reads as one with it. The Callout's title and body are 4px apart, as the Banner's are, and a Callout whose next step is already in its message (`action={null}`) draws no slot for one — an empty slot would leave it deeper below its text than above. **The Expiring callout's close control and the Dialogue's are 40 × 40 with a 20px glyph**, the Expiring callout's centred on the message as its icon is, the Dialogue's on its title's line.

**The console's navigation is a collapsible sidebar, 25 Oct 2026 (project owner)** — a collapsible sidebar, an icon for each destination, a control that folds it, on a light surface (*the console's dark surface until 22 Dec 2026, task 294*). **At `wide` it is the full sidebar beside the page, 240px**, each destination its icon and its label in 40px rows of 14px type, the current one filled, bold and marked by the accent rule; **its foot folds it to a 64px icon strip and back, and the console remembers the choice in that browser** — in `localStorage`, which the cookie policy lists (OQ-27, amended 26 Oct 2026). In the strip a destination's label stands beside its icon on hover and on keyboard focus, and names it to a screen reader throughout. **From `medium` to `wide` the strip is the resting state**, and its foot lays the full sidebar over the page, under the band, with the scrim, folding back when a destination is chosen. **Below `medium` the band's menu control opens the sidebar across the frame**: its head the wordmark with the close control at its far end, the operator's realm on a line of its own beneath, since the band on a phone has no room for it, and rows of 44px in 15px type for a finger. Both overlays slide in from the edge the sidebar stands on over `--motion-panel`, and not at all under reduced motion. **The account stays in the band**, not at the sidebar's foot (the owner's choice). The icons are Lucide's: *Organizații* a building, *Conturi de administrator* a person with a cog, *Acces de suport* a lifebuoy, *Furnizori de identitate* a key, *Categorii de notificări* a bell, *Operatorul platformei* a landmark. Where the console artboard's 214px column of 32px rows disagrees, this governs.

**Both dialogues hand focus back to what raised them (9 Oct 2026, task 207)** — UX-113's *sensible origin*, as built. The Dialogue and the consequence dialogue are opened by their callers' state, never by a trigger of their own, so the platform returns focus to nothing on closing. Each now returns focus to the control that held it as the dialogue opened — **or, where an item in a menu raised it, to that menu's button**, since the item closes with its menu (the console's row ⋯, the account menu, the organization switcher). A caller whose close sends the reader elsewhere keeps focus there: a finding followed from S-08's sheet lands in its field, not on the count that raised the sheet.

**Notification bell added 22 Sep 2026 (task 50.2.1)** — the Global bar's *notification centre* entry (§4.2), drawn in the commerce artboard's global tier: a 40px control (24 Oct 2026, the overflow menu's paragraph above) on the band's own light surface, the bell glyph, and the unread count at its corner as a Badge. **A part of the band rather than an application's component**, because the glyph comes from the icon set `packages/ui` alone holds (`architecture.md` §12.1); it takes its words and its behaviour from the caller, as every part of the band does. **A button since task 50.2.2**, the trigger of the panel S-26's entry point names: it spreads what a popover trigger hands it, so it opens whatever panel the caller composes around it. Its accessible name is the caller's whole sentence, count included, so the badge beside the glyph is hidden rather than read twice. Applicable §8.1 states: rest · hover · focus · expanded · count unknown · nothing unread — the last two draw the bell alone.

**Badge built 22 Sep 2026 (task 50.2.1)** — the Primitive above, for a count: two tones, *quiet* (the band's light plate, the unread count on the bell and in the compact drawer) and *alert* (the same count beside S-26's heading, in the error state's colour), each pairing measured in both schemes. It draws the number and, where it stands alone, reads the caller's words in its place; it never takes the Status chip's pill radius, which the token set reserves for chips. **Two tones added 21 Dec 2026 (task 289)**: *waiting*, in the information state's colours, for what somebody is waiting on this reader to answer — S-16's tabs — and *plain*, for how many there are of something, which asks nothing. **A fifth tone added 22 Dec 2026 (task 291)**: *attention*, amber on its own tint with no edge, for how many things a part of the page holds that want reading — S-10's *Omissions and findings*.

**The language switcher has a third tone, 24 Dec 2026 (task 305).** On a light bar whose links have no box — the marketing home's — its trigger is drawn as they are and shows the language's code, its accessible name still saying the language with the code after it. The Chrome drawer's trigger and the brand mark take that bar's colour and size through custom properties, unchanged everywhere else.

**Chrome drawer added 10 Sep 2026 (task 108)** — §4.2's chrome at `compact`, drawn as
`EasyESG Workspace.dc.html`'s specimen captioned *"390 · workspace tier as a drawer"*: the
wordmark and a close control, the workspace sections, a rule, then the global tier's own entries.
UX-73 draws every screen at 1440 · 834 · 390 and this is the third frame's answer to a band of
five destinations that does not fit one; the band itself has no compact form and hides below the
same boundary the trigger appears at. **It is a row of its own rather than the Workspace nav's
compact variant** because it carries both tiers: §4.2's workspace sections *and* the user menu's
entries, the compact bar having no avatar. Its applicable §8.1 states are closed · open · rest ·
hover · focus · current — no loading or error, since every destination is a link it already holds.

**It carries what renders** (`GlobalTier`'s standing rule): the specimen's *Notifications* is in it since task 50.2.1 and *Help centre* since task 77; *Plan & billing* arrives with billing (Phase 7). **The language choice is in it although the specimen omits it**, which is UX-76 rather
than a preference — the compact bar drops the account menu, so a locale switch left out here
would be a task made unavailable by viewport with no statement of why.

**Breadcrumb built 28 Sep 2026 (project owner)** — the Components sheet's specimen, *Reports / Raport VSME 2025 / B8*, first drawn on S-13's record as its artboard shows it. The way back as links, outermost first, then the current page as text marked current and never a link; caption-sized and muted, the steps on the accent and underlined, a slash between them (*a chevron since 21 Dec 2026, task 286*) drawn from the icon set and hidden from assistive technology, since a screen reader already hears a list of links. The router is injected, as the Workspace nav's is, and the trail is data. A Record takes it in a slot above its title and outside its heading group; a Record at a section's own address has none to offer. Applicable §8.1 states: rest · hover and focus on each step · current. *Back-to-context* stays its own entry: it returns to a place the reader came from, where the breadcrumb names where the page sits. **Built 30 Sep 2026 for S-14 (project owner)** as the destination of the Page heading's arrow rather than as a control of its own: the link that opens the page names its origin from a closed set — never an address — the page carries it through its own addresses, and the arrow resolves it to a place it builds itself; with no origin named, the arrow leads one level up.

**Wizard step list rebuilt 30 Sep 2026 (project owner, task 179.1)** — the Components sheet's specimen and the Reporting Core rail: each step a mark, then its reference and name as the link, then a line in words beside the link rather than inside its name, so the name stays the same as fields are answered and a screen reader hears the line as the link's description; the current step is marked by a left rule, a tint and `aria-current="step"`. Six states — complete, in progress, not started, omitted, waiting on B1, not applicable — each with its own mark, since none is carried by colour alone. A group heads with its roll-up: its name, a count, one segment per step and a sentence. Below `wide` the same steps are a strip of references, and at `compact` a stepper whose *All modules* opens them in a drawer. **The wizard's bar is the Wizard shell's own region**, not a Global bar variant; its arrow is the Page heading's, now one part both draw. Applicable §8.1 states: rest · hover · focus · current · the six step states · drawer closed and open.

**Page heading built 30 Sep 2026 (project owner)** — the heading with its way back: the Breadcrumb above the title, an arrow before it leading one level up, named by a visually hidden sentence, and the title with its summary as the page's one heading group. S-13's record card drew it first; it became its own entry when S-14's Index and Record took S-13's conventions, so the card, the column form of the Record and an Index all render the one heading rather than three. Without a way back it is the heading group alone. The router is injected, as the Breadcrumb's is. Applicable §8.1 states: rest · the arrow's hover and focus · without a way back.

**Locked nav entry added 28 Sep 2026 (task 173, project owner)** — a workspace section the reader's role may not open,
as §4.2's amendment of that date draws it: the section's name in the muted text role and a lock glyph, with nothing to
follow. **No visible reason, by the owner's choice**; a screen reader hears the name and a short note the application
supplies (*"(organisation administrators only)"*), and lists the entry among the links as unavailable — ARIA's disabled
link, `role="link"` with `aria-disabled` and no address, outside the tab order since pressing it does nothing. **An
entry of its own rather than a state inside each surface**, because three surfaces draw it — the Workspace nav's band,
the Chrome drawer's panel and the tenant application's account rail — and the glyph comes from the icon set
`packages/ui` alone holds (`architecture.md` §12.1), which the rail cannot reach. Each surface supplies its own row
metrics, so a locked row keeps its open siblings' rhythm. Applicable §8.1 states: rest only — no hover, focus or
current, since nothing can be pressed, and a locked section is never marked current even on its own address. The
Workspace nav and the Chrome drawer gain **locked** among their states with it. **Its specimen in `EasyESG
Components.dc.html` is owed**: the component was built from this description, and the board is where UX-89 wants it
rendered.

**Data display** — Data table (sortable, filterable, selectable; since 29 Sep 2026 a column may **fill** — sharing the width equally with the table's other filling columns — or **fit** its content, since task 293 its heading may **wrap**, and it may be centred as well as start- or end-aligned, for a short value under a wider header; a column given no size is sized by the browser as before, so a table opts in column by column) · **List card** with its toolbar and its **row actions** (task 286) · Definition list · **Key figure** (built by task 286 as the figure tile) · Comparison table · Timeline / history list · Status chip · Chart (admin only at MVP) · **Enrolment code** (a QR symbol beside the secret it encodes).

**Enrolment code was added 12 Sep 2026** (task 143), the second true addition to this inventory after One-time code and recorded for the same reason UX-89 gives. It renders an `otpauth://` Key Uri as an SVG symbol **beside**, never instead of, the base32 secret: the scan is the fast path and the typed secret is the one that works on a desktop authenticator, a screen reader and a printed recovery sheet, so neither is a fallback for the other. Its applicable §8.1 states are the ones a symbol can actually be in — **the URI absent** (the secret and its instructions stand alone), and **loading**, since the offer is fetched. There is no error state: an encoder that cannot encode a URI this product minted is a defect, not a state to design. Both consumers are credential screens — S-28 and A-19 — and a one-off in either is the defect UX-89 names. **Its colours do not follow the scheme** (task 143, 13 Sep 2026, project owner): dark modules on a light plate in both, because a camera rather than a person reads the symbol and a reflectance-reversed QR is one ISO/IEC 18004 leaves a scanner free not to decode (`architecture.md` §12.5.6's task-143 row). The plate's own ground is the quiet zone — four modules on every side — so the symbol never borrows the card's colour for the margin a scanner needs.

**The design review's parts, 21 Dec 2026 (task 286, project owner)** — §4.6's shared conventions as components, both applications', specified here before any was built. Four answers of the project owner's of that date govern where a board and the inventory disagreed: the callouts' two ambers are one and *success* stays beside *tool*; an ending is grey, whoever ended it; the phone field's countries are a table of ours with the names the reader's own system gives them; and the choice card is S-11's alone, S-39 and S-41 taking the Radio group, which is what their boards draw. **Each part is rendered in its states on the specimen page the browser suite scans with axe, in both schemes** — the specimens in `EasyESG Components.dc.html` are owed with the Locked nav entry's.

**A state pill and a callout are chosen by meaning.** The Status chip takes one of five, and no screen names a colour:

| Meaning | Colour | What it is for |
|---|---|---|
| *waiting* | azure | The other side acts next: an invitation sent, a request to a client, a question put to support |
| *done* | green | Done, granted, or in force: filed, active, access given, an export ready |
| *attention* | amber | In progress, or wants a look: a report under way, two-step verification off, a figure of low confidence |
| *problem* | crimson | Overdue, failed or locked out |
| *inactive* | grey | Ended or not started, and a label that carries no standing: declined, withdrawn, revoked, expired, removed, a category |

**An ending is not an error**: a declined request and an expired invitation are over, and red is kept for what still has to be put right. Iris stays *reasoned*'s alone and is no pill's. The words carry the state and the colour repeats it (UX-102), so the pill has no dot — five boards draw one and the rest do not.

**The Callout, the Banner and the Expiring callout share five meanings in four colours**: *information* (azure), *tool* (green — something to use, the calculator offered above a figure it can work out), *success* (green), *warning* (amber) and *error* (crimson). **The former *attention* and *warning* are one**: two ambers told a reader nothing two words did not. Rust is left to one job, a check's warning on a figure or a field, where it must be told from *in progress*. *Warning* and *error* are announced assertively and the rest politely. **The icon stands in a 36 px white circle at the message's start**, in the Callout and the Banner alike, level with the title however long the message is.

**Back bar** — `← Back` and the Breadcrumb on one surface-white bar with a hairline beneath, across the page and under the band. It starts at the page's gutter, where the band's first item does; a thin rule stands between the two; it stays at the top of the scrolling region as the page moves, flat, as the workspace tier above it is, since it is chrome and not a surface over the page. **Below the compact boundary the trail and the rule are gone and `← Back` stands alone.** The visible word is short and what a screen reader hears names the destination, beginning with the same word. A page with a trail and no way back (S-33, S-34) uses the Breadcrumb alone and never this. **The Breadcrumb's separator is a chevron** and its text the 14 px of the word beside it; its links stay underlined (UX-102). Applicable §8.1 states: rest · hover and focus on the way back and on each step · current · compact. No loading or error: every destination is known before the page is read.

**List card** — a list's three parts, composed: the **toolbar** above (the search, the filters, and at the row's end the primary action; stacked at the full width below the compact boundary), the **card** holding the Data table with its caption as the card's title, and the **pager** in the card's foot behind a hairline. Rows are inset 12 px by 16 px at both densities. **A date, a reference and a count never break across lines**: such a column takes the Data table's *fit*. **Row actions** are one labelled control filling its slot, so every row's is as wide as the widest, then a 32 px slot for the ⋯ that is kept when a row has none; both 32 px tall, above WCAG 2.2's 24 and below the 40 a control on its own takes. The card draws whichever arm its screen chose, so its states are: rest · **loading**, a skeleton of the rows in the card · **empty — first use** and **empty — filtered**, the Empty state in the card in place of the table, the toolbar staying for a filter to be undone · **error — recoverable** and **error — permission**, a Callout in the card · **refresh**, the rows staying while new ones arrive. A card without a pager is a list the api answers whole (UX-141).

**Search** — a one-line search field whose glyph, at the field's end, is its submit: pressing it or Enter searches, and nothing is searched per keystroke (each search is an address, UX-4). The glyph has a name of its own. Applicable §8.1 states: the Text field's.

**Phone** — a country's calling code, then the number, in one field box: the code's part on the unit's surface with a hairline after it, showing the country's two letters and its code, *MD +373* until another is chosen. **The list holds every country and territory with a calling code, A to Z in the reader's language**, each with its code; the codes are a committed table and the names are the ones the runtime's own locale data gives, so no wording is kept or translated here. **The two controls have two names** — the picker its own, the number the field's label. The field gives its form one value, the code and the number together, and nothing at all while the number is empty, a chosen country alone being no phone number. A number typed or pasted with its own `+` sets the country and keeps the rest; the zero a national number is written with (*069 …*) is dropped where the country's international form drops it. A stored value that names no country is shown as it is, under the default. **Whether it is a phone number is the api's to judge** (seven to fifteen digits after the `+`). Applicable §8.1 states: rest · hover · focus on either part · the list open, its chosen country marked · filled · invalid · disabled. A record that cannot be changed shows the Read-only value instead.

**Choice cards** — one of a few things that need more than a name to choose between: a glyph on a tile, a short title, what it is for in a line, a sentence more, and the radio at the card's end; the chosen card on the accent's tint behind a 2 px accent edge, its glyph on white. Real radios under one name, as the Radio group's are and for its reasons, and the whole card is the target. **S-11's two formats are its one use**; answers that are words alone are the Radio group's. Applicable §8.1 states: rest · hover · focus · chosen · disabled · invalid.

**Tick-box tiles** — any number from a short closed list, where S-07 would otherwise stack ten boxes: a tile per answer holding a real checkbox and its words, three to a row and fewer as the width falls, a ticked tile on the accent's tint with its edge. Beneath them the caller's count (*2 of 10 chosen*) and a control that unticks them all, drawn only while something is ticked. Applicable §8.1 states: rest · hover · focus · ticked · disabled · invalid. A long list, or an open one, is the Multi-select's.

**Stepper** — where a reader stands in a short sequence that is not theirs to walk freely: S-28's three steps and S-36's two. A ring per step joined by a line — a tick on the accent once done, its number in the accent's ring while current, its number in grey before that — each with its name, the current one bold, and *Step 2 of 3* in words. The steps are text and not links, which is what tells it from the Wizard step list; the current one carries `aria-current="step"` and a finished one says so to a screen reader. Below the compact boundary the names of the other steps are not drawn, though still read. One look: S-36's filled current ring is S-28's outlined one. Applicable §8.1 states: done · current · to come — all known before it is drawn.

**Key figure, as the figure tile** — a figure the reader came for: what it is, the figure at the `heading.1` size in equal-width numerals with its unit beside it, a line saying where it came from, and, at the tile's end, last year's figure with the change in words behind an arrow. **A check's warning stands beneath, in rust**, and only then is the change drawn in rust; a change no rule fired on is a fact, in the body colour. A tile that counts rows of one state (S-47) takes that state's meaning and its pill's colours, at nought as at any other count. Applicable §8.1 states: rest · **empty**, words in the figure's place saying there is none yet, never a dash or a nought · with a comparison · with a warning · by meaning. Loading is a skeleton of the tile.

**Read-only value** — an answer that cannot be changed here, in the box it was given in: 40 px, the value, and its unit inside after a hairline, on the sunken surface (UX-13: a greyed field is not a read-only one). Three kinds: **locked** — filed, or the period closed — behind a lock; **given somewhere else**, by the company's record or another module, with no lock, since it is changed there; and **not answered**, behind the lock where the report is closed to the reader and with none where the question is another page's (amended 22 Dec 2026, task 290), in words in the muted colour. The glyph carries its own words for a screen reader. Applicable §8.1 states: the three kinds; nothing here takes focus.

**Switch built 22 Dec 2026 (task 290)**, at its first consumer, S-07's *Show only what's left*: a setting that takes effect when it is turned, where a checkbox is an answer that is saved. A track and a thumb beside its words, the whole row the target, announced as a switch. States: off · on · focus · disabled.

**The Disclosure field's foot, and its answers side by side, 22 Dec 2026 (task 290)**: under a hairline, one quiet row holding last year's answer, then the change history, then *Mark as not available* at the end, wrapping where the row is narrow. *Not answered* is a pill with no edge, beside the question; the verdict tags keep theirs. **Several answers to one question stand in columns** where the card has room, each with its own label, control and foot, the question and its help said once above them; below that width they stack. **The Wizard's module group folds** to its heading line, its count and its strip of progress, with a control named for the group; the group holding the open module is open. **A Callout may show another mark in its circle** in place of its meaning's, where the message is about one thing: an eye, where somebody can see the report.

**The workspace screens' parts, 21 Dec 2026 (task 288, project owner)** — what S-05, S-06, S-13 … S-15, S-39 and the account menu needed that the inventory did not hold, or held in another form. All are `packages/ui`'s and stand on the specimen page with task 286's.

**Record card, redrawn** — the Record archetype's card form as every board of the review draws a form: the Back bar first where the record lies beneath another page, the title with the record's **state beside it** (outside the `<h1>`, so the page's name stays its name), one white card of ruled sections with its commit in the card's foot, and a side column. **Why a record is read-only stands above the card it explains**; what the last commit came to stands in the foot above its buttons, and above the card once there is no foot. The foot either rests at the card's end or, on a form taller than the window, **stays in view** (S-13's). Applicable §8.1 states: the Record's · read-only, with no foot.

**Record fields** — a card's fields two to a row where the card has the room and one where it has not, by the card's width and never the window's. A field alone on its row carries its help **beside it** rather than beneath, still read with the control.

**Record aside** — the side column: one card of ruled sections rather than a box per fact, each a small heading, what it says, a quieter note, and at most one way on — a link, or the one act the record carries that is not its save. Beside the card where both fit, beneath it otherwise. Applicable §8.1 states: rest; a section with nothing to say is not passed.

**Account menu, redrawn** (§4.2) — the person's initials, name and address, then rows of an icon and a name in ruled groups. **Three kinds of row**: one that goes somewhere or acts, a set of addresses behind a submenu (the language's), and a choice kept where it is made (the appearance's), each of the last two showing the value that holds now at the row's end. A choice's options are radio items and choosing leaves the menu open. The console's menu is the same component with its own rows. Applicable §8.1 states: rest · highlighted · open · current.

**Consequence dialogue, redrawn** — the object in a block of its own, with a second line where it needs one (a period's year and days beneath its company), then each fact as a point with a mark: what stops, what stays, and **the way back** where there is one (UX-71). A caller that has no way back to state passes none, and the consequence says so.

**Amended 22 Dec 2026 (task 293), from the advisor's and the monitor's boards.** *Row actions* take a second form, the **row control**: the labelled control and its ⋯ joined as one, sharing an edge and their outer corners, where the ⋯ holds what else that same row offers. A row with no menu draws the control alone, at the same full width. A list uses one form or the other for every row. *Data table* — a column may **wrap**: its heading breaks over lines so that a short value does not take a long heading's width, and below 1440 px such columns stand 12 px apart rather than 16. *List toolbar* — every filter is 12 rem wide unless its screen says its choices need more, as S-48's *Figures from* does.

**Smaller amendments of the same day.** *Index* — a list that passes its toolbar is drawn as the List card, either empty state inside the card under it. *Status chip* — a state may open on a decorative glyph (the lock of a locked period). *Version pin indicator* — two quiet lines rather than a bordered chip, a superseded one underlined in the warning colour with its word beside it; several pins of one thing stand as two columns, words and numbers, at a side column's two edges. *Radio group* — its cards stand two or three to a row where the caller's answers are short. *Reporting-period picker* — on Record fields, the due date ruled off; a locked period prints its values and is never this control disabled (UX-13). *Pagination* — a single page keeps its position and its size choice at the foot's two ends.

**Smaller amendments of task 289, 21 Dec 2026.** *Enrolment code* — its two halves are parts of their own, the **symbol** and the **key**, so a screen may set them in two boxes (S-28); the component both consumers knew still draws them together. The key is drawn in groups of four on a sunken ground, with room for one act beside it: **the gaps are drawn and never typed**, so what is selected, copied or read by assistive technology is the key whole. *Pagination* — one fact about the whole collection may stand beside the position (S-16's seats), said with one page as with many. *Index* — a list with one honest order passes none, and no control for it is drawn. *Checkbox* — its label may be hidden where a grid's row and column already say it, and stays its accessible name. *Text field* — read-only, it stands on the sunken ground with its value at full strength, so it reads as a value that can be copied and not as a disabled control. *Notification item* — an icon in its circle, the category and the time on one line, the unread dot beside the time, the subject's button at the start and the two marks at the end; in the panel the time carries its day, and under a day's heading it does not.

**Smaller amendments of task 291, 22 Dec 2026.** *Radio group* — its cards may be **joined into one list**, a single edge around it and a hairline between rows, for answers that are names alone and read as one short list (S-11's languages); the same radios under the same name, and an answer that carries a description keeps the cards. *Choice cards* — **the accent is the chosen card's alone**: an unchosen card's glyph stands on the sunken tile in the text's colour, so only one card of the row looks chosen. *Empty state* — it may open on a decorative icon in its circle, and **draws no action region where it has no action**, the way on being elsewhere on the same screen (S-11, whose *Export* is beside it). *Wizard shell* — a step may take the body's width rather than the reading measure where it is cards of several cells rather than questions read down a column (S-09), its foot ending at the same edge. *Document pages* — the pages stand in **groups**, a module's under its name and the few beside them under none; a page may open on its reference or on a decorative icon, and may carry a count, whose link is then named by the count in words; **the page on screen is marked** by the accent's tint, a weight and `aria-current="location"`, and which one that is, is the caller's to say. Below `wide` the list stays one strip that scrolls sideways, its captions kept for assistive technology. Its applicable §8.1 states: rest · hover · focus · current.

**Smaller amendments of task 292, 22 Dec 2026.** *Combobox* — five optional slots, each absent unless given: a **leading icon**, which takes the chevron's place where the field is a search rather than a list to open; an **icon on each option**; a **clear button** at the field's end, named by the caller for what it clears; a **guide** between the label and the box, where the open list does not cover it; and beneath the matches a **note**, which is text and never a choice, so the arrow keys pass it. **A search result is two lines**: what was found over what tells it apart, the second line read as part of the option's name. The chosen option's second line is drawn beneath the box only where the box does not say it already. The box's focus is one ring, as the text field's: it had drawn two. *Field columns* — a second arrangement beside a figure's parts, **an address**: the street on a row of its own, its other parts beside each other beneath it, a part's name and marker on one line where they fit. The inventory's search box (*Search*) is not this: it filters a list already on the screen and offers nothing to choose.

**View tabs, the inventory's since 22 Dec 2026 (task 294)** — the views of one page as a row of links beneath its title, each an address, the open one in the accent over a rule along the row. S-16 and S-26 drew them first (task 289), and the console's seven screens of several views made both applications their readers. **Links in a named navigation, not a tab list**: each is somewhere to go, so it opens in a new window and the browser's own back leaves it. A row wider than its frame scrolls, starting at the open view. Applicable §8.1 states: rest · hover · focus · current.

**Smaller amendments of task 294, 22 Dec 2026, from the console's boards.** *Data table* — its caption may be **heard and not drawn**, where a heading above says the same words; and a column may be **snug**: on one line while the table has the room, and as narrow as its words below 1280 px. *Text area* — its label and help may stand **beside the box**, where several boxes answer one thing in several languages; over it again on a phone. *Requirement list* — more than one column where its field is wide enough. *Focus archetype* — a measure of its own, **card**, 480 px, for a page that is one card and nothing else (A-01, A-20). *Panel* — may be named by a heading inside it, and give up its inset to what it holds. *Figure tile* — on the sunken ground it is drawn as a white card, the container saying so.

**Smaller amendments of task 312, 29 Dec 2026.** *Radio group* — **one answer may be out of reach while the others are not** (S-39's years): its card stands on the sunken ground in the muted text's colour with its radio dimmed, and is not faded, because its second line says why it cannot be chosen (UX-13) and a reason has to be readable. A whole group disabled while something runs keeps the faded look. *Empty state* — a page of cards may draw it as **one of its own**: its ground, its edge, its inset and its icon's two colours are the caller's to set (S-05's first report, solid-edged on the raised ground with the accent on its icon), and with nothing set it is the dashed panel it was.

**The Map is `apps/web`'s, and not the inventory's** (UX-89 as amended): only the tenant application places anything on one — S-07's sites, and since task 316 S-13's. Its colours are tier-3 tokens of the cascade, in both schemes, so it is the page's and not a picture set into it; the pin is a button, named by where it stands, and its applicable §8.1 set is rest · hover · focus · dragging · loading · error. It takes no colour, letter or picture from elsewhere: its names are set in the page's own type. **Since task 315 it has three uses of one drawing** (S-07's amendment of 30 Dec 2026): on a card, in the larger dialogue, and still on a phone.

**Dialogue — a fourth measure, *canvas* (task 315, 30 Dec 2026)**: for a surface that is one drawing, which meets the surface's edges and takes the height left between the head and the foot. 74rem wide where there is room, the whole frame at `compact` like the others.

**A tenant-only part, and why it is not above** (UX-89 as amended): the two-column frame a side card stands in is `apps/web`'s. S-16's row of tabs whose entries are addresses was the second until 22 Dec 2026, when the console's screens became its readers (*View tabs*, above).

**Domain components** — the ones that carry the product:

| Component | Defined in | Notes |
|---|---|---|
| Disclosure field | §6.2 | The atomic unit; every variant shares one anatomy. **Its help and message describe the control in its slot** (amended 16 Nov 2026, task 241; `architecture.md` §12.5.6's task-241 row): the anatomy gives each an id the caller names, as it names the question's, and every kind's control points `aria-describedby` at them, help first — help visible by default (UX-17) is also help a screen reader hears on the control |
| Module card / step | §6.1, §6.4 | Carries the roll-up state including *reasoned* |
| Validation finding | §6.4 | Always a link to the field |
| Save-state indicator | §6.7 | Text-labelled, announced on change |
| Comparative cell | §6.6 | Prior value + carry-forward action + carried marker |
| Calculation trace | §6.8 | Input → conversion → factor version → result |
| Override marker | §6.8 | Attribution + superseded value |
| Entitlement gate | §6.10 | Limit, allowance, consumption, path. **The path may be absent only where it is deferred** — S-16's seat block while no plan exists, recorded on FR-102 — and the component makes the caller state that rather than omit it (first built by task 142) |
| Usage counter | §6.10 | Consumption against a limit, in context, with UX-52's approaching warning — marked by tint and dot, and always stated in words. **Added 13 Sep 2026 (task 142)**: the artboards draw it on S-13, S-16 and S-17 and no row named it, so each would have been a one-off deciding what "approaching" looks like. Not the gate — this is the line beside an action before it is pressed, the gate is the block after |
| Consequence list | §6.10, §6.14 | Names affected objects before commit |
| Payment rail selector | §6.11 | Availability with reasons |
| Money summary | §6.11 | Net · VAT rate and basis · gross · currency |
| Notification item | §6.12 | Category, subject link, read state. **Built in `apps/web`** (task 50.2.1): the tenant application is the only one with a centre, so UX-89 as amended puts it there until the console needs it |
| Version pin indicator | §6.9 | Taxonomy / template / factor-set version in force |
| Provenance chip | §6.13 | Who, when, from where |

**UX-89** No screen shall introduce a one-off component. A need not met by this inventory is an addition to the inventory, reviewed once and reused. **Amended 14 Sep 2026 (project owner): the inventory has two homes.** A component both applications need is this section's and `packages/ui`'s, with its §8.1 state set. **A component only one application needs lives in that application's own component folders** — beside the screen under `features/`, or in the app's `shared/` (and `realm/` in the console) when several of its screens read it — laid out by the two folder skills, and never inlined in a route file. It keeps what makes an inventory component safe: colour, space and type only from the token cascade (UX-127), every string a catalogue key, and the application's own accessibility checks over it. **It moves to `packages/ui` the day the other application needs it**, rather than being copied. Reason (task 67.9): read as *everything goes in `packages/ui`*, the rule made the worse answer look compliant — A-07's 500-character reason shipped as a single-line field.

### 11.6 Typography, space, shape, elevation, iconography, motion

**UX-82** Type shall be specified as a **role scale**, not a font list. Any typeface satisfying §9.5, §10 and UX-84 may be substituted. The delivered families are **Onest** (weights 400/500/600/700) for text and **IBM Plex Mono** (400/500) for identifiers, token names, payment references and code, both self-hosted.

| Role | Spec |
|---|---|
| `display` | Onest 600 · 40/44 · −0.02em |
| `heading.1` | Onest 600 · 28/34 |
| `heading.2` | Onest 600 · 21/26 |
| `heading.3` | Onest 600 · 17/22 |
| `body` | Onest 400 · 15/24 · max 68ch |
| `body.strong` | Onest 600 · 15/24 |
| `label` | Onest 600 · 14/20 |
| `caption` | Onest 400 · 13/19 |
| `numeric` | Onest 500 · 19/26 · **tabular lining figures** |
| `code` | IBM Plex Mono 400 · 14/22 |

**UX-83** A **tabular-lining numeric** treatment shall be used for every quantity, figure, money amount and identifier, so that columns align and digits do not shift between states.

**UX-84** The typeface shall carry complete Romanian diacritics (ș, ț with **comma-below**, not the Turkish cedilla forms, plus ă, â, î) and **full Cyrillic** coverage. A typeface substituting cedillas is disqualified regardless of appearance — Romanian readers see it immediately. Unconditional since three locales are live (§9.1, OQ-1). The realistic failure is not typeface choice but **font subsetting silently dropping Cyrillic**, which passes English review unnoticed; the self-hosted subsets are verified for both scripts at Phase 0, not at the end.

**UX-85** Spacing shall derive from a single 4px-based scale; **arbitrary values are prohibited**.

`--space-1 2` · `--space-2 4` · `--space-3 8` · `--space-4 12` · `--space-5 16` · `--space-6 24` · `--space-7 32` · `--space-8 48` · `--space-9 64` · `--space-10 96`

The two densities of §11.4 come from this one scale, differing only in which steps they choose — **comfortable** is the tenant default, **compact** belongs to the admin queues. Radius: `--radius-1 3px` inputs, chips, markers · `--radius-2 6px` cards and panels · `--radius-3 10px` dialogues · `--radius-pill` status chips only. **Nothing is rounder than a dialogue.**

**UX-86** Elevation shall carry meaning — **transience, not importance** — and never decoration. Exactly three levels: `--elevation-0` flat, for content, so **a card does not float**; `--elevation-1` `0 1px 2px rgba(22,27,32,.06), 0 2px 6px rgba(22,27,32,.05)` for popover and sticky bar; `--elevation-2` `0 4px 12px rgba(22,27,32,.10), 0 12px 32px rgba(22,27,32,.10)` for dialogues and re-authentication. **Amended 21 Dec 2026 (project owner, task 288) — one card floats, and it is a request.** A pending support-access request (UX-124) is a card at the foot of the window's end, over the page at `--elevation-2`, that stays until it is answered and folds to a bar on its own control; it is transient by nature, which is what elevation says. **Nothing else may take this exception.** What it owes for floating: while it is drawn, the regions that scroll keep a focused control clear of it (WCAG 2.2 SC 2.4.11), it stands above the cookie banner, and at `compact`, where it would cover half the page, it opens folded. *(`S-05-home-support-request`)*

**UX-87** Icons shall be a single coherent set, shall never appear without an accessible name, and shall never be the sole carrier of meaning for state or action.

**UX-88** Motion shall be functional only: state transitions, entry and exit of transient surfaces, and progress. Nothing essential shall be conveyed by animation alone, and `prefers-reduced-motion` drops every motion to an instant state change. Four durations and **one curve**, which are the only permitted values: `--motion-instant 80ms` hover, focus, checkbox · `--motion-quick 160ms` toast, tooltip, inline message · `--motion-panel 240ms` validation panel, dialogue, applicability change · `--motion-ease cubic-bezier(.2, 0, .2, 1)` — no bounce, no overshoot.

**All values above are reproduced from `packages/ui/src/styles/tokens.css`, which is authoritative.** UX-87's set is Lucide (OQ-15), drawn at 20 px and 24 px on a 24 px box; the prototypes' text glyphs (`✓ ! ≠ × — ⊘ 0`) are placeholders for it. Illustration and photography are likewise placeholders and nothing in the set depends on imagery.

### 11.7 National baseline — the Unified Design Model (MUD)

| | |
|---|---|
| **Name** | *Modelul Unitar de Design* (MUD) — the Unified Design Model |
| **Owner** | Agenția de Guvernare Electronică (AGE) |
| **Legal basis** | Government Decision **HG 677/2025**, and AGE Director Order 3005-094 of 29 October 2025 |
| **Launched** | 11 November 2025 |
| **Location** | `https://mud.egov.md` · contact `design@egov.md` |
| **Structure** | Scop și Principii · **Fundamente** (colour, typography, spacing, icons, base styles) · **Componente** · **Șabloane și Modele** |
| **Accessibility baseline** | WCAG **2.1** |
| **Documentation language** | Romanian |
| **Licence** | **CC BY-NC-ND 4.0** — attribution, **non-commercial**, **no derivatives** |
| **Binding on** | Mandatory for service providers and specialised central public authorities building electronic platforms, services and official websites, under the State Information Resources Coordination Methodology. Voluntary for other public bodies. |

Under the private-SaaS posture recorded in *Private Monetization Architecture*, this platform is a commercial product and MUD is **not binding on it**. Two facts nonetheless make MUD a first-class design input: the public-sector deployment is an explicit target (a ministry-operated national platform repositioned as a future Licensee/Enterprise customer, at which point MUD conformance becomes a procurement precondition); and familiarity is a usability asset, since the target user has already used MPass, MSign and the `servicii.gov.md` portal.

The licence is a real constraint. CC BY-NC-ND 4.0 prohibits both commercial use and derivative works, so a commercial SaaS cannot lawfully ship MUD's foundations, components or assets — nor a modified version of them — on the strength of the public licence alone.

**UX-129** The platform shall be designed to be **MUD-compatible without being MUD-dependent**. MUD shall be treatable as an alternative theme and component mapping applied at tier 1 and tier 3 of the token architecture (§11.2), never as an assumption baked into layout, component contracts or interaction patterns.

**UX-130** The design system shall maintain a **MUD mapping table** — platform component → nearest MUD component, with divergences and their reasons recorded. The table is a deliverable (§13.5) and is reviewed whenever MUD publishes a new version.

**UX-131** MUD assets, components, foundations and derivative works **shall not be incorporated into the commercial product** without written licensing clearance from AGE beyond CC BY-NC-ND 4.0. Until such clearance exists, MUD informs *convention* — naming, structure, interaction expectations — and contributes no code, no asset and no token value. Obtaining a position from AGE on commercial and public-deployment licensing is an open action, owned outside the design team (OQ-3).

**UX-132** Where a public-sector deployment is in scope, MUD conformance shall be satisfied by swapping the theme and the component mapping — not by redesigning screens, flows or content. §4.4, §4.6, §6 and §8.1 are theme-independent by construction and shall remain so.

**UX-133** MUD's WCAG 2.1 baseline shall be treated as a **floor, not a target**. This specification holds WCAG 2.2 AA (§10), which is a superset; a MUD-themed deployment inherits the higher standard and shall not regress to 2.1.

**UX-134** MUD documentation is Romanian-only. Any MUD-derived convention adopted here shall be restated in this specification's own terms and translated into all live locales, so that no design obligation exists solely in a document the delivery team may not be able to read.

**Second theme.** The second theme required by UX-79 shall be a **MUD-approximating theme** built from MUD's publicly previewable foundations, converting an abstract portability claim into standing evidence for a public-sector tender.

### 11.8 The generated document as a design surface

The PDF is what a bank, buyer or auditor reads. It is a designed artefact, not a print of the screen.

**UX-117** The document shall have its own layout and typographic system, sharing tokens with the interface but not its layout: a cover carrying entity, period, module scope, taxonomy version and generation date; a contents list; one section per module in standard order; indicator tables with comparatives; and a provenance page naming template version, taxonomy version, factor-set version and generating user.

**UX-118** Print structure shall be controlled explicitly — page breaks, running headers, page counters, table header repetition, orphan and widow control, and no table split that separates a figure from its unit.

**UX-119** Gaps shall be marked visibly and consistently: `not available` with its stated reason, a section omitted as classified or sensitive named as such, and unresolved findings shown rather than omitted (UC-42, UX-25). A reader shall never be unable to tell the difference between a zero, a gap and an omission.

**UX-120** Structure shall be tagged for accessibility — reading order, heading levels, table header scope, alternative text, artefact marking — and validated against PDF/UA-1 and PDF/A-2a in the export regression suite.

**UX-121** The document shall be legible in monochrome print. No state, emphasis or distinction shall depend on colour.

**UX-122** The Excel export preserves the official EFRAG template's own presentation exactly; the platform contributes values and nothing else. Its only design surface is the interface that produces it (§6.9).

---

## 12. Administrative interface specifics

Same tokens, same primitives, deliberately different composition.

### 12.1 Divergence from the tenant surface

| Dimension | Tenant | Admin |
|---|---|---|
| Density | Comfortable | Compact (§11.4) |
| Primary archetype | Wizard | Exception queue |
| Input model | Pointer-first, guided | Keyboard-first, bulk-capable |
| Expertise assumed | None | High |
| Viewport support | compact → extra | designed for wide and extra, adapting below them (UX-77 as amended 24 Sep 2026) |

### 12.2 The blast-radius pattern

**UX-123** Every operation with cross-tenant blast radius — content publication, taxonomy migration, factor-set update, plan version change — shall follow one pattern: **preview → scope disclosure (how many organizations, how many reports) → confirm → progress → result → one-step revert or documented compensation** (UC-72, UC-78, UC-80, UC-92).

This pattern governs A-03, A-04, A-05, A-09 and A-17.

### 12.3 Support access

**UX-124** Support access to tenant content shall require a stated reason and a ticket reference, shall display its own expiry countdown while active, and shall be visibly logged (UC-85, UC-86). The console shall make it evident that the access is observed. **Amended 14 Sep 2026 (project owner, task 67.9): and the organization shall see it.** An Organization Administrator grants or declines a pending request from a banner on the tenant surface; while access lasts, every member of the organization sees a banner naming the operator, the ticket, the reason and the time left, from which an Organization Administrator can end it (A-07's *organization's side*). **Redrawn 21 Dec 2026 (project owner, task 288).** The pending request is a floating card (UX-86's one exception): the operator's address, the ticket and the reason, what granting would let them do, and *Decline* beside *Grant access*, with the time it lapses. Access that is running is a slim light-green bar under the band, one line at `wide`: what support can read and until when, the ticket, and *End access now* for an Organization Administrator. The bar still names the operator and the reason, which its ticket opens, so nothing a member could read is lost to its one line at `wide`; narrower, the words take as many as they need and the control keeps to the first.

### 12.4 Exception queues as financial assertions

**UX-125** Exception queues shall require a rationale on every manual resolution — unmatched payment, manual mark-paid, write-off, refund — because each is a financial assertion (UC-139, UC-140, UC-144).

This governs A-10, A-11, A-13 and A-14.

### 12.5 The append-only ledger

**UX-126** The billing audit ledger shall be presented as append-only: entries are superseded, never edited, and the interface shall offer no affordance that implies otherwise (UC-163).

---

## 13. Traceability: screen ↔ use case ↔ functional requirement

### 13.1 Screen ↔ use case ↔ FR matrix

Use case citations reproduce the *Serves* column of §4.4 verbatim. FR citations reproduce each screen's own *FRs* line in §5, which names the same links as the requirements' Surfaces rows (§5.0) (regenerated from those lines 6 Oct 2026).

**Every public-tier row cites a requirement.** S-34 cites FR-212, written 30 Oct 2026 when task 77.1 decided UC-182's channel, closing `functional_requirements.md` §9.4 **G-9**. S-29, S-30 and S-31 cite FR-204, FR-205 and FR-206, written for UC-177, UC-178 and UC-179 on 5 Oct 2026 (project owner, task 182); S-30's quality obligation remains NFR-5.

| Screen | Name | Actors | Use cases | Functional requirements |
|---|---|---|---|---|
| S-01 | Sign in / register / provider choice | CA | UC-01 … 05, UC-194, UC-195 | FR-1, FR-2, FR-4, FR-5, FR-9, FR-10, FR-11, FR-82, FR-95, FR-204, FR-205, FR-208, NFR-95 |
| S-02 | Verify email · reset password · set password | CA | UC-03, 08, 09 | FR-1, FR-2, FR-3, FR-6 |
| S-03 | Accept invitation | CA | UC-15 | FR-1, FR-2, FR-11 |
| S-04 | Create organization | OA | UC-49, UC-196, UC-216 | FR-13, FR-14, FR-190, FR-213 |
| S-05 | Home / organization overview | all | UC-16, 67 | FR-9, FR-12, FR-23, FR-41, FR-54 |
| S-06 | Reports index | RC, OA | UC-17, UC-213 | FR-20, FR-25, FR-26, FR-41, FR-53, FR-66, FR-104, FR-177, FR-210 |
| S-07 | **Report wizard — module step** | RC | UC-18 … 31, 37, 45, 46, 183 … 192, 227, 230 | FR-5, FR-20, FR-24, FR-26, FR-27, FR-28, FR-29, FR-30, FR-31, FR-32, FR-33, FR-34, FR-37, FR-38, FR-39, FR-40, FR-41, FR-42, FR-45, FR-46, FR-47, FR-54, FR-104, FR-177, FR-208, FR-210, FR-222, FR-225 |
| S-08 | Validation panel (in-wizard, persistent) | RC | UC-37 … 40 | FR-16, FR-40, FR-41, FR-42, FR-43, FR-44 |
| S-09 | Carbon calculator | RC | UC-32 … 34, 215 | FR-20, FR-33, FR-34, FR-35, FR-36, FR-71, FR-211 |
| S-10 | Report preview | RC | UC-41 | FR-36, FR-44, FR-48 |
| S-11 | Export dialogue and history | RC | UC-42 … 44, 48, 231 | FR-16, FR-42, FR-44, FR-49, FR-50, FR-51, FR-52, FR-53, FR-226 |
| S-12 | Field change history | RC, OA | UC-47 | FR-54, FR-55 |
| S-13 | Entities index and entity record | OA | UC-51 … 55 | FR-16, FR-17, FR-18, FR-19, FR-20, FR-27, FR-42, FR-54, FR-107 |
| S-14 | Reporting periods | OA | UC-56 … 58 | FR-21, FR-22, FR-45, FR-66 |
| S-15 | Organization profile | OA | UC-50 | FR-15, FR-16 |
| S-16 | Users & access | OA | UC-59 … 64, 175, 197, 198, 201 … 204, 217, 221 … 224, 227 | FR-9, FR-55, FR-56, FR-57, FR-58, FR-59, FR-60, FR-101, FR-102, FR-171, FR-173, FR-191, FR-195, FR-196, FR-197, FR-198, FR-203, FR-214, FR-218, FR-219, FR-220, FR-222 |
| S-17 | Plan, entitlements and usage | OA | UC-65, 66, 209 | FR-85, FR-90, FR-101, FR-105, FR-142 |
| S-18 | Plan comparison and selection | OA | UC-96 … 98 | FR-84, FR-85, FR-86, FR-88, FR-89, FR-91, FR-92, FR-93, FR-142 |
| S-19 | Order, summary and confirmation | OA | UC-110 … 115 | FR-86, FR-92, FR-94, FR-95, FR-96, FR-108, FR-109, FR-110, FR-111, FR-112, FR-113, FR-114, FR-118, FR-124 |
| S-20 | Payment hand-off and return | OA | UC-116 … 121 | FR-112, FR-114, FR-115, FR-116, FR-117, FR-118, FR-119, FR-121 |
| S-21 | Payment instruments | OA | UC-118, 119 | FR-115, FR-117, FR-120 |
| S-22 | Invoices and documents | OA | UC-132, 157, 209 | FR-104, FR-119, FR-121, FR-122, FR-125, FR-128, FR-129, FR-136, FR-146 |
| S-23 | Billing account | OA | UC-108 | FR-106, FR-107, FR-127 |
| S-24 | Subscription status and history | OA | UC-99 … 107 | FR-87, FR-90, FR-93, FR-94, FR-95, FR-96, FR-97, FR-98, FR-103, FR-104 |
| S-25 | Enterprise request | OA | UC-153 | FR-142 |
| S-26 | Notification centre | CA | UC-165 … 167, 235 | FR-70, FR-160, FR-161, FR-162, FR-164, FR-165, FR-166, FR-203, FR-228 |
| S-27 | Profile, language, notification preferences | CA, all | UC-13, 14, 168 | FR-9, FR-10, FR-52, FR-163, FR-169 |
| S-28 | Credentials and linked identities | CA | UC-10 … 12, UC-193 | FR-7, FR-8, FR-95, FR-208, NFR-95 |
| S-29 | Marketing home | VI | UC-177 | FR-204 |
| S-30 | Legal documents (terms · privacy · cookies) | VI, all | UC-178 | FR-5, FR-204, FR-205, FR-206, NFR-5 |
| S-31 | Cookie choice | VI | UC-179 | FR-205, FR-206 |
| S-32 | Help centre | VI, CA | UC-180 | FR-61, FR-204 |
| S-33 | Help article | VI, CA | UC-181 | FR-61, FR-64 |
| S-34 | Write to support | VI, CA | UC-182 | FR-212 |
| S-35 | Organization unavailable | CA | UC-16 (failure path) | FR-12 |
| S-36 | Complete your account | CA | UC-02, UC-03 | FR-2, FR-3, FR-9 |
| S-37 | Choose organization | CA | UC-16, UC-203, UC-223 | FR-12, FR-197, FR-219 |
| S-38 | Unsubscribe from an email | CA | UC-173, UC-168 | FR-163, FR-169 |
| S-39 | New report | RC, OA | UC-18, UC-56, UC-192 | FR-21, FR-25, FR-26, FR-66, FR-177 |
| S-40 | Client roster | AD | UC-199, UC-200, UC-205 | FR-193, FR-194, FR-199, FR-202 |
| S-41 | Request access to a client | AD | UC-198 | FR-192, FR-202 |
| S-42 | Consolidated client status board | AD | UC-206, UC-207 | FR-200, FR-201, FR-202 |
| S-44 | Monitored-client roster | MO | UC-219, UC-220 | FR-216, FR-217 |
| S-45 | Add a client | MO | UC-218 | FR-215 |
| S-46 | Report requests | MO | UC-225, UC-226 | FR-221 |
| S-47 | Portfolio progress board | MO | UC-228, UC-232, UC-233 | FR-223, FR-227, FR-228 |
| S-48 | Combined figures | MO | UC-229, UC-232 | FR-224, FR-227 |
| S-49 | Review a migrated report | OA | UC-78, UC-79 | FR-69, FR-70 |
| A-01 | Admin sign-in (MFA) | PA, BO | UC-68 | FR-75, FR-80 |
| A-02 | Organization register | PA | UC-69, UC-214 | FR-76, FR-77, FR-209 |
| A-03 | Content and translation console | PA | UC-71 … 74 | FR-61, FR-62, FR-63, FR-64, FR-74 |
| A-04 | Taxonomy versions, mappings, migration runs | PA | UC-75 … 79 | FR-51, FR-65, FR-66, FR-67, FR-68, FR-69, FR-70, FR-166 |
| A-05 | Factor sets, thresholds, validation rules | PA | UC-80 … 82 | FR-35, FR-71, FR-72, FR-73, FR-74, FR-166 |
| A-06 | Adoption metrics | PA | UC-83, 84 | FR-83, FR-105 |
| A-07 | Support access request and audit log | PA | UC-85, 86 | FR-78, FR-79 |
| A-08 | Admin accounts and system audit log | PA | UC-87, 88 | FR-62, FR-80, FR-81, FR-159 |
| A-09 | Plan catalogue, entitlements, pricing, discounts | BO | UC-89 … 95, 208 | FR-84, FR-85, FR-86, FR-87, FR-88, FR-89, FR-202 |
| A-10 | Reconciliation workspace | BO | UC-137 … 140 | FR-131, FR-132, FR-133, FR-134 |
| A-11 | Collections and dunning | BO | UC-141 … 144 | FR-135, FR-136, FR-137, FR-138 |
| A-12 | Invoicing, credit notes, numbering series | BO | UC-126 … 136 | FR-121, FR-122, FR-123, FR-124, FR-125, FR-126, FR-127, FR-128, FR-129, FR-130 |
| A-13 | e-Factura transmission exceptions | BO | UC-130 | FR-126, FR-127 |
| A-14 | Refunds and chargebacks | BO | UC-145 … 147 | FR-139, FR-140, FR-141 |
| A-15 | Enterprise quotes and contracts | BO | UC-153 … 159 | FR-142, FR-143, FR-144, FR-145, FR-146, FR-147 |
| A-16 | Revenue, VAT export, billing audit ledger | BO | UC-160 … 164 | FR-148, FR-149, FR-150, FR-151, FR-152 |
| A-17 | Notification categories and templates | PA | UC-176 | FR-74, FR-173 |
| A-18 | Identity provider configuration | PA | UC-70 | FR-74, FR-82 |
| A-19 | My credentials (operator's own password, second factor, recovery codes) | PA, BO | UC-212 | FR-80 |
| A-20 | Accept an administrator invitation | PA, BO | UC-87 | FR-75, FR-80 |
| A-21 | The platform operator (the legal documents' controller) | PA | — | FR-205 |
| A-22 | Support requests (marking what support has answered, exporting or erasing a requester's account data, and recording data-subject requests) | PA | UC-182 | FR-212, FR-207 |
| A-23 | What readers search for (the help centre's searches) | PA | UC-236 | FR-61, FR-81 (its behaviour has no block of its own: `architecture.md` §12.5.6's task-232 row) |
| A-24 | The platform's status (what S-32 reports) | PA | UC-237 | FR-74, FR-81 (its behaviour has no block of its own: `architecture.md` §12.5.6's task-233 row) |
| *(global tier)* | User menu — log out | CA | UC-06 | FR-5 |
| *(inline)* | Re-authentication over preserved context | CA | UC-07 | FR-5 |
| *(global tier)* | Organization switcher | CA | UC-16 | FR-12 |

### 13.2 Design rule group ↔ requirements discharged

Reproduced from the source specification's traceability table, including its own ordering. **Four FR ranges were corrected on 18 Aug 2026 against the FR register (OQ-9); the source's own values are shown struck through.** Remaining observations are noted in §13.3 rather than corrected here.

| Design area | Rules | Discharges |
|---|---|---|
| Surfaces and IA | UX-1 … UX-8 | UC-16, UC-67, ~~FR-56 … 60~~ → **FR-12, FR-23, FR-75**, NFR-16 |
| Report wizard | UX-9 … UX-13 | UC-17 … 31, NFR-8, NFR-76 |
| Disclosure field | UX-14 … UX-19 | UC-19 … 31, ~~FR-13 … 40~~ → **FR-24 … FR-32**, NFR-78 |
| Validation | UX-20 … UX-25 | UC-37 … 40, ~~FR-41 … 45~~ → **FR-40 … FR-44** |
| Applicability | UX-26 … UX-30 | UC-26, 28, 30, 81, ~~FR-46~~ → **FR-28** |
| Comparatives | UX-31 … UX-33 | UC-45, 46 |
| Draft integrity | UX-34 … UX-39 | UC-06, 07, 35, 36, NFR-40 |
| Calculator | UX-40 … UX-44 | UC-32 … 34, FR-33 … 36 |
| Preview and export | UX-45 … UX-49 | UC-41 … 44, 48, NFR-42, NFR-82 |
| Entitlement | UX-50 … UX-54 | UC-101, 142, 149 … 151, NFR-80 |
| Checkout | UX-55 … UX-60 | UC-110 … 121, NFR-74 |
| Notifications | UX-61 … UX-67 | UC-165 … 176, NFR-106 … 109 |
| Traceability | UX-68 … UX-69 | UC-47, 63 |
| Destructive actions | UX-70 … UX-72 | UC-57, 58, NFR-80 |
| Layout | UX-73 … UX-77 | NFR-8, NFR-77 |
| National baseline (MUD) | UX-129 … UX-134 | HG 677/2025, NFR-16, NFR-75, NFR-88; Licensee/Enterprise path (UC-153 … 159) |
| Foundations | UX-78 … UX-88 | NFR-16, NFR-75 |
| Components | UX-89 | NFR-88 |
| States | UX-90 | NFR-79 |
| Content | UX-91 … UX-98 | UC-71 … 74, NFR-23 … 25, NFR-78, NFR-79 |
| Accessibility | UX-99 … UX-114 | NFR-75, NFR-76, NFR-82 |
| Performance | UX-115 … UX-116 | NFR-38 … 46 |
| Document design | UX-117 … UX-122 | UC-42, 43, NFR-75, NFR-82 |
| Admin console | UX-123 … UX-126 | UC-68 … 88, 137 … 164, NFR-65 |
| Governance | UX-127 … UX-128 | NFR-85 … 89 |

### 13.3 Coverage observations

All identifiers cited in this document fall inside `UC-01` … `UC-235`, `FR-1` … `FR-229`, `NFR-1` … `NFR-105`, and `NFR-106` … `NFR-109` (`non_functional_requirements.md` §4.16). The following are consistency observations against the source's own citations, carried forward as open questions rather than silently corrected:

| Observation | Detail | Logged as |
|---|---|---|
| Two RC use cases have no screen in the inventory | UC-35 (autosave in-progress report data) and UC-36 (resume an in-progress report draft) are RC use cases discharged by the draft-integrity pattern (§6.7) inside S-07, but neither appears in any *Serves* column. UX-7 requires every human-actor use case to have a screen or a named global-tier pattern; the pattern exists, the inventory entry does not | OQ-5 |
| One OA use case has no screen | UC-122 (pay through the merchant-of-record checkout) is an OA use case, registered as an adapter and inactive at MVP (D-8, FR-114). No screen serves it, which is consistent with its inactivity but leaves UX-7 formally unmet | OQ-5 |
| ~~UC-16 is listed twice~~ | **Resolved** — split by behaviour: S-05 owns *view memberships*, the global-tier switcher owns *switch active organization*, and S-37 owns it where none is chosen (amended 15 Sep 2026, task 83) | OQ-6, closed |
| ~~§13.2 FR ranges do not align with the FR register in four rows~~ **Resolved — all four corrected in §13.2** | The four ranges and their corrections are §13.2's struck-through values; OQ-9 records why | OQ-9 |
| ~~Two archetype labels are not among the nine~~ | **Resolved** — *Wizard sub-flow* (S-09) and *Comparison* (S-18) are compositions inheriting their base's full state set | OQ-7, closed |
| ~~One internal cross-reference does not resolve~~ | **Resolved** — UX-25 now cites UC-42, FR-44, BR-VAL-4; UX-122 stands on FR-50, FR-51, NFR-20 | OQ-8, closed |

### 13.4 Definition of done for a screen

A screen is complete when: every state in §8.1 is designed · every string is a content key, none hardcoded · the layout survives +40 % expansion in all live locales · keyboard path and focus order are specified · the accessible name of every control is specified · loading, error and permission behaviour are specified · every action is traceable to a use case · every message satisfies the three-part formula · behaviour is specified at all four breakpoints · dark scheme is verified.

**Review gates.**

| Gate | Checks |
|---|---|
| Design review | Archetype conformance, component reuse, state completeness, consequence disclosure |
| Content review | Reading level, three-part messages, glossary conformance, all live locales (NFR-78, NFR-79) |
| Accessibility review | §10, automated plus manual, before merge |
| Usability testing | ≥ 8 SME participants, before launch and on any wizard restructure (NFR-76) |
| Print review | §11.8, on every taxonomy or template version rollout |

### 13.5 Governance and governed artefacts

**UX-127** Tokens are the single source of truth, authored once and consumed identically by the tenant application, the admin console, the print layer and email. A value that exists only in a design file or only in code is a defect.

**UX-128** This specification is versioned alongside the FR/NFR registers. A change to a `UX-n` rule is an amendment recorded with its rationale, not a silent edit.

Artefacts this specification governs, **with their delivered locations**: token set — `packages/ui/src/styles/tokens.css` since Phase 0 (a second, MUD-approximating theme per §11.7 is still outstanding) · screen designs — `design/screens/`, fourteen hi-fi prototypes covering every screen in the §4.4 inventory at 1440/834/390 · component library with documented states · **MUD mapping table (UX-130)** · page archetype templates · screen designs per §4.4 and §5 · content and glossary sets per locale · print stylesheet and document templates · email templates · accessibility conformance record · usability test report.

---

## 14. Open questions

| ID | Question | Why it matters | Owner |
|---|---|---|---|
| OQ-1 | **Closed 18 Aug 2026 — three live locales: RO source, EN and RU separately authored.** Ratified into NFR-23 and FR-63 per `architecture.md` §17.1 / `non_functional_requirements.md` C-3. Russian is separately authored, never machine-translated. | Resolved, and all three dependencies are now in MVP scope: the Russian export caveat (UX-47, UX-98) ships, full Cyrillic typeface coverage is an MVP procurement constraint (UX-84), and the +40 % expansion budget is measured against Romanian as source across three locales.  Russian is not an EU language and is not in EFRAG's official template or taxonomy label set, so the caveat pattern is factually correct as written — Russian VSME labels are platform-authored with no EFRAG standing. **NFR-24 binds English alone and the caveat covers Romanian too** — `ro`'s label linkbase is a stub (1 Sep 2026, task 33.2; T-14, UX-47, UX-98, `problem_overview.md` OQ-5). | Requirements owner — decided. Also closed in `actors.md` OQ-9 and `non_functional_requirements.md` C-3 |
| OQ-2 | **Closed 18 Aug 2026 — the visual identity layer is delivered and §11 carries every value.** `design/tokens.css` (since Phase 0 `packages/ui/src/styles/tokens.css`) is the single source of truth: pine accent ramp, cool slate neutrals, five state hues with a text-safe step and a tint each, the 4px space scale, four radii, three elevations, four motion durations and one curve, the Onest / IBM Plex Mono families with ten type roles, a two-layer focus ring, and — set in the same pass from standard conventions — the layout values UX-73 required: **`--content-max` 1200px, 12 fluid columns, gutter 24px at ≥1024 and 16px below**, all drawn from the existing space scale rather than invented. | Every `UX-n` rule in §11 is now verifiable against a value, and the second theme UX-79 requires can be produced because tier 1 is swappable. `packages/ui` can fix its layout primitive at Phase 0 without a screen inventing its own. UX-87's icon set was a separate question, closed by OQ-15 (Lucide). | Visual identity layer — delivered and complete |
| OQ-3 | **AGE's written position on licensing MUD** for (a) a commercial deployment and (b) a public-sector deployment of this platform. Until it exists, UX-131 stands and MUD contributes convention only — no code, no asset, no token value | Determines whether the MUD-approximating second theme can ship, and what "MUD conformance" costs in a public-sector tender | Owned outside the design team |
| OQ-4 | **Closed 18 Aug 2026 — the machine states (UC-37, FR-40) are canonical; the design states are presentation labels derived from them.** The mapping is declared once in `packages/contracts`. Reconciliation exposed that the eight design states span three axes, not one: six are field validation outcomes, `not_material` is section-level materiality (FR-41) and `nil_return` is answer semantics. See the resolved vocabulary note in §6.4. | Resolved. The component contract, the API and the test suite are written against one enum — `ValidationState` — and the two mis-filed states move to the axes that own them, which the flat list could not express simultaneously. | Requirements owner with design — decided |
| OQ-5 | **Closed 18 Aug 2026 — UX-7 gains two exhaustively enumerated exemption classes**, rather than the inventory gaining invented entries. *Pattern-discharged:* UC-35 and UC-36, inside S-07's draft-integrity pattern. *Inactive at MVP:* UC-122, per D-8/FR-114. | Resolved. The question offered exactly this choice and the exemption is the right half: UC-35 and UC-36 are continuous behaviours of a screen rather than destinations, so an inventory entry for them would make the inventory describe things that are not screens — weakening the coverage contract UX-7 exists to hold. Both lists are closed sets; adding to either is an amendment to UX-7. | Design — decided |
| OQ-6 | **Closed 18 Aug 2026 — split by behaviour, not assigned twice.** S-05 owns *view memberships* (screen content); the global-tier switcher owns *switch active organization* (a session-scope action available everywhere). **Amended 15 Sep 2026 (project owner, task 83):** S-37 owns the switch where the session has chosen no organization, since the switcher needs one to name (§4.5). | Resolved, and the double count is gone: a coverage audit counts UC-16 once, against two owners of two distinct behaviours. The apparent duplication was the use case's own name — "view memberships **and** switch active organization" — carrying two behaviours that genuinely live in different places. | Design — decided |
| OQ-7 | **Closed 18 Aug 2026 — they are compositions, not archetypes**, and the inheritance rule is now stated: a composition inherits the complete state set of its base and defines none of its own. *Wizard sub-flow* (S-09) composes Wizard; *Comparison* (S-18) composes Index/Status. | Resolved. UX-8 is satisfied because a composition has a full state definition, inherited. Promoting them to archetypes ten and eleven was rejected: it would put two names on one state set, which is the same defect OQ-4 found in the validation vocabulary. | Design — decided |
| OQ-8 | **Closed 18 Aug 2026 — the citation is corrected to the obligation it actually depends on.** UX-25 now cites **UC-42, FR-44 and BR-VAL-4** (export permitted with unresolved findings after explicit warning, gaps marked visibly). The source's "§15.4" was unresolvable — its §15 has no numbered subsections. | Resolved. Traceability from the normative rule to its obligation holds. UX-122's citation was checked in the same pass and needs no change — it stands on FR-50, FR-51 and NFR-20, which resolve. | Design — decided |
| OQ-9 | **Closed 18 Aug 2026 — all four corrected in §13.2**, with the source's values struck through rather than deleted. *Surfaces and IA* ~~FR-56 … 60~~ → **FR-12, FR-23, FR-75** (the FRs UC-16 and UC-67 actually discharge, plus the administrative-surface split). *Disclosure field* ~~FR-13 … 40~~ → **FR-24 … FR-32**. *Validation* ~~FR-41 … 45~~ → **FR-40 … FR-44**. *Applicability* ~~FR-46~~ → **FR-28**. | Resolved. The traceability table is what a reviewer uses to check that a design discharges its requirements, and three of the four wrong ranges would have produced a **false pass** — citing requirements the design does not discharge while omitting the ones it does. Ranges verified against `architecture.md` §17.5's component-to-FR map. | Design, with the requirements owner — decided |
| OQ-10 | **Closed 18 Aug 2026 — the screen designs exist.** `design/screens/` holds fourteen hi-fi prototypes covering the public site, identity, workspace, all eleven Basic modules and the nine Comprehensive ones, the calculator, organization admin, commerce, help centre, the 22-screen admin console and the exported document — each drawn at 1440 / 834 / 390. | Resolved. The artefacts §13.5 governs are delivered and version-controlled. Two standing caveats carried from the handoff: **icons are placeholders** for the Lucide set (UX-87, OQ-15) and **illustration and photography are placeholders**, with nothing in the set depending on imagery. The prototypes are inline-styled by an authoring constraint of their format; values are exact and are to be extracted through `packages/ui`, never copied as markup. **Their authority is over values, not over content or scope (added 26 Aug 2026, project owner, from task 26.4).** Where a prototype shows a capability §5's screen row does not list, or that no `FR` requires, **§5 and `functional_requirements.md` govern and the prototype is ahead of scope** — a prototype owns neither the scope boundary (`problem_overview.md`) nor what the system does (`functional_requirements.md`), and treating a drawn affordance as a requirement is how a screen acquires a data model nobody asked for. Such a capability becomes a real question only when someone writes the requirement. The worked example is S-16 below. | Design — delivered |
| OQ-11 | **Closed 18 Aug 2026 — ratified as NFR-106 … NFR-109** into `non_functional_requirements.md` §4.16: dispatch p95 ≤ 60 s; exponential retry bounded at 24 h with suppression on first hard bounce; ≥ 99% accepted transactional-mail delivery, SPF/DKIM/DMARC-aligned; delivery records retained for organization life + 1 year. | Resolved. The notification centre (S-26) and the email surface now have a latency to design for (60 s p95 governs whether the centre needs optimistic display), and a retention behaviour to expose (organization life + 1 year, readable independently of the centre itself). | Requirements owner — decided. Also closed in `use_cases.md` OQ-5, `functional_requirements.md` OQ-3, `non_functional_requirements.md` OQ-13 and `architecture.md` OQ-2 |
| OQ-12 | **Closed 24 Aug 2026 — the six screens are numbered `S-29 … S-34`, and the Visitor (`VI`) is an MVP actor with `UC-177 … UC-182`.** Decided by the project owner over the row's own two horns. | **Resolved, and neither horn was taken**: making the visitor an actor removes the need for an exemption, so **UX-7 is unamended** — these screens trace to use cases like every other. The cost was paid in the same change: `actors.md` gains VI (§3, §4, §5's matrix, §8), `use_cases.md` gains UC-177 … UC-182 and a Public tier module, and `actors.md` §6.2 splits, keeping the *public disclosure portal reader* out of MVP (FR-174) while the *visitor* comes in. **What it surfaced:** three of the six fit none of §4.6's nine archetypes, which §4.6 makes an escalation rather than a licence to invent — now **OQ-17**. Two screens carry an open question rather than a mechanism: S-31's consent recording (then cited as OQ-16; decided by OQ-23 and OQ-27), and S-34's support channel, `task.md` task 77. | Design, with the requirements owner — decided |
| OQ-13 | **`compact`, `medium` and `extra` have no pixel values.** §3.3 gives four named breakpoints and exactly one number — the `wide` entry threshold of 1024 px — and says "values live in tokens". `tokens.css` contains no breakpoint tokens | **Open.** The three design frames (1440 / 834 / 390, UX-73) are the obvious candidates but are frames, not thresholds, and UX-76 prohibits silently hiding functionality by viewport — which is unverifiable without the boundaries. Needed at Phase 0, since every component built before it is settled encodes a guess |
| OQ-14 | **Closed 12 Sep 2026 by task 82 — `tokens.css` carries a second tier-1 palette and a `prefers-color-scheme` block.** The question was never *whether*: UX-80 had decided it, and this row tracked unbuilt work. What it tracked is now built — `--pine-dark-*`, `--slate-dark-*` and one legible step plus a dark tint per state hue, with tier 2 re-pointed inside a single media block. **A full second palette rather than the light one re-pointed** (project owner, over a recommendation to re-point): the five state tints are near-white by construction and have no counterpart at any step of the light ramps, so a partial palette was never on offer. **`prefers-color-scheme` and no toggle**, which is exactly what UX-80 obliges — the tokens, *"whether or not the toggle ships at MVP"* — and no requirement or screen specifies one. **Reopened and closed again 21 Dec 2026 (project owner, task 288): there is a choice.** The account menu offers *Light*, *Dark* and *Automatic* (§4.2), kept on the account (FR-9). *Automatic* is what this row decided and stays every account's answer until it chooses, so the scheme still follows the device wherever nobody has said otherwise — signed out, on the public tier, in the console. `tokens.css` carries the dark tier 2 twice, once for a device that prefers dark and once for an account that chose it, because CSS cannot join a media query to a selector; `tokens.spec.ts` holds the two equal and measures both. | **The deliverable was a gate, not a table.** `packages/ui/src/styles/tokens.spec.ts` parses the stylesheet, resolves every token through its `var()` chain per scheme, measures every pairing the product renders against UX-101 in both, asserts that no colour-bearing token is left un-re-pointed, and regenerates `contrast-record.md` — failing if the committed copy is stale. It found and fixed four contrast defects (three in the light palette — `--border-strong` at 2.77:1 against §11.5's enterable-field rule, `--text-muted` at 4.47:1, an `apps/admin` component reading `--pine-400` directly against UX-78 — and `--text-muted` at 4.32:1 on `--surface-raised` in the dark). | Design — decided |
| OQ-15 | **Closed 19 Aug 2026 — Lucide** (`lucide-react` **1.32.0**, pinned and rationalised in `architecture.md` §12.1). An ISC-licensed, stroke-consistent set drawn on a 24 px box — UX-87's geometry — rendered as React components that take an accessible name per instance, tree-shakeable so only used icons ship, and inheriting `currentColor` so the tier-2 semantic tokens stay the only colour authority (UX-78). Heroicons was declined for coverage (~300 icons runs out before the domain glyphs do); Phosphor for its six weights, which invite exactly the incoherence UX-87's "one coherent set" exists to prevent | Resolved. Phase 1 (component library) is no longer blocked on this question. The eight disclosure-state glyphs map to named Lucide icons during Phase 1 — UX-102's prohibition on shape-alone meaning governs each mapping — and the prototypes' text glyphs (`✓ ! ≠ × — ⊘ 0`) remain placeholders until that pass | Product owner with design — decided |
| OQ-16 | **The Register prototype captures more than S-01 specifies and the API accepts.** `EasyESG Identity.dc.html`'s Register artboard shows a *full name* field and a *Terms of Service / Privacy Notice consent* checkbox; §5's S-01 content list ("email address and password inputs") and the task-19 registration API (`RegisterAccountRequestDto`: email + password) have neither. The artboard also states a pre-OQ-51 password rule ("at least 10 characters"), superseded by the closed policy (`architecture.md` OQ-51: 8–128 characters, four classes) | **Closed 12 Sep 2026 on the name half — registration captures a name, and it is two fields rather than the artboard's one** (project owner, with the Stage 1 re-cut). The account stores a **given name** and a **family name**; the display name is derived from them and never stored, per **UX-137**. S-01 gains both as required fields, and the invitation-registration path of task 26.2 asks for them too. FR-9 is amended in the same edit to name the two stored fields. **The columns are nullable though the form requires both**: live `identity.account` rows cannot be backfilled and a provider sign-up seeds them from the assertion's `displayName` without guaranteeing both parts — hence UX-137's fallback. **The consent half is split out as OQ-24**, a legal question needing an API and identity-schema change. | Requirements owner with design — decided |
| OQ-17 | **Closed 24 Aug 2026 — a tenth archetype, `Content`.** Raised by OQ-12 putting six unauthenticated screens into the inventory, closed once the delivered prototypes were found to specify the template. | **Resolved.** **UX-8 versus UX-90:** UX-8 requires an archetype to define its states before an instance is designed, but no archetype in §4.6 carries a written state set, and §5.0 calls the per-screen enumeration "the checklist, not a design". So a states pass in the prototype is a **UX-90** obligation at implementation, owned by `task.md` tasks 74, 75 and 77, and never was a precondition of defining an archetype. **The decision** is a tenth row rather than a composition of *Document*, following OQ-7's test applied in §4.6. **The evidence** is the delivered set (OQ-10): three widths of the marketing home, the legal set's shared layout with its tab strip, banner fragment and preferences panel, and the help centre in signed-in and guest variants. | Design — decided |
| OQ-18 | **How many legal documents does the platform publish — three or five?** `EasyESG Public Legal.dc.html`'s tab strip carries **five**: terms of service, privacy notice, cookies, **data processing agreement** and **sub-processors**. Every other source says three — `design/HANDOFF.md` describes the file as "01 Terms of service · 02 Privacy notice · 03 Cookie policy · 04 The cookie choice", `apps/web`'s `SiteFooter` has linked to exactly three since task 20, and S-30 above is written for three | **Closed 5 Oct 2026 (project owner, task 182, 182/121): three — the terms of service, the privacy notice and the cookie policy. A data processing agreement and a sub-processor list are not published, because each would commit the platform to maintaining it.**  A prototype's five tabs were evidence of intent, not a decision (§1.5, OQ-10): a **data processing agreement** is the Article 28 instrument a customer's compliance function asks for, and a **sub-processor list** is a compliance artefact with a quarterly review (NFR-27), so publishing either is a commitment to maintain it. | Requirements owner with legal |
| OQ-19 | **S-28's resting shape: the artboard draws summary rows with one trigger each; §5's row says "grouped fields".** `EasyESG Identity.dc.html` shows, at all three widths, *"Last changed 12 February 2026 from Chișinău"* beside a **Change password** button, *"! Off"* beside **Turn on**, and a closing callout stating why the last credential cannot be unlinked. The screen built by task 27.7 renders open forms instead, with one record-level re-authentication field. | **Closed 24 Sep 2026 (project owner) — the artboard governs, and §5's S-28 entry is amended to it.** Each credential rests as a summary row with one trigger, and **a trigger opens its row in place** — the form, the enrolment code, the recovery codes or an unlink confirmation — one row open at a time. **The current password is asked inside the opened row**, so the record-level re-authentication field goes: with one row open the screen still never asks for the secret twice, which is the defect that field was built to fix. **The attribution is built as a date and not a place**: a new read, `GET /account/password`, answers whether the account holds a password and when it last changed, from a `password_changed_at` column (`identity.credential.updated_at` also moves on a failed sign-in, so it is not that date); *from Chișinău* is not drawn, because nothing records where a credential was changed and deriving a place from an address would be new personal data (NFR-30). **The closing callout is built**, naming the account's real last way in from the two reads. The row component is `apps/web`'s (UX-89 as amended 14 Sep 2026) and moves to `packages/ui` when A-19 takes the same shape | Design with the requirements owner |
| OQ-20 | **S-04's artboard draws five fields; UC-49, §5 and the API name three between them.** `EasyESG Workspace.dc.html` shows **Legal name · IDNO · VAT code · Primary activity (CAEM-2) · Reporting currency**, each with help text asserting behaviour — *"13 digits · state identification number"*, *"Determines which sector questions appear in your report"*, *"Changeable until the first figure is entered"*. UC-49's main success scenario step 1 reads *"legal name, country, contact details"*; §5's Content row for S-04 says the same three; `CreateOrganizationRequestDto` (task 29.1) accepts `name`, `countryCode`, `contactEmail`, `contactPhone`. **Country, which all three of those carry and which selects the legal-form vocabulary, is on none of the three artboards.** | **Closed 29 Aug 2026 (project owner) — §5 governs S-04, and neither extra field is admitted.** Three decisions, taken on the escalation rather than by building: **reporting currency is deferred with its assumption recorded** — the platform serves Moldova-resident SMEs and BR-INV-5 already makes MDL the ledger currency, so a per-organization *choice* buys nothing until a second currency exists, and any monetary disclosure is denominated MDL; **what must change if that is wrong** is C8, revenues from certain sectors (UC-190), and task 79.8 is where it becomes knowable. **Primary activity stays on the reporting entity** — FR-17 governs, S-04 collects none, and S-13 owns it; modelling it on the organization as well would give conditional applicability two sources that can disagree, and for a multi-entity organization the entity's answer is the correct one. **S-04 builds §5's four fields** — legal name, country, contact email, contact phone — with country rendered even though the vocabulary holds one entry at MVP, because it is data (AD-4), it selects the legal-form set and it prints on the report. VAT registration code is FR-106's, on the billing account, which it makes distinct from the organization profile, and IDNO is FR-16's, collected on S-15; FR-17 puts the activity code on the reporting entity (CAEM Rev.2, task 29.3); no document in the set carries a reporting currency — every currency in the requirements is billing's, and no Basic-module disclosure is monetary, C8 (UC-190, task 79.8) being where one would bite. | Requirements owner with design; the currency half also touches `architecture.md` §7 before task 78 |
| OQ-21 | **Closed 6 Oct 2026 — the creation flow is S-39.**  §4.4 goes S-06 (Index) → S-07 (Wizard) with no record screen between them, so the flow UC-18 needs — choose an entity, choose a period, see the pins it will copy, create — belongs to no inventory row. It is not S-06's *Record* mode the way `/entities/new` is S-13's, because S-06's archetype is `Index` alone; and it is not S-07, which is the wizard the flow exits into. Two things ride on the absence: the **archetype** (it is Focus-shaped — one task, one primary action — but renders inside `(workspace)` with §4.2's tier, which Focus's fixed elements exclude), and the **state set** UX-8 requires before an instance is designed. | **Closed 6 Oct 2026 (project owner) — the report creation flow is S-39, a Focus screen drawn inside the workspace chrome.** It has an inventory row (§4.4), a §5 entry, and Focus's state set, with the two *nothing to offer* cases as its empty states. *Archetype:* Focus's fixed elements, with the workspace tiers standing — the one place a Focus screen is drawn under the workspace tier, because the screen belongs to the workspace and no report yet exists to suppress it (UX-5 binds the wizard). *Scope:* the screen asks Basic or Basic and Comprehensive, defaulting to Basic (FR-177, task 78.4; `architecture.md` §12.5.6's task-182 report-authoring row, item (9)), which closes task 32.3's recorded deferral. **Assumption now void:** *it is S-06's creation flow rather than a screen of its own.* The count in §4.4 moves with it. | Design, with the requirements owner — decided. |
| OQ-22 | **Closed 22 Dec 2026 — B3's fuels and self-generated electricity are in MWh; the other 38 elements keep no unit.** The question was that 40 of the 78 quantitative VSME elements state no unit where UX-14 requires every quantitative field to carry one. Raised 8 Sep 2026 by task 91.4's spec review, after that task built both of UX-14's branches and measured what they cover: EFRAG's `measurementGuidance` label role states a unit list for 38 elements, two of B3's three energy breakdown rows not among them. **Found 22 Dec 2026 (task 290): the Digital Template says one where the taxonomy does not.** Both registered templates, 1.2.0 and 1.3.0, head B3's block *"B3 - Breakdown of energy consumption (in MWh)"*, over the fuels and the self-generated rows as over the electricity row, and the design review drew MWh on all three. | Resolved. The unit is EFRAG's own, published in the workbook a report is exported into, so nothing is put on a filing that EFRAG did not state. How it is held, and what it does to a figure saved before, is `architecture.md` §12.5.6's task-290 row, item (6). **The other 38 keep no unit**, as FR-29 already has it (*no unit where the standard states none*, project owner, 9 Sep 2026): they are counts, average hours a person, ratios, rates, percentages and money, and money carries the report's currency. *Declined:* asking EFRAG first, a regulatory-watch action (NFR-12) whose answer the workbook already gives; leaving the two without a unit. **If a later taxonomy release states a unit for either**, its extraction fails until the declared one is removed, so the two sources cannot disagree unseen. | Project owner — decided |
| OQ-23 | **Raised and closed 10 Sep 2026 — neither, because the platform sets no non-essential storage.** Raised as its own row because S-31, UC-179 and `task.md` had been citing **OQ-16**, a different question.  **Established from the code, not from the prototype:** every cookie is strictly necessary — `easyesg_session`, `NEXT_LOCALE`, `easyesg_social`, `easyesg_factor_challenge`, `easyesg_pending_link` and `easyesg_setup_grant` on the tenant surface, `easyesg_admin_session` and `easyesg_admin_challenge` on the operator console's own origin — with **no analytics, advertising or third-party code** in `apps/web`, `apps/admin` or `packages/ui`, browser storage beyond cookies equally functional at the time, and the fonts self-hosted, so the public pages make no external request at all. Law 195/2024 aligns with the ePrivacy standard, under which strictly necessary cookies require **information, not consent**. | **Resolved, and both horns were wrong.** No consent is required, so there is nothing to record and nothing to imply. **S-31 kept its disclosure and lost its controls** (amended in §5 the same day).  **What was assumed, and what re-opens this:** that the product ships no non-essential storage. Analytics, an advertising pixel, an embedded third-party player or a font service re-opens it as a new row, and the consent mechanism must ship in the *same* change — UC-179's own business rule makes the policy a factual claim about the build, so it may not be false for even one release.  **Amended 5 Oct 2026** (project owner, task 182, 182/117, 182/122): S-31 folds into the cookie policy of S-30 with no first-arrival overlay; the population is eight cookies since task 155; task 75.2's enumerated inventory is the single source of the disclosure, checked by a test that fails when a cookie is added. Treating all eight as strictly necessary is the owner's assumption: if one is not, the consent mechanism ships in the same change. **Superseded 23 Oct 2026 by OQ-27** (project owner, task 223): a banner and cookie settings are shown, and each answer is recorded, though nothing optional is set. This row's finding about the build stands — every cookie is strictly necessary — and its conclusion that nothing is shown and nothing is stored does not. The browser-storage line stopped being true on 26 Oct 2026, when the console's sidebar began remembering its fold (OQ-27). | Design — decided |
| OQ-24 | **Must acceptance of the Terms of Service and Privacy Notice be *recorded* rather than implied?** Split out of OQ-16 on 12 Sep 2026 when that row's name half closed. Split out of OQ-16 on 12 Sep 2026 when that row's name half closed. `EasyESG Identity.dc.html`'s Register artboard draws a consent checkbox; §5's S-01 content list has none, and nothing in the identity schema records an acceptance | **Decided 5 Oct 2026 (project owner, task 182, 182/115): implied for the pilot, recorded with the document version and a timestamp, and a re-acceptance flow, once the documents carry a version (195).** **Built 23 Oct 2026 (project owner, task 195), ahead of the pilot**: registration asks for a ticked checkbox — the artboard's, which this row's question set against S-01's content list — and records the versions accepted; an account owing an acceptance is sent to **S-43** and reaches nothing else until it accepts (`architecture.md` §12.5.6's task-195 row). | Legal with the requirements owner |
| OQ-25 | **Closed 6 Oct 2026 (project owner) — every screen states its navigation elements.** The spec said which tiers exist (§4.2) and how screens connect (§4.3, each screen's entry points and exits), but not which screens carry a breadcrumb, which way back, or a list's filters, search, sort and paging; only S-06, S-13, S-14 and S-16 had them, by amendment. *Raised in: Raised by the owner's review of the spec, 6 Oct 2026.* | **Resolved.** **Resolved by §4.7**: UX-139 (a breadcrumb on every page below a workspace section's root, none on roots, Focus screens, the wizard or the console, and the prototype governs where it draws one), UX-140 (the up arrow where there is a trail, back-to-context on a screen with several origins, Cancel on Focus, the wizard's one Exit, Close on a Panel), UX-141 (every list names its facets, search, default sort and paging, 25 / 50 / 100, a facet *derived 6 Oct 2026* open to challenge by the task that builds it) and UX-142 (what every page has and the table does not repeat); the tenant and console tables and the console navigation map follow them. | Design, project owner |
| OQ-26 | **Closed 6 Oct 2026 (project owner) — the advisor screens.** §1.4 left UC-196 … UC-211 with no screen, pointing at task rows. S-40 … S-42 were specified and S-04, S-16, S-17, S-22, S-26, S-37, A-09 and the organization switcher amended; twelve points no source decided were settled. *Raised in: §1.4; FR-190 … FR-203; `architecture.md` §12.5.6's task-182 advisor row.* | **Resolved.** **(1)** An advisor firm's workspace tier is *Home · Client roster · Status board · Organization · Users & access · Plan & billing*; *Reports* and *Entities & periods* are absent, not locked, and Home says the firm holds no reports, leading the Administrator to the roster and the board and a staff member to the switcher — *until task 118.1 builds the roster, a firm's Home and its *Clients* entry are S-41, the request form (3 Dec 2026, project owner, task 116; `architecture.md` §12.5.6's task-116 row (8)).* **(2)** The switcher's line names the firm in place of a role, and there is no *acting for a client* banner. **(3)** S-41 identifies the client by the invitee's account email or by a code, as a choice of two ways with one field each; the answer is the same whether or not anything matched, and the signal that remains — a pending roster entry and the 409 and 429 refusals, which arise only for a match — is **accepted**: the firm is an authenticated, rate-limited, paying account. **(4)** The roster names a client it has no access to by its organization name, and of a decline shows the date, never the client's reason. **(5)** The staff-scope dialogue offers active clients only — *amended 3 Dec 2026 (project owner, task 116; `architecture.md` §12.5.6's task-116 row (7)): it offers every client with an open relationship, pending or active.* **(6)** A client is entered from the roster, the board and S-37 alike, landing on the client's S-05; the board lists open periods only. **(7)** Revoked, expired and ended relationships are not listed on the client's S-16, and an access code is shown once and never stored for display. **(8)** The board's completion is resolved plus reasoned over all (D-4), and its export is offered on the screen when ready, with no history of its own — *amended 3 Dec 2026 (project owner, task 118; `architecture.md` §12.5.6's task-118 row (4)): written in the request that asks for it, so it is ready when the download starts.* **(9)** S-18 shows an advisor firm the Advisor plan alone and an SME the reporting plans alone. **(10)** S-04's type choice keeps the same fields, the company preselected, its wording authored with the catalogues. **(11)** A view-only member who reaches S-39's address meets the permission error naming the cause and who can change it. **(12)** S-16's reminder control is not offered to an advisor-type organization. | Design, project owner |
| OQ-27 | **Raised and closed 23 Oct 2026 (project owner) — a cookie banner and cookie settings, though every cookie is strictly necessary.** OQ-23 held that strictly necessary cookies require information and not consent, so the platform asked nothing, and 182/117 folded S-31 into the cookie policy with no first-arrival overlay. The owner's reading of the law is that the banner and the settings are required regardless of what the cookies are. *Raised in: task 223.* | **Resolved — the banner and the settings exist, and they inform rather than ask.** S-31 is a banner on the first visit to the tenant site again, with a settings panel behind it: one category, *Necessary*, always on; *I understand* and *Cookie settings*; **no decline**, because nothing optional is set and a decline would set exactly what an acceptance sets. Each answer is recorded — in a cookie and in a server row with the cookie policy version, naming the account when the reader is signed in, and kept 12 months — so the banner returns only when the cookie policy changes. The tenant site only: the operator console's two cookies stay on the policy and the console asks nothing. **OQ-23's finding about the build stands**: every cookie is strictly necessary, and adding one that is not still brings a real choice in the same change. What this reverses is its conclusion that nothing is shown and nothing is stored, and 182/117. `architecture.md` §12.5.6's task-223 row carries the mechanism. **Amended 26 Oct 2026** (project owner): **a store that outlives the tab is kept and disclosed, not shortened to the tab.** The console's collapsible sidebar (§11.5, 25 Oct 2026) remembers its fold in `localStorage` on the console's own origin — the first browser store to outlive the tab and hold a preference. The fold is a layout its operator chose, on the footing of `NEXT_LOCALE`, which the policy already lists as a remembered preference for a year; it is kept, and the cookie policy lists it — *in your browser, until you delete the site's data*. The inventory names every such store with that kind, and `cookie-inventory.spec.ts` admits `localStorage` in no module it does not list as one. **Amended 2 Dec 2026** (project owner, task 236; `architecture.md` §12.5.6's task-236 row (4)): S-34's question is kept in `localStorage`, a slot per account or one for a visitor, until it is sent — a sixth store the policy lists — and since the approved 1.0 does not list it, **the cookie policy moves to version 1.1, provisional until counsel**, so every browser is shown the banner once more. **Amended 28 Dec 2026** (project owner, task 308; `architecture.md` §12.5.6's task-308 row (10)): the tenth cookie, `easyesg_registration_grant`, signs in the browser that registered once its address is confirmed — strictly necessary, for the sign-in the reader has asked for — so **the cookie policy moves to version 1.2, provisional until counsel**, and the banner is shown once more. | Project owner — decided |
| OQ-28 | **Raised 17 Nov 2026 (project owner) — the monitoring screens have no artboards.** S-44 … S-48 are registered (§4.4, §5.1) and S-04, S-07, S-11, S-16, S-26 and S-37 are amended by reference, each composed from the shared archetypes as the advisor screens were (OQ-26). *Raised in: `use_cases.md` UC-216 … UC-235; `functional_requirements/12-monitoring.md`.* | **Closed 22 Dec 2026 (project owner, task 293): S-44 … S-48 are drawn**, and each is built as its board draws it, with the departures its own block records. What follows is how each was settled before a board existed. *Closed for S-16's* Monitoring access *region on 7 Dec 2026 (project owner, task 246): the advisor region's composition with no change act, and the record of openings below it (`architecture.md` §12.5.6's task-246 row (3)).* *Closed for S-04's monitoring type, S-44 and S-45 on 7 Dec 2026 (project owner, task 245): composed as the advisor screens were (OQ-26 mirrored) — the monitor's sections are* Clients · Organization · Users*, its Home leads to S-44, S-44 is the Index skeleton S-40 is, S-45 is one form of two fields, and S-16's officer assignment is the firm's clients dialogue with* all clients *first (`architecture.md` §12.5.6's task-245 row (9)).* *Closed for S-46, S-16's naming and S-07's notice on 7 Dec 2026 (project owner, task 247): S-46 is the Index skeleton S-44 is under a section* Requests*, asking, changing and withdrawing in dialogues; the client names on S-16's* Monitoring access *region; S-07 names each organization able to see the report in a callout above the step (`architecture.md` §12.5.6's task-247 row (4)).* *Closed for an officer's entry on 8 Dec 2026 (project owner, task 248): it lands on S-06 cut to the named reports, opening S-07 directly where there is one; S-07, S-09 and S-11 draw the session read-only as a viewer's, S-11 keeping its history and download; the client's tier offers* Reports *alone (`architecture.md` §12.5.6's task-248 row (4)).* *Closed for S-47 and S-48 on 8 Dec 2026 (project owner, task 250): two sections after* Requests *—* Progress*, S-47, and* Figures*, S-48 — each the Index skeleton S-46 is, linking to the other; Home still leads to S-44; S-48 a row per named request of one year under a year filter, a column per element at one member, its totals per unit with their coverage (`architecture.md` §12.5.6's task-250 row (1) … (9)).* *Assumed for S-47's reminder on 8 Dec 2026 (task 251.2), not asked: S-46's ask dialogue over the remindable rows (`architecture.md` §12.5.6's task-251 row (4)); the artboard, when drawn, governs.* Every monitoring screen was composed from the archetypes, and what stayed open was the artboards themselves. | Design, project owner |
| OQ-29 | **Closed 17 Nov 2026 (project owner) — the privacy notice and a live draft share.** A client's draft can be shared live with an organization the client approves, so the privacy notice must say so, and that is a new version of a legal document. *Raised in: task 246; `packages/i18n`'s legal set (`legal-standing.ts`, FR-205).* | **Resolved as a staged decision.** The new wording is **drafted in the repository as provisional**, the way privacy notice version 1.1 was for support requests (task 77), and **task 246 owns drafting it**. Monitoring access **may be built and tested, but is not enabled for real clients until counsel has checked the text.** Go-live for real clients waits on that check. This row does not edit `packages/i18n`; task 246 does, when it drafts — **drafted 7 Dec 2026 as version 1.2, provisional, effective 7 Dec 2026, and the hold is the release checklist's** (owner, task 246; `architecture.md` §12.5.6's task-246 row (1)): counsel approves it in the three languages before the release that opens the pilot, and no code gate or flag holds it meanwhile. *Cost accepted:* the feature can ship dark, and the provisional version's wording is counsel's to change. | Legal, project owner |

---

## 15. Appendix A — External references

| Reference | Bearing on this specification |
|---|---|
| Modelul Unitar de Design — AGE (`https://mud.egov.md/`) | The Moldovan state design system: foundations, components, templates and patterns. Governs §11.7. Contact `design@egov.md` |
| AGE launch announcement, 11 November 2025 | Establishes the legal basis (HG 677/2025, Order 3005-094 of 29 Oct 2025), the mandatory scope, the WCAG 2.1 baseline and the CC BY-NC-ND 4.0 licence |
| HG 677/2025 (legis.md) | The Government Decision implementing MUD. Authoritative text for who is bound and from when |
| IPN — common rules and a unified visual language for public institution websites | Confirms mandatory application to service providers and central public authorities, recommended for local institutions |
| eGov4Dev integration hub | Where MPass / MSign / MPay integration libraries and brand components live — relevant if a public-sector deployment ever replaces the platform's own identity or payment rails |
| WCAG 2.2 (W3C) · EN 301 549 v4.x | The accessibility standard this specification holds (§10), a superset of MUD's baseline |
| EFRAG VSME Digital Template and XBRL taxonomy | Source of element keys, official label translations and the Excel export's presentation (§6.9, §11.8) |
| Art. 33(3), Law 287/2017 | The filing deadline that produces the April–May seasonal load (§2.2) |

**Open action, owned outside design:** obtain AGE's written position on licensing MUD for (a) a commercial deployment and (b) a public-sector deployment of this platform. Until it exists, UX-131 stands and MUD contributes convention only (OQ-3).
