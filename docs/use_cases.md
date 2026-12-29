# ESG Platform — Use Cases (MVP)

| Field | Value |
|---|---|
| Document ID | use_cases.md |
| Version | 1.0 |
| Status | Consolidated baseline |
| Date | 2026-08-17 |
| Consolidates | "ESG Platform Use Case Register (MVP)", "ESG Platform Use Case Design Decisions and Constraints (MVP)", "ESG Platform System Actors (MVP)", "ESG Platform Actors, Use Cases, FR and NFR (MVP)" (use-case sections, superseded) |

---

## 1. Purpose and scope

This document is the canonical use case specification for the ESG Platform MVP. It consolidates the previously separate use case register and its companion design-decisions document into a single baseline, reconciled against the actor definitions and against the earlier combined requirements document that it supersedes.

A use case here is a single, distinct outcome an actor sets out to achieve in the platform, stated from the actor's point of view rather than the system's. Each one stands on its own: registering an account, verifying it, and logging in are three use cases, not one, because they have different preconditions, different failure modes, and can be designed, built, and tested independently. A use case is not a screen and not a feature — one screen may serve several use cases, and one use case may span several screens or run with no interface at all.

**In scope.** The 237 MVP use cases covering the reporting platform (UC-01 … UC-88, UC-183 … UC-195, UC-212 … UC-215, UC-236, UC-237), the billing, payment and subscription domain (UC-89 … UC-164), notifications (UC-165 … UC-176), the public tier (UC-177 … UC-182), the advisor domain (UC-196 … UC-211) and the monitoring domain (UC-216 … UC-235); the design decisions `D-1` … `D-18` that resolve contradictions and gaps between them; the external Moldovan payment and fiscal constraints the billing use cases are shaped around; traceability from use case to actor and to functional requirement.

**Out of scope of this document.** The functional requirement statements themselves, held in `functional_requirements.md`; non-functional requirements, held in `non_functional_requirements.md`; interface and interaction design, held in `design_spec.md`; system decomposition, held in `architecture.md`. FR definitions and the FR → UC source mapping are held in `functional_requirements.md`.

**MVP framing.** The MVP is Model 1 — freemium, direct-to-SME, VSME Basic Module. Phase 2/3 actors and capabilities are recorded in section 7 as deferred, not as use cases, because the architecture principle established earlier is that the organization-relationship and entitlement layers are built generically from day one even though only one packaging is active.

---

## 2. Use case model conventions

**ID scheme.** Use case identifiers take the form `UC-nn`. Identifiers UC-01 … UC-09 are zero-padded; UC-10 … UC-237 are not; the zero-padding is preserved. IDs are stable: they are never reused and never renumbered once assigned, so they can be cited from designs, backlog items, and test cases.

**Level.** Every entry in this register is a user-goal-level use case — a single distinct outcome, not a sub-step and not a business summary. Sub-steps that cannot fail, be built, or be tested independently are not registered as use cases; they appear inside a flow.

**Primary actor.** The primary actor is the *initiator* — the party whose goal the use case exists to serve and who sets it in motion. The initiator is not necessarily the only participant: a Billing Operator issues a credit note that an Organization Administrator receives, and both facts belong to the same use case. Where the initiator is the platform itself, acting on a schedule or an event rather than on a human instruction, the primary actor is `SYS`. Those are registered here rather than left implicit because each has a defined trigger, outcome, and failure path that must be specified and tested like any other use case.

**Actor codes.** Actor definitions follow "ESG Platform System Actors (MVP)" as extended by this register. The codes below are the actor identifiers used throughout; no other actor identifier scheme exists in the source set.

| Code | Actor | Definition | Source |
|---|---|---|---|
| **CA** | Common Access | Any authenticated user, regardless of role. Account, credential, and membership actions available to every actor below. | Access grouping introduced by the use case register; not a role in the System Actors doc |
| **RC** | Reporting Contributor | Creates and edits report content for one or more reporting entities. No access to organization settings, user list, or billing screens. | System Actors (MVP) |
| **OA** | Organization Administrator | Manages the organization account: legal entity data, identifiers, reporting periods, users and permissions. May also fill the report, beside the Reporting Contributor (D-2 as amended 5 Oct 2026, task 182). | System Actors (MVP) |
| **PA** | Platform Administrator | Maintains platform-wide content and infrastructure across all tenants. No standing access to any organization's report data. | System Actors (MVP) |
| **BO** | Billing Operator | Internal finance role: plan catalogue and pricing, invoice issuance and correction, bank reconciliation, collections, refunds, and fiscal reporting. Separated from PA because issuing a credit note and running a taxonomy migration are different privileges that should not sit in one account. | Use case register — recommended addition to the System Actors doc |
| **SYS** | System (scheduled/event-driven) | Automated behaviour with no human initiator: recurring charge execution, dunning runs, entitlement evaluation, metering, e-Factura transmission, notification dispatch. | Use case register |
| **VI** | Visitor | A person who has not identified themselves, reading what the platform publishes for unidentified readers: the marketing home, the legal documents and the cookie choice, the help centre and its articles, and the route to support. Holds no session and reaches no tenant data. | Added 24 Aug 2026 by `design_spec.md` OQ-12; profiled in `actors.md` §4 |
| **AD** | Advisor Administrator | Manages an advisor organization — an accounting or consulting firm reporting on behalf of client companies: its profile and subscription, the roster of client organizations that have granted it access, and which of its own staff may reach which clients. Holds no rights inside a client organization by virtue of this role; an advisor user working on a client's report acts as `RC` within that client's context. | Added 11 Sep 2026 with the promotion of Advisor portfolio management out of §7.1; profiled in `actors.md` §4 |
| **MO** | Monitoring Organization Administrator | Manages a monitoring organization — a bank following its SME borrowers, or a buyer following its suppliers: its profile, its officers and the clients each may follow, the roster of client organizations, the reports it has asked for and what it reads of them. Holds no rights inside a client organization by virtue of this role; an officer opening a client's report does so in a **read-only** role, over the one report the client named. | Added 17 Nov 2026 with the promotion of the monitoring half of the Corporate Buyer out of §7.1; profiled in `actors.md` §4 |

**Module.** The module groups each use case with those it is functionally adjacent to. Modules are an organizing aid for reading, estimating, and assigning work; they are not a system boundary and carry no permission meaning of their own.

**Notation and fidelity rules applied in section 5.** The source register specifies use cases in brief form: an actor, a name, and a narrative description that embeds the preconditions, rules, alternate paths, and cross-references that matter. Section 5 decomposes each description into named fields without adding content. Consequently:

- A field is present only where the sources support it. Where a source use case states no exception path, no exception path is listed — the entry stays thin rather than being embellished.
- Main success scenarios restate the actions the source description states, in order. Where the source describes an outcome rather than a sequence, the scenario is short by design.
- `D-n` citations resolve to section 6. `FR-n` citations resolve to "ESG Platform Functional Requirements (MVP)". `UC-nn` cross-references resolve within this document.
- Related FRs are taken by inversion of the authoritative `Source UC` column of the FR register, not derived independently.

**Priority.** Every use case in this register is MVP scope. Where an MVP use case is deliberately built but inactive — UC-122 — that is stated in its entry. Capabilities that are not MVP are not registered as use cases at all; they are listed in section 7.

---

## 3. Use case register

Priority is MVP for every entry. "Related FRs" inverts the `Source UC` column of "ESG Platform Functional Requirements (MVP)".

| ID | Name | Primary actor | Goal | Priority | Related FRs |
|---|---|---|---|---|---|
| UC-01 | Register a user account with email and password | CA | Obtain an account by supplying email and password | MVP | FR-1 |
| UC-02 | Register with a social identity provider | CA | Obtain an account by authenticating with Google or Microsoft | MVP | FR-2 |
| UC-03 | Verify email address | CA | Prove control of the registered address and activate the account | MVP | FR-3 |
| UC-04 | Log in with email and password | CA | Obtain a session scoped to the user's memberships and roles | MVP | FR-4 |
| UC-05 | Log in with a social identity provider | CA | Obtain a session through a linked provider identity | MVP | FR-4 |
| UC-06 | Log out | CA | Terminate the session server-side | MVP | FR-5 |
| UC-07 | Re-authenticate after session expiry | CA | Resume work at the exact point the session ended | MVP | FR-5 |
| UC-08 | Request a password reset | CA | Obtain a reset link without revealing whether the address is registered | MVP | FR-6 |
| UC-09 | Set a new password via reset link | CA | Regain access with a new password and invalidate old sessions | MVP | FR-6 |
| UC-10 | Change own password | CA | Replace the current password while authenticated | MVP | FR-7 |
| UC-11 | Link a social identity provider to an existing account | CA | Add a provider credential to an account already held | MVP | FR-8 |
| UC-12 | Unlink a social identity provider | CA | Remove a provider credential without losing account access | MVP | FR-8 |
| UC-13 | View and edit own user profile | CA | Maintain personal display name, contact email, notification preferences | MVP | FR-9 |
| UC-14 | Set preferred interface language | CA | Persist Romanian or English as the interface language | MVP | FR-10, FR-64 |
| UC-15 | Accept an invitation to join an organization | CA | Gain the assigned role in the inviting organization | MVP | FR-11 |
| UC-16 | View memberships and switch active organization | CA | Select which organization the session is scoped to | MVP | FR-12 |
| UC-17 | View accessible reporting entities and periods | RC | See which reports are open to the user and their status | MVP | FR-25 |
| UC-18 | Open a report for editing | RC | Enter the guided wizard where work last happened, or at the first incomplete step | MVP | FR-24, FR-26 |
| UC-19 | Complete B1 — Basis for preparation | RC | Record the basis-for-preparation disclosure that drives applicability | MVP | FR-24, FR-27, FR-28 |
| UC-20 | Complete B2 — Practices, policies and future initiatives | RC | Record sustainability policies, practices, targets and initiatives | MVP | FR-24 |
| UC-21 | Complete B3 — Energy and GHG emissions | RC | Report energy consumption, Scope 1 and 2 emissions, GHG intensity | MVP | FR-24, FR-29 |
| UC-22 | Complete B4 — Pollution | RC | Report or explicitly exclude emissions to air, water and soil | MVP | FR-24, FR-29 |
| UC-23 | Complete B5 — Biodiversity | RC | Disclose site proximity to biodiversity-sensitive areas | MVP | FR-24, FR-28 |
| UC-24 | Complete B6 — Water | RC | Report water withdrawal, high-stress share and consumption | MVP | FR-24, FR-28, FR-29 |
| UC-25 | Complete B7 — Resource use, circular economy and waste | RC | Report circularity practices and waste quantities | MVP | FR-24, FR-29 |
| UC-26 | Complete B8 — Workforce characteristics | RC | Report the number of employees by contract type, by gender, and by country of employment contract | MVP | FR-24, FR-28, FR-29 |
| UC-27 | Complete B9 — Health and safety | RC | Report recordable accidents, accident rate and fatalities | MVP | FR-24, FR-30 |
| UC-28 | Complete B10 — Remuneration, collective bargaining and training | RC | Report wage floor compliance, bargaining coverage and training hours | MVP | FR-24, FR-28, FR-29 |
| UC-29 | Complete B11 — Corruption and bribery | RC | Report convictions and fines for corruption and bribery | MVP | FR-24, FR-30 |
| UC-30 | Declare a section omitted as classified or sensitive information | RC | State the standard's own omission so it satisfies validation and reads as an omission | MVP | FR-31 |
| UC-31 | Declare an individual field not available, with reason | RC | Record an explained gap as a valid terminal field state | MVP | FR-32 |
| UC-32 | Enter energy and fuel consumption data | RC | Capture consumption by source and site in invoice units | MVP | FR-33 |
| UC-33 | Calculate Scope 1 and location-based Scope 2 emissions | RC | Obtain computed emissions written into B3 | MVP | FR-34, FR-35 |
| UC-34 | Review, annotate or override calculated emissions | RC | Accept, explain or replace a computed emissions figure | MVP | FR-36 |
| UC-35 | Autosave in-progress report data | RC | Have every field change persisted without an explicit save | MVP | FR-37, FR-38 |
| UC-36 | Resume an in-progress report draft | RC | Return to the previous state on any device without data loss | MVP | FR-39 |
| UC-37 | View field-level validation state | RC | See each field's validation state inline at the point of entry | MVP | FR-40 |
| UC-38 | View section- and report-level completion status | RC | Obtain a single readiness signal before export | MVP | FR-41 |
| UC-39 | Navigate from a validation finding to the affected field | RC | Reach the field that produced a finding directly | MVP | FR-42 |
| UC-40 | Re-run validation after corrections | RC | Re-evaluate the report at any level of completeness | MVP | FR-43 |
| UC-41 | Preview the assembled report before export | RC | See the assembled report without generating a file | MVP | FR-48 |
| UC-42 | Export the report as PDF | RC | Obtain a publication-ready PDF in the selected language | MVP | FR-44, FR-49 |
| UC-43 | Export into the EFRAG Excel Digital Template | RC | Obtain the official template populated at the pinned version | MVP | FR-50, FR-51 |
| UC-44 | View and re-download previous exports | RC | Retrieve a prior export exactly as distributed | MVP | FR-53 |
| UC-45 | View prior-period values alongside current fields | RC | See last year's value next to this year's input | MVP | FR-45, FR-46 |
| UC-46 | Carry a prior-period value forward | RC | Copy an unchanged prior-year value into the current period | MVP | FR-47 |
| UC-47 | View the change history of a report | RC | See who changed which value, when, and from what | MVP | FR-54, FR-55 |
| UC-48 | Select the language of an exported report | RC | Choose export language independently of interface language | MVP | FR-52 |
| UC-49 | Create an organization | OA | Establish the organization record and become its administrator | MVP | FR-13, FR-14 |
| UC-50 | View and edit the organization profile | OA | Maintain the account's name, country and contact details | MVP | FR-15 |
| UC-51 | Maintain entity identifiers | OA | Record and validate each reporting entity's IDNO, and an LEI where the entity holds one | MVP | FR-16 |
| UC-52 | Create a reporting entity | OA | Establish a legal entity that will be reported on | MVP | FR-17 |
| UC-53 | Edit reporting entity master data | OA | Keep entity master data current without altering filed reports | MVP | FR-17, FR-18 |
| UC-54 | Define the consolidation scope of an entity | OA | Set the individual or consolidated reporting boundary | MVP | FR-19 |
| UC-55 | Archive a reporting entity | OA | Retire an entity while retaining its historical reports | MVP | FR-20 |
| UC-56 | Open a reporting period | OA | Create the period shell with version pinning and comparatives | MVP | FR-21, FR-45, FR-66 |
| UC-57 | Lock a reporting period | OA | Make a final, distributed report stable and read-only | MVP | FR-22 |
| UC-58 | Reopen a locked reporting period | OA | Permit a recorded post-publication correction | MVP | FR-22 |
| UC-59 | View the organization's users and access levels | OA | Answer who can see the organization's ESG data | MVP | FR-56 |
| UC-60 | Invite a user to the organization | OA | Bring a colleague or bookkeeper into the report | MVP | FR-57 |
| UC-61 | Resend or revoke a pending invitation | OA | Re-issue or withdraw an outstanding invitation | MVP | FR-57 |
| UC-62 | Change a user's role | OA | Move a member between edit and view-only with immediate effect | MVP | FR-58 |
| UC-63 | Remove a user from the organization | OA | Withdraw access without erasing the audit trail | MVP | FR-55, FR-59 |
| UC-64 | Grant Organization Administrator rights to another user | OA | Avoid the single-admin lockout scenario | MVP | FR-60 |
| UC-65 | View plan and entitlement status | OA | See the plan, entitlements, cycle and renewal date | MVP | FR-90 |
| UC-66 | View organization usage counters | OA | See consumption against entitlement limits | MVP | FR-105 |
| UC-67 | View the organization-wide report status overview | OA | Answer whether everything is ready before the deadline | MVP | FR-23 |
| UC-68 | Log in with elevated privileges | PA | Authenticate to the administrative surface with MFA | MVP | FR-75 |
| UC-69 | View and search the organization register | PA | Support triage and oversight without seeing report content | MVP | FR-76, FR-77 |
| UC-70 | Manage social identity provider configuration | PA | Register, enable, disable and rotate provider credentials | MVP | FR-82 |
| UC-71 | Create or edit a translatable content string | PA | Correct wording without a release | MVP | FR-61, FR-74 |
| UC-72 | Publish a translation set | PA | Make a reviewed content set live across all tenants at once | MVP | FR-62 |
| UC-73 | Register an additional locale | PA | Add an interface and export language by authoring its catalogue | MVP | FR-63 |
| UC-74 | Review untranslated content keys | PA | Work localization gaps as a maintained queue | MVP | FR-64 |
| UC-75 | Register a new taxonomy or template version | PA | Bring a newly published EFRAG version into the platform | MVP | FR-65, FR-66 |
| UC-76 | Define the field mapping between versions | PA | Author the input that migration depends on | MVP | FR-67 |
| UC-77 | Identify reports on a superseded version | PA | Quantify exposure before attempting a migration | MVP | FR-68 |
| UC-78 | Execute a taxonomy migration run | PA | Move selected reports to a new version reversibly | MVP | FR-51, FR-69 |
| UC-79 | Notify affected organizations of a version change | PA | Tell customers in-product that their report moved version | MVP | FR-70 |
| UC-80 | Maintain the emission factor set | PA | Keep versioned emission and conversion factors current | MVP | FR-71 |
| UC-81 | Maintain conditional-applicability thresholds | PA | Keep applicability rules as configuration, not code | MVP | FR-72, FR-74 |
| UC-82 | Maintain validation rule definitions | PA | Keep consistency and completeness rules as configuration | MVP | FR-73, FR-74 |
| UC-83 | View the adoption and usage dashboard | PA | Read the defined MVP success metrics | MVP | FR-83 |
| UC-84 | Export platform metrics | PA | Produce the evidence for the Phase 2 go/no-go decision | MVP | FR-83 |
| UC-85 | Raise a time-boxed support access request | PA | Obtain scoped, expiring access to act on a support request | MVP | FR-77, FR-78 |
| UC-86 | Review the support-access audit log | PA | Hold the support-access privilege accountable | MVP | FR-79 |
| UC-87 | Manage platform administrator accounts and roles | PA | Separate content, operations and support privileges | MVP | FR-80 |
| UC-88 | View the platform-wide system audit log | PA | Make a platform-side change explicable after the fact | MVP | FR-81 |
| UC-89 | Define a subscription plan | BO | Create a plan as a versioned first-class record | MVP | FR-84 |
| UC-90 | Define plan entitlements and quotas | BO | Declare what each plan grants, as data | MVP | FR-85 |
| UC-91 | Set plan pricing per currency and billing cycle | BO | Author deliberate prices per currency and cycle | MVP | FR-86 |
| UC-92 | Version a plan and grandfather existing subscribers | BO | Change price or entitlements without restating live agreements | MVP | FR-87 |
| UC-93 | Publish or retire a plan | BO | Open a plan to purchase or close it without ending service | MVP | FR-88 |
| UC-94 | Define a discount or promotional code | BO | Issue a commercial incentive without a release | MVP | FR-89 |
| UC-95 | Define trial terms for a plan | BO | Set trial length, instrument requirement and expiry behaviour | MVP | FR-89 |
| UC-96 | Compare available plans | OA | Decide on a plan against the organization's actual consumption | MVP | FR-91 |
| UC-97 | Start a paid subscription | OA | Move the organization from Free to a paid plan | MVP | FR-92 |
| UC-98 | Start a free trial | OA | Try a paid plan with full entitlements and a known expiry | MVP | FR-93 |
| UC-99 | Change the billing cycle | OA | Switch between monthly and annual billing | MVP | FR-95 |
| UC-100 | Upgrade the plan | OA | Obtain higher entitlements immediately, prorated | MVP | FR-94 |
| UC-101 | Downgrade the plan | OA | Move to a lower plan at period end with known consequences | MVP | FR-94 |
| UC-102 | Add or remove billable units mid-cycle | OA | Adjust seats or entities within the current period | MVP | FR-96 |
| UC-103 | Enable or disable auto-renewal | OA | Control whether the subscription renews automatically | MVP | FR-97 |
| UC-104 | Cancel a subscription | OA | End the subscription at the close of the paid period | MVP | FR-97 |
| UC-105 | Reactivate a cancelled or lapsed subscription | OA | Restore entitlements and editability | MVP | FR-97 |
| UC-106 | View subscription status and renewal date | OA | See the subscription state, plan version and next amount due | MVP | FR-90 |
| UC-107 | View subscription change history | OA | Settle a billing question without recourse to support | MVP | FR-98 |
| UC-108 | Maintain billing account details | OA | Hold the data every Moldovan fiscal document requires | MVP | FR-106 |
| UC-109 | Validate fiscal identifiers | SYS | Prevent an invoice being rejected by e-Factura | MVP | FR-107 |
| UC-110 | Place an order | OA | Express commercial intent as its own tracked object | MVP | FR-108 |
| UC-111 | Apply a discount code to an order | OA | Reduce the order total under a valid code | MVP | FR-109 |
| UC-112 | Review the order summary with VAT before confirming | OA | See net, VAT, gross and available rails before committing | MVP | FR-110 |
| UC-113 | Confirm the order and accept terms | OA | Conclude the agreement with evidence of what was agreed | MVP | FR-111 |
| UC-114 | Track order status | OA | Follow an asynchronous settlement to its conclusion | MVP | FR-112 |
| UC-115 | Cancel an unpaid order | OA | Withdraw an order before any fiscal document exists | MVP | FR-113 |
| UC-116 | Pay by domestic card | OA | Settle an order by card through the acquirer | MVP | FR-114, FR-115, FR-116 |
| UC-117 | Complete a 3-D Secure challenge | OA | Satisfy the issuer's strong-authentication step | MVP | FR-116 |
| UC-118 | Save a card for recurring billing | OA | Consent to automatic renewal charges | MVP | FR-117 |
| UC-119 | Manage saved payment instruments | OA | View, replace, remove and default stored cards | MVP | FR-117 |
| UC-120 | Pay by MIA instant payment | OA | Settle within seconds through the national instant rail | MVP | FR-114, FR-118 |
| UC-121 | Pay by bank transfer against a proforma invoice | OA | Settle through the customer's own bank with no amount ceiling | MVP | FR-114, FR-119 |
| UC-122 | Pay through the merchant-of-record checkout | OA | Serve a non-resident customer (adapter registered, inactive at MVP) | MVP (inactive) | FR-114 |
| UC-123 | Execute a scheduled recurring charge | SYS | Charge the stored token on the renewal date, idempotently | MVP | FR-120 |
| UC-124 | Retry a failed recurring charge | SYS | Recover a soft decline without retrying a hard one | MVP | FR-120 |
| UC-125 | Notify the customer of a payment failure | SYS | Prevent involuntary churn from an unnoticed card failure | MVP | FR-120 |
| UC-126 | Issue a proforma invoice | SYS | Request payment without creating a fiscal document | MVP | FR-121 |
| UC-127 | Issue a fiscal invoice on payment | SYS | Produce the statutory invoice generated from the order | MVP | FR-122 |
| UC-128 | Calculate VAT on an invoice | SYS | Apply the correct treatment for the customer's status | MVP | FR-124 |
| UC-129 | Transmit the invoice to the national e-Factura platform | SYS | Meet the B2B e-invoicing mandate | MVP | FR-126 |
| UC-130 | Resolve an e-Factura transmission failure | BO | Correct and reissue a rejected transmission | MVP | FR-127 |
| UC-131 | Deliver the invoice to the customer | SYS | Place the invoice with the billing contact, recorded | MVP | FR-128 |
| UC-132 | View and download invoices | OA | Retrieve invoice history and documents at any time | MVP | FR-128 |
| UC-133 | Issue a credit note or corrective invoice | BO | Change an issued invoice's effect lawfully | MVP | FR-125 |
| UC-134 | Maintain invoice numbering series | BO | Keep the statutory series gapless and monotonic | MVP | FR-123 |
| UC-135 | Archive fiscal documents for the statutory retention period | BO | Guarantee retention over the statutory term | MVP | FR-130 |
| UC-136 | Record the exchange rate on a foreign-currency invoice | SYS | Fix the MDL equivalent the fiscal return is built from | MVP | FR-129 |
| UC-137 | Import a bank statement | BO | Bring settlement data into the platform | MVP | FR-131 |
| UC-138 | Reconcile an incoming payment automatically | SYS | Match, settle and provision without manual work | MVP | FR-132 |
| UC-139 | Resolve an unmatched or partial payment | BO | Work reconciliation exceptions with recorded rationale | MVP | FR-133 |
| UC-140 | Manually mark an invoice paid | BO | Settle outside the automated flow, accountably | MVP | FR-134 |
| UC-141 | Run the dunning sequence for an overdue invoice | SYS | Escalate an unpaid invoice through configured reminders | MVP | FR-135 |
| UC-142 | Restrict service after the grace period expires | SYS | Suspend without deleting anything | MVP | FR-104, FR-136 |
| UC-143 | Restore service on payment | SYS | Return full entitlements automatically on settlement | MVP | FR-137 |
| UC-144 | Write off an uncollectible invoice | BO | Record a bad debt without deleting the fiscal document | MVP | FR-138 |
| UC-145 | Issue a full or partial refund | BO | Return funds and generate the corresponding credit note | MVP | FR-139 |
| UC-146 | Process a card chargeback | BO | Defend or accept a disputed card transaction | MVP | FR-140 |
| UC-147 | Reverse entitlements following a refund or chargeback | SYS | Align entitlements with a reversed payment | MVP | FR-141 |
| UC-148 | Evaluate an entitlement check | SYS | Decide centrally whether a gated action is permitted | MVP | FR-99, FR-100 |
| UC-149 | Notify a customer approaching a quota limit | SYS | Warn before a limit is hit | MVP | FR-101 |
| UC-150 | Handle a quota-exceeded action | SYS | Block clearly and offer the upgrade path without losing work | MVP | FR-102 |
| UC-151 | Apply the downgrade data-retention rule | SYS | Select read-only content by a deterministic published rule | MVP | FR-103, FR-104 |
| UC-152 | Emit and store a metering event | SYS | Maintain the single append-only usage stream | MVP | FR-105 |
| UC-153 | Request an Enterprise quote | OA | Enter the contract path for Enterprise terms | MVP | FR-142 |
| UC-154 | Prepare and issue a quote | BO | Offer negotiated terms as provisioning-ready structured data | MVP | FR-143 |
| UC-155 | Record a signed contract and its negotiated terms | BO | Hold the authoritative record the subscription is built from | MVP | FR-144 |
| UC-156 | Provision an Enterprise subscription from a contract | BO | Activate negotiated entitlements as overrides | MVP | FR-145 |
| UC-157 | Record a purchase order reference | OA | Get invoices through the customer's own AP process | MVP | FR-146 |
| UC-158 | Bill an Enterprise contract on a custom schedule | BO | Invoice to match the contract, driven by data | MVP | FR-147 |
| UC-159 | Manage contract renewal and expiry | BO | Track and act within the notice period | MVP | FR-147 |
| UC-160 | Maintain VAT rates and tax rules | BO | Change a rate without a deployment | MVP | FR-148 |
| UC-161 | View the billing revenue dashboard | BO | Read the commercial performance of the platform | MVP | FR-149 |
| UC-162 | Export the revenue and VAT report for accounting | BO | Hand over to the company's own accounting obligations | MVP | FR-150 |
| UC-163 | Review the immutable billing audit ledger | BO | Rely on an append-only record as evidence | MVP | FR-151 |
| UC-164 | Reconcile provider settlement against recorded payments | BO | Know what was actually received, not only what was charged | MVP | FR-152 |
| UC-165 | View the in-app notification centre | CA | Read the notifications addressed to the user | MVP | FR-160, FR-161 |
| UC-166 | Open a notification and act on its subject | CA | Reach the object that raised the notice directly | MVP | FR-162 |
| UC-167 | Mark a notification read or dismiss it | CA | Clear a handled item for this user only | MVP | FR-161 |
| UC-168 | Set own notification preferences | CA | Choose channels per notification category | MVP | FR-9, FR-163 |
| UC-169 | Notify that a report still requires updating | SYS | Name the specific outstanding modules and fields | MVP | FR-164, FR-167 |
| UC-170 | Notify that a reporting deadline is approaching | SYS | Give lead time against the period's due date | MVP | FR-165, FR-167 |
| UC-171 | Notify that a regulatory or template change requires a report update | SYS | Tell affected organizations what a change obliges | MVP | FR-70, FR-166 |
| UC-172 | Deliver a notification in-app | SYS | Deliver without dependency on an external provider | MVP | FR-160, FR-168 |
| UC-173 | Deliver a notification by email | SYS | Reach a user who does not log in between sessions | MVP | FR-169 |
| UC-174 | Record delivery outcome and handle a failed send | SYS | Distinguish an undeliverable address from an ignored notice | MVP | FR-160, FR-170, FR-171 |
| UC-175 | Send a manual reminder to a user | OA | Prompt a colleague without waiting for the schedule | MVP | FR-173 |
| UC-176 | Maintain notification categories and templates | PA | Change a notice or its wording as configuration | MVP | FR-173 |
| UC-177 | Evaluate the platform before registering | VI | Decide whether the platform does what the company needs, without creating an account | MVP | FR-204 |
| UC-178 | Read a published legal document | VI | Know what is being agreed to and how personal data is handled, before agreeing to either | MVP | FR-205 |
| UC-179 | Set the cookie choice | VI | Decide what non-essential storage the site may set | MVP | FR-206 |
| UC-180 | Browse the help centre | VI | Find guidance for the task in hand, signed in or not | MVP | FR-61 |
| UC-181 | Read a published help article | VI | Follow one piece of guidance through to an answer | MVP | FR-61 |
| UC-182 | Contact support | VI | Ask a question the published guidance does not answer | MVP | FR-212 |
| UC-183 | Complete C1 — Strategy: business model and sustainability-related initiatives | RC | Describe the business model and the sustainability initiatives it carries | MVP | FR-177, FR-24, FR-27 |
| UC-184 | Complete C2 — Practices, policies and future initiatives for the transition | RC | Extend B2's practices and policies to the transition toward a sustainable economy | MVP | FR-177, FR-24, FR-27 |
| UC-185 | Complete C3 — GHG reduction targets and climate transition | RC | State reduction targets against a base year and the transition that meets them | MVP | FR-177, FR-24, FR-27 |
| UC-186 | Complete C4 — Climate risks | RC | Disclose physical and transition climate risks and the response to them | MVP | FR-177, FR-24, FR-27 |
| UC-187 | Complete C5 — Additional workforce characteristics | RC | Extend B8's headcount with the further breakdowns a lender asks for | MVP | FR-177, FR-24, FR-27 |
| UC-188 | Complete C6 — Human rights policies and processes | RC | Disclose the policies and due-diligence processes covering own workforce | MVP | FR-177, FR-24, FR-27 |
| UC-189 | Complete C7 — Severe negative human rights incidents | RC | Report severe incidents, or record their absence as a positive statement | MVP | FR-177, FR-24, FR-27 |
| UC-190 | Complete C8 — Revenues from certain sectors and benchmark exclusion | RC | Answer the sector-exclusion question a bank's benchmark screening asks | MVP | FR-177, FR-24, FR-27 |
| UC-191 | Complete C9 — Gender diversity ratio in the governance body | RC | Report the governance-body gender ratio | MVP | FR-177, FR-24, FR-27 |
| UC-192 | Add the Comprehensive Module to a report in progress | RC | Extend a report already under way when a bank or large customer asks for Comprehensive scope | MVP | FR-177 |
| UC-193 | Enrol a second factor | CA | Add time-based one-time codes to an account already held, and be given recovery codes for the day the authenticator is lost | MVP | FR-208, NFR-95 |
| UC-194 | Answer the second-factor challenge at sign-in | CA | Complete sign-in on an enrolled account by presenting a current code | MVP | FR-208, NFR-95 |
| UC-195 | Recover access without the authenticator | CA | Sign in using one of the issued recovery codes when the device holding the secret is unavailable | MVP | FR-208, NFR-95 |
| UC-196 | Create an advisor organization | AD | Obtain an organization of the advisor type and administer it | MVP | FR-190 |
| UC-197 | Manage advisor staff and their client scope | AD | Control which of the firm's own people may enter which client | MVP | FR-191 |
| UC-198 | Request access to a client organization | AD | Ask a client company for permission to report on its behalf | MVP | FR-192 |
| UC-199 | View the client roster and relationship status | AD | See every client the firm has requested or been granted access to | MVP | FR-193 |
| UC-200 | End an engagement from the advisor side | AD | Remove a client from the roster when the engagement ends | MVP | FR-194 |
| UC-201 | Review and grant an advisor access request | OA | Let a named firm into a chosen scope of the organization's reporting | MVP | FR-195 |
| UC-202 | Decline an advisor access request | OA | Refuse a firm that asked for access | MVP | FR-196 |
| UC-203 | Revoke advisor access | OA | Withdraw a firm's access with immediate effect | MVP | FR-197 |
| UC-204 | View advisor access alongside direct members | OA | Obtain one complete answer to who can reach the organization's data | MVP | FR-198 |
| UC-205 | Switch into a client organization | AD | Work on a client's report in that client's own context | MVP | FR-199 |
| UC-206 | View the consolidated client status board | AD | See which clients are behind, across the whole portfolio, on one screen | MVP | FR-200 |
| UC-207 | Export the consolidated client status board | AD | Take the portfolio status out for internal planning and client correspondence | MVP | FR-201 |
| UC-208 | Define the Advisor plan and its entitlement keys | BO | Make the advisor capability sellable without touching client entitlements | MVP | FR-202 |
| UC-209 | View the advisor plan, client quota and invoices | AD | Know what the firm holds, what it has used, and what it owes | MVP | FR-202 |
| UC-210 | Expire an advisor relationship at its end date | SYS | End an engagement on the date the client set, without anyone acting | MVP | FR-203 |
| UC-211 | Notify the client administrator of an advisor request and its outcome | SYS | Ensure no firm gains or loses access silently | MVP | FR-203 |
| UC-212 | Manage one's own administrator credentials | PA | Keep a sole operator recoverable without shell access | MVP | FR-80 |
| UC-213 | Delete a report | OA | Remove a report made in error that never left the platform | MVP | FR-210 |
| UC-214 | Release a locked tenant account | PA | Return a locked person to their account without waiting on the reset link | MVP | FR-209 |
| UC-215 | Import energy and fuel consumption from a spreadsheet | RC | Add consumption lines from a file the company already keeps | MVP | FR-211 |
| UC-216 | Create a monitoring organization | MO | Obtain an organization of the monitoring type and administer it | MVP | FR-213 |
| UC-217 | Manage officers and their assigned clients | MO | Control which of the monitor's own people follow which clients | MVP | FR-214 |
| UC-218 | Add a client and request access | MO | Ask a company to let the monitor follow its reporting | MVP | FR-215 |
| UC-219 | View the client roster and relationship status | MO | See every client the monitor has added and where each stands | MVP | FR-216 |
| UC-220 | End a relationship from the monitor's side | MO | Stop following a client, or withdraw a request not yet answered | MVP | FR-217 |
| UC-221 | Review and grant a monitoring access request | OA | Let a named monitoring organization read the organization's named report, read-only | MVP | FR-218 |
| UC-222 | Decline a monitoring access request | OA | Refuse an organization that asked to follow the company's reporting | MVP | FR-218 |
| UC-223 | Revoke monitoring access | OA | Withdraw a monitor's access with immediate effect, or let it end on the date the client set | MVP | FR-219 |
| UC-224 | View monitoring access beside members and advisors, and which officer opened a report | OA | Obtain one complete answer to who can reach the organization's data, and who has looked | MVP | FR-220 |
| UC-225 | Ask one or many clients for a report | MO | State what the monitor needs — year, scope, due date — from one client or many | MVP | FR-221 |
| UC-226 | Change or withdraw a report request | MO | Correct or retract what was asked for | MVP | FR-221 |
| UC-227 | Answer a report request by naming a report | OA | Choose the one report the monitor may read for that request | MVP | FR-222 |
| UC-228 | View the portfolio progress board | MO | See which clients have not started, are in progress, have filed or are overdue against the request | MVP | FR-223 |
| UC-229 | View the combined figures | MO | Read each client's figures and the portfolio's totals, live, with each figure's state | MVP | FR-224 |
| UC-230 | Open a client's report read-only | MO | Read one client's named report as the client keeps it | MVP | FR-225 |
| UC-231 | Download a client's export | MO | Take a client's PDF or Excel once the client has made one | MVP | FR-226 |
| UC-232 | Export the board and the figures | MO | Take the portfolio's progress and figures out for the monitor's own work | MVP | FR-227 |
| UC-233 | Send a reminder to late clients | MO | Prompt the clients that are behind without waiting for the schedule | MVP | FR-228 |
| UC-234 | Keep the shared figures in step | SYS | Make the monitor's copy follow the client's saves, and leave nothing behind when access ends | MVP | FR-229 |
| UC-235 | Notify both sides of requests, outcomes, due dates and filing | SYS | Ensure no monitor gains or loses access silently, and nobody is surprised by a due date | MVP | FR-228 |
| UC-236 | Curate what the help centre's readers searched for | PA | Find what the library fails to answer, and offer members the searches worth repeating | MVP | FR-61, FR-81 |
| UC-237 | Publish the platform's status | PA | Tell readers of the help centre what is wrong, or what is planned, before they ask | MVP | FR-74, FR-81 |

**Count:** 237 use cases — 23 CA, 43 RC, 59 OA, **26 PA**, 28 BO, 30 SYS, 6 VI, 9 AD, 13 MO, across 50 modules. UC-01 … UC-88 cover the reporting platform, UC-89 … UC-164 the billing, payment and subscription domain, and UC-165 … UC-176 notifications. Later use cases are appended, never inserted, so each sits in the module its entry names, not where its number falls. The additions:

- **UC-177 … UC-182**, the public tier, added 24 Aug 2026 with the Visitor actor, closing `design_spec.md` OQ-12 (UX-7: every screen traces to a use case).
- **UC-183 … UC-192**, added 25 Aug 2026 with the Comprehensive Module's promotion into MVP scope (`problem_overview.md` OQ-12). They are RC use cases in the reporting-platform group.
- **UC-193 … UC-195**, added 26 Aug 2026 (task 27.2). `non_functional_requirements.md` C-3 promoted **opt-in TOTP for tenant users** into MVP as NFR-95 on 18 Aug 2026, closing `actors.md` OQ-8. They are CA use cases in Credential management, beside UC-10 … UC-12. Their requirement column cites FR-208 and NFR-95; FR-181 remains the *deferred* enforced-MFA row.
- **UC-196 … UC-211**, added 11 Sep 2026 with the promotion of Advisor portfolio management out of section 7.1 into MVP scope and the registration of the `AD` actor. FR-14 already models typed organization relationships, so the Advisor type activates without a schema change. They introduce five modules (Advisor organization, Client relationship, Advisor access, Advisor workspace, Advisor billing) and one addition to the Plan catalogue module.
- **UC-212**, added 12 Sep 2026 with FR-80's amendment (admin-realm credential self-service). A Billing Operator performs it too since 14 Sep 2026 (project owner, task 144), with the same realm credential and no second-factor reset on A-08; it is counted once, under PA.
- **UC-213 and UC-214**, added 5 Oct 2026 (task 182): report deletion (OA) and a lockout released by a Platform Administrator.
- **UC-215**, added 7 Oct 2026 (task 204): importing consumption lines from a spreadsheet, which `design_spec.md` §4.7 listed among S-09's elements with no use case behind it. It is an RC use case in the Carbon calculator module.
- **UC-236 and UC-237**, added 3 Dec 2026 (project owner, at Stage 4's close): A-23 and A-24 were built (tasks 232, 233) tracing to no use case of their own, which UX-7 forbids; the owner chose a use case for each over a third UX-7 exemption class. They are PA use cases, in Content & localization and Support & audit.
- **UC-216 … UC-235**, added 17 Nov 2026 (project owner) with the promotion of the monitoring half of the Corporate Buyer out of section 7.1 into MVP scope and the registration of the `MO` actor. They introduce six modules (Monitoring organization, Monitored-client relationship, Monitoring access, Report requests, Monitoring workspace, Shared figures).

---

## 4. Use case groupings and functional areas

Seven groups (§4.1 … §4.7), fifty modules. Modules are a reading and estimating aid, not a system boundary and not a permission boundary.

### 4.1 Reporting platform (UC-01 … UC-88)

| Module | Use cases | Primary actors |
|---|---|---|
| Account & registration | UC-01 … UC-03 | CA |
| Authentication | UC-04 … UC-07 | CA |
| Credential management | UC-08 … UC-12, UC-193 … UC-195 | CA |
| User profile | UC-13, UC-14 | CA |
| Organization membership | UC-15, UC-16 | CA |
| Report access | UC-17, UC-18, UC-213 | RC, OA |
| Basic Module data entry | UC-19 … UC-31 | RC |
| Carbon calculator | UC-32 … UC-34, UC-215 | RC |
| Draft management | UC-35, UC-36 | RC |
| Validation | UC-37 … UC-40 | RC |
| Export | UC-41 … UC-44 | RC |
| Comparative periods | UC-45, UC-46 | RC |
| Traceability | UC-47, UC-48 | RC |
| Organization profile | UC-49, UC-50 | OA |
| Reporting entity | UC-51 … UC-55 | OA |
| Reporting period | UC-56 … UC-58 | OA |
| Users & access | UC-59 … UC-64 | OA |
| Plan & oversight | UC-65 … UC-67 | OA |
| Admin access | UC-68, UC-69, UC-214 | PA |
| Identity providers | UC-70 | PA |
| Content & localization | UC-71 … UC-74, UC-236 | PA |
| Taxonomy & versioning | UC-75 … UC-79 | PA |
| Calculation & rules | UC-80 … UC-82 | PA |
| Metrics | UC-83, UC-84 | PA |
| Support & audit | UC-85 … UC-88, UC-212, UC-237 | PA |

### 4.2 Billing, payment and subscription (UC-89 … UC-164)

| Module | Use cases | Primary actors |
|---|---|---|
| Plan catalogue | UC-89 … UC-95 | BO |
| Subscription lifecycle | UC-96 … UC-107 | OA |
| Billing account | UC-108, UC-109 | OA, SYS |
| Order & checkout | UC-110 … UC-115 | OA |
| Payment (external provider) | UC-116 … UC-125 | OA, SYS |
| Invoicing | UC-126 … UC-136 | SYS, BO, OA |
| Reconciliation & collections | UC-137 … UC-144 | BO, SYS |
| Refunds & disputes | UC-145 … UC-147 | BO, SYS |
| Entitlement enforcement | UC-148 … UC-152 | SYS |
| Enterprise contracting | UC-153 … UC-159 | OA, BO |
| Financial reporting & audit | UC-160 … UC-164 | BO |

### 4.3 Notifications (UC-165 … UC-176)

| Module | Use cases | Primary actors |
|---|---|---|
| Notifications | UC-165 … UC-176 | CA, SYS, OA, PA |

**One mechanism, every producer.** UC-172, UC-173 and UC-174 are not private to the notifications module. Payment failure (UC-125), quota approach (UC-149), trial expiry (UC-98), dunning (UC-141), invitation (UC-60), invoice delivery (UC-131) and version change (UC-79) all run through the same delivery and recording path.

**Two things are deliberately kept out of the notifications module.** There is no per-notification ownership or assignment model: a notice about an incomplete report goes to everyone with edit access on it, and the Organization Administrator sees the same picture through the report status overview (UC-67). And there is no escalation chain — a notice repeats at a configured interval and stops when the report is complete. Both can be added later if usage shows they are needed; neither is worth building for an SME with two people on the report.

---

### 4.4 Public tier (UC-177 … UC-182)

Added 24 Aug 2026 with the Visitor actor, closing `design_spec.md` OQ-12. These six are the use cases the six unauthenticated screens of `architecture.md` §15.4's ninth step trace to; UX-7 requires every screen to trace to at least one.

| Module | Use cases | Primary actor |
|---|---|---|
| Public tier | UC-177 … UC-182 | VI |

UC-177, UC-178 and UC-179 have requirements FR-204 … FR-206 (5 Oct 2026, task 182). **UC-179**'s cookie question is settled: `design_spec.md` **OQ-23** (closed 10 Sep 2026) — no non-essential storage is set, so no consent is required; **OQ-27** (23 Oct 2026, project owner) — a banner and settings are shown and each answer is recorded regardless. **UC-182**'s channel is decided: a form posting to the API (30 Oct 2026, project owner, task 77.1; `architecture.md` §12.5.6's task-77 row); its requirement is FR-212.


### 4.5 Comprehensive Module (UC-183 … UC-192)

Added 25 Aug 2026 with the Comprehensive Module's promotion into MVP scope (`problem_overview.md` OQ-12, FR-177). Nine disclosures plus the act of adding the module to a report already in progress — the state `EasyESG Reporting Screens` draws and UC-192 names. Disclosure names follow the published EFRAG standard, because NFR-2 makes element names the schema's own vocabulary rather than labels over it. They are **additive over B1–B11 and share its mechanisms**: D-A's report-level scope flag drives which are shown, and conditional applicability, validation and both export formats are FR-27 … FR-32's, not parallel ones.

| Module | Use cases | Primary actor |
|---|---|---|
| Comprehensive Module | UC-183 … UC-192 | RC |

### 4.6 Advisor domain (UC-196 … UC-211)

Added 11 Sep 2026, promoting **Advisor portfolio management** out of section 7.1. FR-14 already models typed organization relationships, so the Advisor type activates without a schema change, and UC-16 already resolves a user's memberships and switches the active organization.

| Module | Use cases | Primary actor |
|---|---|---|
| Advisor organization | UC-196, UC-197 | AD |
| Client relationship | UC-198 … UC-200 | AD |
| Advisor access | UC-201 … UC-204, UC-210, UC-211 | OA, SYS |
| Advisor workspace | UC-205 … UC-207 | AD |
| Plan catalogue | UC-208 | BO |
| Advisor billing | UC-209 | AD |

**The architectural property that makes this group cheap.** An advisor session never holds a context spanning two organizations. Entering a client (UC-205) sets the tenant context to exactly that client, so the existing row-level isolation predicate applies unmodified and the cross-tenant isolation probe in the delivery pipeline keeps its meaning. This group therefore introduces **no exception to tenant isolation**, which is what distinguishes it from the monitoring domain of §4.7, whose one cross-client surface needed a different answer (D-18), and from the Corporate Buyer benchmarking still deferred in section 7.1. The one surface that presents several clients at once — the consolidated board, UC-206 — is assembled by iterating the roster and running an ordinary scoped query per client, not by a query that spans tenants and not through a privilege that bypasses the predicate. D-15 states the rule.

### 4.7 Monitoring domain (UC-216 … UC-235)

Added 17 Nov 2026 (project owner), promoting the **monitoring half of the Corporate Buyer** out of section 7.1. The first customers are banks following their SME borrowers; the type is generic so an EU buyer following its suppliers can reuse it. Like the advisor group it is a second typed relationship on FR-14's organization graph and not a second tenancy model; unlike it, the monitor's whole purpose is to **read across clients**, per client and in combined numbers, on live figures with drafts included.

| Module | Use cases | Primary actor |
|---|---|---|
| Monitoring organization | UC-216, UC-217 | MO |
| Monitored-client relationship | UC-218 … UC-220 | MO |
| Monitoring access | UC-221 … UC-224, UC-235 | OA, SYS |
| Report requests | UC-225 … UC-227 | MO, OA |
| Monitoring workspace | UC-228 … UC-233 | MO |
| Shared figures | UC-234 | SYS |

**The architectural property that makes this group affordable.** Reading across clients does **not** need an exception to tenant isolation, because the monitor never reads a client's rows. While a grant is active and a report is named against a request, each numeric figure the client saves is also written, through the existing outbox and worker, to a table that belongs to the monitor's own tenant; the monitor's board, table and totals are ordinary tenant-scoped queries over its own rows (D-18). Opening one client's report (UC-230) resolves to exactly one tenant, in a read-only role, as an advisor entry does (D-15, D-17). The decision, and the two alternatives rejected for it, are `architecture.md` §12.5.6's monitoring row. **Selling it** — a monitoring plan and a client quota — waits with billing and has no use case yet (§7.1).

---

## 5. Detailed use case specifications

Specified in the brief-to-casual form the sources support. Fields absent from the sources are omitted rather than invented; see the fidelity rules in section 2.

### UC-01 — Register a user account with email and password

- **Primary actor:** CA (Common Access)
- **Module:** Account & registration
- **Stakeholders and interests:** Prospective user — wants an account; platform — wants no application data reachable by an unverified party.
- **Preconditions:** None. No organization exists yet.
- **Trigger:** A prospective user chooses to create an account with an email address and password.
- **Main success scenario:**
  1. The user supplies an email address and a password, and accepts the terms of service and the privacy notice in force (FR-205; added 23 Oct 2026, task 195).
  2. The system creates an unverified account record, and records the version of each document accepted and the time.
  3. The system issues a verification challenge, and to the browser the user registered from the means of being signed in once the address is confirmed (UC-03; added 28 Dec 2026, project owner, task 308).
- **Alternate flows:** Registration through a social identity provider (UC-02) is the alternative path and produces the same account record. 1a. The documents were replaced by a newer release while the user read them: the system refuses the registration, creates nothing, and the user accepts the versions in force.
- **Postconditions:** An unverified account record exists, with its acceptance of the documents in force recorded. No application data is reachable until verification completes (UC-03).
- **Business rules:** The founding user of a new organization is auto-granted the Organization Administrator role (D-1), which applies when the account proceeds to UC-49.
- **Related FRs:** FR-1
- **Related UCs:** UC-02, UC-03, UC-49

### UC-02 — Register with a social identity provider

- **Primary actor:** CA
- **Module:** Account & registration
- **Stakeholders and interests:** Prospective user — wants access without another password; identity provider — asserts identity and email verification state; platform — must not allow a provider assertion to become an account-takeover path.
- **Preconditions:** The provider is registered and enabled (UC-70).
- **Trigger:** A prospective user chooses to authenticate with Google or Microsoft instead of choosing a password.
- **Main success scenario:**
  1. The user selects a provider.
  2. The platform requests only minimum profile scopes — identifier, email address, display name.
  3. The system creates an account holding the provider identity as its credential, **in a setup state in which it can do nothing but complete its setup and sign out**.
  4. Where the provider asserts the email is verified, UC-03 is satisfied without a separate verification email.
  5. **The user sets a password meeting the password policy — within 15 minutes of the provider sign-in, or of confirming the address where the provider did not assert it.**
  6. **The user confirms their given name, family name and interface language, both names required; the account becomes active, and the user continues to §4.3's branch — or back to the invitation they registered from (UC-15).**
  7. **The user accepts the terms of service and the privacy notice in force on S-43, which the provider path presents no form for, and the system records the version of each and the time** (added 23 Oct 2026, project owner, task 195; FR-205).

  *Steps 3, 5 and 6: 14 Sep 2026 (project owner; task 155). An account with no password is stranded when its provider is disabled (UC-70).*
- **Alternate flows:** Where an account already exists for the asserted address, no duplicate is created; the user is routed through identity linking (UC-11) after proving control of the existing account. **An account abandoned in setup is deleted seven days after registration — except an account moved into setup from active, which may hold organizations and is never deleted by that rule**; a session older than 15 minutes signs in at the provider again before setting the password (14 Sep 2026, task 155).
- **Postconditions:** An account exists with a provider identity credential and a password, both name parts set, and its acceptance of the documents in force recorded.
- **Business rules:** Social sign-in is in MVP scope; enterprise SSO is not (D-6). A provider assertion alone is never sufficient to attach to an existing account.
- **Related FRs:** FR-2
- **Related UCs:** UC-01, UC-03, UC-05, UC-11, UC-70

### UC-03 — Verify email address

- **Primary actor:** CA
- **Module:** Account & registration
- **Stakeholders and interests:** User — wants an active account; platform — wants proof of control of the address.
- **Preconditions:** An unverified account record exists (UC-01), or a provider has asserted the address (UC-02).
- **Trigger:** The user follows the time-limited verification link.
- **Main success scenario:**
  1. The user follows the verification link.
  2. The account transitions from unverified to active.
  3. **The user is signed in, in the browser they registered from, without entering their credentials again** (added 28 Dec 2026, project owner, task 308; `architecture.md` §12.5.6's task-308 row).
  4. The founding-organization flow (UC-49) or a pending invitation (UC-15) becomes available.
- **Alternate flows:** Satisfied automatically where a social provider asserts an already-verified address. **For an account registered through a provider, verification satisfied either way does not make the account active: it enters setup (UC-02), and confirming by link opens the password step for 15 minutes** (amended 14 Sep 2026, project owner; task 155). **3a. The link was opened on another device:** that device is told the address is confirmed and offered sign-in (UC-04), and the page left waiting where the user registered goes on by itself. **3b. Another account is signed in in that browser:** its session is kept, and the user is asked to switch or stay. **3c. More than 24 hours have passed, the password has changed or a second factor is on:** the user signs in (UC-04) (28 Dec 2026, task 308).
- **Exception flows:** Unverified accounts expire after a defined window.
- **Postconditions:** The account is active — or, for an account registered through a provider, in setup (UC-02).
- **Related FRs:** FR-3
- **Related UCs:** UC-01, UC-02, UC-15, UC-49

### UC-04 — Log in with email and password

- **Primary actor:** CA
- **Module:** Authentication
- **Stakeholders and interests:** User — wants access to their organizations' reports; platform — must resist credential stuffing.
- **Preconditions:** The account is active and holds a password credential.
- **Trigger:** The user submits email and password.
- **Main success scenario:**
  1. The user submits email and password.
  2. The system authenticates the credential.
  3. The system issues a session scoped to the user's organization memberships and roles.
- **Alternate flows:** Users who registered socially and never set a password use UC-05 instead.
- **Exception flows:** Failed attempts are rate-limited and locked out after a threshold.
- **Postconditions:** A session exists, scoped to memberships and roles.
- **Related FRs:** FR-4
- **Related UCs:** UC-05, UC-09, UC-16

### UC-05 — Log in with a social identity provider

- **Primary actor:** CA
- **Module:** Authentication
- **Stakeholders and interests:** Returning user — wants one-click access; platform — must resolve identity stably across email changes at the provider.
- **Preconditions:** The provider is linked to the account and enabled.
- **Trigger:** The user authenticates through a linked provider.
- **Main success scenario:**
  1. The user authenticates at the provider.
  2. The system matches the provider's subject identifier — not the email address — to the account.
  3. The system issues a session identical in scope to a password session, and of the **remembered** lifetime (`architecture.md` OQ-35, 4 Sep 2026: S-01's *Keep me signed in on this device* applies to the credential form only, a provider button being a plain link that cannot carry the toggle; a visitor wanting a short provider session signs out).
- **Alternate flows:** If the presented identity is not linked to any account, the user is offered registration (UC-02) rather than being silently signed in to a new empty account.
- **Business rules:** The subject identifier is the matching key, so a user who later changes their email at the provider still resolves to the same account.
- **Related FRs:** FR-4
- **Related UCs:** UC-02, UC-11, UC-70

### UC-06 — Log out

- **Primary actor:** CA
- **Module:** Authentication
- **Stakeholders and interests:** User — wants the session genuinely ended, particularly on a shared computer.
- **Preconditions:** An active session exists.
- **Trigger:** The user explicitly logs out.
- **Main success scenario:**
  1. The user logs out.
  2. The system invalidates the session token server-side rather than only clearing it client-side.
  3. Any unsynced draft changes are flushed, or the user is warned first.
- **Postconditions:** The session is invalid server-side.
- **Business rules:** Logging out of the platform does not terminate the user's session at a social identity provider. The interface shows no notice about it (project owner, 5 Oct 2026, task 182, 182/5).
- **Related FRs:** FR-5
- **Related UCs:** UC-35

### UC-07 — Re-authenticate after session expiry

- **Primary actor:** CA
- **Module:** Authentication
- **Stakeholders and interests:** User — must not lose in-progress work to a timeout.
- **Preconditions:** A session has expired through inactivity or timeout.
- **Trigger:** Session expiry during use.
- **Main success scenario:**
  1. The user is prompted to re-authenticate using whichever credential the account holds.
  2. On success the user returns to exactly the screen and record they were on.
  3. Any locally queued draft changes are submitted rather than discarded.
- **Postconditions:** A new session exists; queued draft changes are persisted.
- **Related FRs:** FR-5
- **Related UCs:** UC-04, UC-05, UC-35, UC-36

### UC-08 — Request a password reset

- **Primary actor:** CA
- **Module:** Credential management
- **Stakeholders and interests:** Locked-out user — wants recovery; platform — must not allow account enumeration.
- **Preconditions:** None beyond possession of an email address.
- **Trigger:** The user cannot log in and requests a reset.
- **Main success scenario:**
  1. The user enters their email address.
  2. The system issues a single-use, time-limited reset link.
  3. The system returns an identical response whether or not the address is registered.
- **Alternate flows:** Where the address belongs to a social-only account with no password, the same single-use link is sent, and completing it gives the account its first password (UC-09's alternate flow). **Its message is worded as setting a password rather than resetting one, and an account still in setup (UC-02) is sent it too** (14 Sep 2026, project owner, tasks 155 and 67.11); a disabled provider (UC-70) must not strand the account (FR-82).
- **Business rules:** The endpoint cannot be used to enumerate accounts.
- **Related FRs:** FR-6
- **Related UCs:** UC-09

### UC-09 — Set a new password via reset link

- **Primary actor:** CA
- **Module:** Credential management
- **Stakeholders and interests:** User — wants access restored; platform — must ensure a compromised session does not survive the reset.
- **Preconditions:** A valid, unconsumed reset link (UC-08).
- **Trigger:** The user follows the reset link.
- **Main success scenario:**
  1. The user follows the link and sets a new password meeting the password policy.
  2. The link is consumed on use.
  3. All existing sessions for that account are invalidated.
- **Alternate flows:** A social-only account completing this flow gains a password credential in addition to its linked identity. This is the recovery path for an account whose only provider has been disabled (UC-70); UC-08 sends it this link. **An account still in setup (UC-02) completing this flow sets the password half of its setup: it becomes active if both name parts are already held, and is otherwise asked for them on S-36; the page the link opens is worded as setting a password, not replacing one** (amended 14 Sep 2026, project owner, task 155; `architecture.md` §12.5.6's task-155 row).
- **Postconditions:** The account holds a new password; no prior session remains valid.
- **Related FRs:** FR-6
- **Related UCs:** UC-08, UC-12

### UC-10 — Change own password

- **Primary actor:** CA
- **Module:** Credential management
- **Preconditions:** The user is authenticated and holds a password credential.
- **Trigger:** The user chooses to change their password.
- **Main success scenario:**
  1. The user supplies the current password and a new one.
  2. The system replaces the credential.
  3. Other active sessions are optionally terminated.
- **Business rules:** Distinct from UC-09 because the user is authenticated and no reset token is involved.
- **Related FRs:** FR-7
- **Related UCs:** UC-09

### UC-11 — Link a social identity provider to an existing account

- **Primary actor:** CA
- **Module:** Credential management
- **Stakeholders and interests:** User — wants either credential to work; platform — must not let a provider assertion attach to an account it cannot prove control of.
- **Preconditions:** The user is authenticated by their existing credential.
- **Trigger:** Either a deliberate request to add one-click access, or a collision where someone attempts social registration with an already-registered address.
- **Main success scenario:**
  1. The authenticated user initiates linking.
  2. The user authenticates at the provider.
  3. The system attaches the provider identity to the existing account.
- **Postconditions:** Either credential signs the user in.
- **Business rules:** The user must be authenticated by their existing credential before the link is established; a provider assertion alone is never sufficient.
- **Related FRs:** FR-8
- **Related UCs:** UC-02, UC-05, UC-12

### UC-12 — Unlink a social identity provider

- **Primary actor:** CA
- **Module:** Credential management
- **Stakeholders and interests:** User — typically has lost access to the provider account or left the employer that issued it; organization — would lose the user's memberships if the account became unrecoverable.
- **Preconditions:** The account holds a linked provider identity.
- **Trigger:** The user removes a linked provider identity.
- **Main success scenario:**
  1. The user selects the linked identity to remove.
  2. The system removes it.
- **Exception flows:** The system refuses to remove the last remaining credential, prompting the user to set a password first.
- **Business rules:** An account with no usable credential is unrecoverable and takes its organization memberships down with it.
- **Related FRs:** FR-8
- **Related UCs:** UC-09, UC-11

### UC-193 — Enrol a second factor

**Added 26 Aug 2026** (task 27.2). UC-193 … UC-195 specify the opt-in TOTP that NFR-95 made MVP scope on 18 Aug 2026; module `Credential management`, actor CA.

- **Primary actor:** CA
- **Module:** Credential management
- **Stakeholders and interests:** User — wants the account to survive a stolen password, and wants a
  way back in when the phone holding the secret is lost; platform — must not let a compromised
  session install a factor its owner cannot answer.
- **Preconditions:** The user is authenticated and has no second factor enrolled.
- **Trigger:** The user chooses to add a second factor. An Organization Administrator is
  additionally prompted to, since the role can authorise payments and export the organization's
  full regulatory record (NFR-95).
- **Main success scenario:**
  1. The user re-authenticates with their current password.
  2. The system issues a secret and presents it for the authenticator to capture.
  3. The user returns a current code from the authenticator, which proves the secret was captured.
  4. The system activates the factor and issues a set of single-use recovery codes, shown once.
- **Postconditions:** Sign-in on this account requires a code (UC-194). The recovery codes are the
  only copy the user will be given.
- **Exception flows:** A code that does not match leaves enrolment incomplete and the secret unused
  — nothing is activated on an unproven secret. Abandoning enrolment leaves the account as it was.
- **Business rules:** Re-authentication is required, for the reason FR-8 already gives for linking a
  provider — a second factor is the control that survives a compromised session, so a compromised
  session must not be able to install one. **Enrolment is not complete until a code is returned**:
  activating on issue alone would lock out any user whose authenticator failed to capture the
  secret. Turning the factor off is the same use case in reverse and carries the same
  re-authentication, because opt-in that cannot be reversed is not opt-in.
- **Related FRs:** FR-208
- **Related requirements:** NFR-95
- **Related UCs:** UC-10, UC-11, UC-194, UC-195

### UC-194 — Answer the second-factor challenge at sign-in

- **Primary actor:** CA
- **Module:** Credential management
- **Preconditions:** The account has an active second factor and the correct password has just been
  presented.
- **Trigger:** Sign-in reaches the second step.
- **Main success scenario:**
  1. The system states that a code is required, without issuing a session.
  2. The user supplies a current code.
  3. The system issues the session.
- **Exception flows:** A wrong code leaves the user on the challenge, able to retype it. Failures
  count toward the account lockout FR-4 requires, so guessing is bounded exactly as password
  guessing is.
- **Business rules:** **An account with no factor enrolled is not challenged** — NFR-95 is opt-in,
  and a challenge shown to everyone would be enforcement. The first step must not disclose whether
  an account exists or whether it has a factor beyond what a correct password already reveals
  (NFR-64).
- **Related FRs:** FR-208, FR-4
- **Related requirements:** NFR-95
- **Related UCs:** UC-04, UC-193, UC-195

### UC-195 — Recover access without the authenticator

- **Primary actor:** CA
- **Module:** Credential management
- **Stakeholders and interests:** Locked-out user — has the password and not the device; organization
  — would lose the user's memberships if the account became unrecoverable (the argument UC-12 makes
  for the last credential).
- **Preconditions:** The account has an active second factor and unspent recovery codes.
- **Trigger:** At the challenge, the user states they cannot produce a code.
- **Main success scenario:**
  1. The user supplies one of the recovery codes issued at enrolment.
  2. The system spends that code and issues the session.
  3. The user is told how many codes remain.
- **Exception flows:** A spent or unrecognised code refuses like a wrong factor code and counts the
  same way. **Exhausting the codes is a designed state, not an error** — the user is told what it
  means before it happens.
- **Business rules:** Each code is single-use and stored so that a database dump does not yield it.
  Recovery does not remove the factor: it grants one session, and the user may then disenrol or
  re-issue codes under UC-193.
- **Related FRs:** FR-208
- **Related requirements:** NFR-95
- **Related UCs:** UC-193, UC-194, UC-08

### UC-13 — View and edit own user profile

- **Primary actor:** CA
- **Module:** User profile
- **Preconditions:** The user is authenticated.
- **Trigger:** The user opens their profile.
- **Main success scenario:**
  1. The user views their name, contact email, job title, phone number, languages and notification preferences.
  2. The user edits and saves them — all but the contact email, which is the address they sign in with and is shown rather than edited (23 Sep 2026, task 52.3).
- **Business rules:** Profile data is personal to the user and independent of any organization they belong to, since one account may hold roles in several organizations.
- **Related FRs:** FR-9
- **Related UCs:** UC-16, UC-168

### UC-14 — Set preferred interface language

- **Primary actor:** CA
- **Module:** User profile
- **Preconditions:** The user is authenticated; the locale is registered (UC-73).
- **Trigger:** The user selects an interface language.
- **Main success scenario:**
  1. The user selects Romanian or English.
  2. The choice persists to their profile.
  3. It applies on every subsequent login and device.
- **Alternate flows:** Where FR-61 content (help-centre articles, plan presentation copy) has no translation in the chosen locale, the system falls back per-string to the default locale and records the gap for content follow-up (UC-74). A string missing from a committed catalogue fails the build (FR-64, `architecture.md` OQ-43) and never reaches the fallback.
- **Business rules:** Interface language is independent of export language (UC-48).
- **Related FRs:** FR-10, FR-64
- **Related UCs:** UC-48, UC-73, UC-74

### UC-15 — Accept an invitation to join an organization

- **Primary actor:** CA
- **Module:** Organization membership
- **Stakeholders and interests:** Invited person — wants access to the report; inviting Organization Administrator — assigned the role and expects it honoured; organization — wants access bound to the intended person.
- **Preconditions:** A single-use, unexpired invitation issued by UC-60 exists for the invited email address.
- **Trigger:** The invited person opens the invitation link.
- **Main success scenario:**
  1. The invited person opens the link.
  2. They either create an account — by password or social provider — or link an existing one. **An account created by password from the invitation is signed in at once**, its address having been confirmed by the invitation's own link (28 Dec 2026, project owner, task 308).
  3. On acceptance they gain the role the inviting Organization Administrator assigned, edit or view-only, scoped to that organization's reports.
- **Exception flows:** Invitations are single-use and expire if unaccepted; a revoked invitation's link is invalid immediately (UC-61). **Added 13 Sep 2026 (task 142):** acceptance is refused, and the invitation left pending, where the organization is already over its seat ceiling or the ceiling cannot be read (FR-11's note). *Amended 30 Nov 2026 (task 54.2): the ceiling is the plan's, asked of the entitlement service, and the unreadable case is withdrawn (`architecture.md` §12.5.6's task-54.2 row (1)).*
- **Business rules:** The invitation binds to the invited email address, so a social sign-in is accepted only where the provider asserts that same address.
- **Related FRs:** FR-11
- **Related UCs:** UC-01, UC-02, UC-60, UC-61

### UC-16 — View memberships and switch active organization

- **Primary actor:** CA
- **Module:** Organization membership
- **Preconditions:** The user holds at least one membership.
- **Trigger:** A user belonging to more than one organization selects which is active.
- **Main success scenario:**
  1. The user sees their memberships.
  2. The user selects which is active for the current session.
  3. All subsequent data access, permissions and screens are scoped to the selection.
- **Business rules:** Present at MVP even though most users will have exactly one membership, because the org-relationship model is built generically from day one.
- **Related FRs:** FR-12
- **Related UCs:** UC-13, UC-15, UC-49

### UC-17 — View accessible reporting entities and periods

- **Primary actor:** RC (Reporting Contributor)
- **Module:** Report access
- **Stakeholders and interests:** Contributor — needs to know what is open to them; Organization Administrator — sets the per-report permissions this view reflects.
- **Preconditions:** The user holds a membership in the active organization.
- **Trigger:** The Contributor opens the reports list.
- **Main success scenario:**
  1. The Contributor sees the reporting entities within the active organization and the periods open to them.
  2. Each entry shows its completion and validation summary.
- **Business rules:** The list reflects per-report permissions set by the Organization Administrator, so a view-only member sees the same entries without edit affordances.
- **Related FRs:** FR-25
- **Related UCs:** UC-18, UC-38, UC-67

### UC-18 — Open a report for editing

- **Primary actor:** RC
- **Module:** Report access
- **Preconditions:** The reporting period is open (not locked per UC-57) and the user holds edit rather than view-only rights.
- **Trigger:** The Contributor selects a specific entity/period combination.
- **Main success scenario:**
  1. The Contributor opens the entity/period combination.
  2. The system checks that the period is open and that the user holds edit rights.
  3. The Contributor enters the guided wizard at the module where work last happened, or at the first incomplete step where nothing has been answered (2 Sep 2026, task 35.3; one rule with UC-36's restored position; `architecture.md` §12.5.6).
- **Exception flows:** Where the period is locked or the user holds view-only rights, no editable session is granted.
- **Postconditions:** An editable session exists on the report.
- **Related FRs:** FR-24, FR-26
- **Related UCs:** UC-17, UC-19, UC-57

### UC-213 — Delete a report

- **Primary actor:** OA
- **Module:** Report access
- **Stakeholders and interests:** Organization Administrator — removes a report started by mistake, such as the wrong entity or period, so that it does not stand in the lists; organization — wants nothing that has left the platform to vanish; a future limited-assurance reviewer — needs the deletion attributable.
- **Preconditions:** A report exists in the active organization. Its reporting period is open (UC-57). No export of the report has been requested or has completed (UC-42, UC-43); a failed one leaves nothing and does not count *(amended 12 Oct 2026, `architecture.md` §12.5.6's task-192 row (1))*.
- **Trigger:** The Administrator chooses to delete the report.
- **Main success scenario:**
  1. The Administrator asks to delete the report.
  2. The system names the report and says what follows: it disappears from the lists, and its data is held until the organization's retention ends. The Administrator confirms.
  3. The system marks the report deleted and records the deletion with the acting user and the time (FR-159).
  4. The report no longer appears in any list or route.
- **Exception flows:** Where the period is locked the deletion is refused and the lock is named; reopening the period (UC-58) lifts it. Where an export of the report has completed or is being made, the deletion is refused and the reason is named. An editor or a view-only member is not offered the action.
- **Postconditions:** The report is absent from every list and route. Its values, calculation runs, change trail and export records remain stored until the organization's retention ends (FR-207 governs erasure). The period has no report standing against it, and a new one may be created.
- **Business rules:** Once a PDF or an Excel file has left the platform the report is distribution evidence (FR-53, UC-44) and cannot be deleted. The deletion is soft: nothing is physically removed, so a calculation run keeps its retained inputs (FR-33). The decision was taken on 5 Oct 2026 (project owner, task 182; `architecture.md` §12.5.6's task-182 validation row, 182/23). D-13 is not engaged: it forbids a downgrade or non-payment from destroying report data, and this is an administrator's own act on a report that never left the platform.
- **Related FRs:** FR-210, FR-153
- **Related UCs:** UC-17, UC-42, UC-43, UC-44, UC-57, UC-58

### UC-19 — Complete B1 — Basis for preparation

- **Primary actor:** RC
- **Module:** Basic Module data entry
- **Stakeholders and interests:** Contributor — completes the disclosure; Organization Administrator — owns the entity master record the values pre-populate from (D-2).
- **Preconditions:** An editable report session (UC-18); entity master data exists (UC-52 … UC-54).
- **Trigger:** The Contributor enters the first wizard step.
- **Main success scenario:**
  1. The Contributor confirms or completes module choice — shown from the report's scope, and changed through UC-192 rather than answered here *(amended 27 Oct 2026, task 78; `architecture.md` §12.5.6's task-78 row (1))* — legal form, NACE code(s), the employee count together with its basis — headcount or full-time equivalent — and whether it is taken at period end or as a period average, site geolocations — each site found by its address and placed on a map, or typed by hand *(amended 22 Dec 2026, task 292; `architecture.md` §12.5.6's task-292 row)* — and consolidation scope. The employee count is three B1 elements: the count, its basis (`TypeOfNumberOfEmployees`: `HeadcountMember` or `Full-TimeEquivalentFTEMember`) and `EmployeeCountingMethodology` (period end or average) (project owner, 9 Sep 2026, task 36.9).
  2. The Contributor records any sensitive information omitted under the standard's omission provision.
  3. The system uses the answers to drive conditional-applicability logic for every subsequent module.
- **Business rules:** Values pre-populate from the entity master record (D-2) but remain editable here, because B1 is a disclosure, not master data — except the basis for preparation, which is the report's scope (FR-27, UC-192). B1 is entered first because its answers drive conditional applicability.
- **Related FRs:** FR-24, FR-27, FR-28
- **Related UCs:** UC-26, UC-28, UC-54, UC-81

### UC-20 — Complete B2 — Practices, policies and future initiatives

- **Primary actor:** RC
- **Module:** Basic Module data entry
- **Preconditions:** An editable report session.
- **Trigger:** The Contributor reaches the B2 step.
- **Main success scenario:**
  1. The Contributor describes existing sustainability policies, practices, targets and planned initiatives.
  2. The Contributor states whether a target related to a policy has been set, and whether the practice, policy or initiative is publicly available.
- **Business rules:** This is the report's principal narrative module, largely free-text with structured yes/no anchors.
- **Step 2 names the two `boolean` anchors B2 carries.** No "ESG-responsible person or contact point" disclosure exists in the VSME Digital Template 1.3.0 or in the 143-element taxonomy (project owner, 7 Sep 2026; task 36.3).
- **Related FRs:** FR-24
- **Related UCs:** UC-30, UC-46

### UC-21 — Complete B3 — Energy and GHG emissions

- **Primary actor:** RC
- **Module:** Basic Module data entry
- **Preconditions:** An editable report session.
- **Trigger:** The Contributor reaches the B3 step.
- **Main success scenario:**
  1. The Contributor reports energy consumption split by renewable and non-renewable source (MWh).
  2. Scope 1 and location-based Scope 2 emissions (tCO₂e) and GHG intensity are recorded.
- **Alternate flows:** Quantitative values are normally produced by the carbon calculator (UC-33) rather than typed directly, but the module remains completable by direct entry where the company already holds calculated figures.
- **Related FRs:** FR-24, FR-29
- **Related UCs:** UC-32, UC-33, UC-34

### UC-22 — Complete B4 — Pollution

- **Primary actor:** RC
- **Module:** Basic Module data entry
- **Preconditions:** An editable report session.
- **Trigger:** The Contributor reaches the B4 step.
- **Main success scenario:**
  1. The Contributor reports emissions to air, water and soil where legally required or where the company operates under an environmental management system.
- **Alternate flows:** For most Moldovan SMEs the module resolves to not-applicable — **by rule rather than by declaration** (FR-28, VSME ¶13), which asks for no rationale and is why the fields are not rendered at all rather than left blank. UC-30 is the standard's classified-or-sensitive omission, a different act (9 Sep 2026, task 36.13).
- **Related FRs:** FR-24, FR-29
- **Related UCs:** UC-30

### UC-23 — Complete B5 — Biodiversity

- **Primary actor:** RC
- **Module:** Basic Module data entry
- **Preconditions:** An editable report session; site geolocations captured in B1 (UC-19).
- **Trigger:** The Contributor reaches the B5 step.
- **Main success scenario:**
  1. The Contributor discloses whether any operating site is located in or near a biodiversity-sensitive area, using the B1 site geolocations.
- **Alternate flows:** A company with no sites near such areas records a negative determination rather than an empty section.
- **Business rules:** Applicability is site-driven.
- **Related FRs:** FR-24, FR-28
- **Related UCs:** UC-19, UC-81

### UC-24 — Complete B6 — Water

- **Primary actor:** RC
- **Module:** Basic Module data entry
- **Preconditions:** An editable report session.
- **Trigger:** The Contributor reaches the B6 step.
- **Main success scenario:**
  1. The Contributor reports total water withdrawn from all sites and the portion withdrawn at sites in areas of high water stress.
  2. The Contributor reports water discharged from the undertaking's production processes and total water consumption.
- **Alternate flows:** The module is resolved by FR-28's sector rule rather than by a reporter's determination (VSME carries no materiality assessment; 9 Sep 2026, task 36.13) — since sector relevance varies sharply — material for manufacturing and agri-processing, typically immaterial for services.
- **B6 carries four disclosures, including `WaterDischargeFromUndertakingProductionProcesses`.** The two steps follow the Digital Template 1.3.0's two B6 sections: *Water Withdrawal* `[Always to be reported]` and *Water Consumption* `[If applicable]`, discharge in the second (project owner, 8 Sep 2026; task 36.7).
- **The platform's applicability rule governs all four disclosures and deliberately does not mirror the template's two-section conditionality** (BR-APP-4, task 91.3; reasoning in `architecture.md` §12.5.6's task-36.7 row).
- **Related FRs:** FR-24, FR-28, FR-29
- **Related UCs:** UC-30, UC-81

### UC-25 — Complete B7 — Resource use, circular economy and waste

- **Primary actor:** RC
- **Module:** Basic Module data entry
- **Preconditions:** An editable report session.
- **Trigger:** The Contributor reaches the B7 step.
- **Main success scenario:**
  1. The Contributor describes circularity practices.
  2. The Contributor reports waste quantities split into hazardous and non-hazardous, with the share diverted to recycling or reuse.
  3. The Contributor reports the annual mass-flow of the relevant materials used — each material by name with its weight or volume — and the totals across them.
- **Business rules:** Narrative and quantitative content are captured together so a figure can be explained in context.
- **Step 3 covers five elements over two sections** (project owner, 8 Sep 2026; task 36.8): `[1210] Breakdown of annual mass-flow of relevant materials used` (`NameOfMaterialUsed`, `WeightOfMaterialUsed`, `VolumeOfMaterialUsed`, a repeating group over `IdentifierOfMaterialTypedAxis`) and `[1220] Total annual mass-flow of materials used` (`TotalMassOfMaterialUsed`, `TotalVolumeOfMaterialUsed`). Step 2's hazardous/non-hazardous split is the six undimensioned totals in `[1200]`, and the share diverted sits on the waste axis. A module slice checks its use case against EFRAG's package as a standing rule (`architecture.md` §12.5.6, from task 36.8).
- **Related FRs:** FR-24, FR-29

### UC-26 — Complete B8 — Workforce characteristics

- **Primary actor:** RC
- **Module:** Basic Module data entry
- **Preconditions:** An editable report session; B1's employee count recorded together with its basis — headcount or full-time equivalent — and its counting methodology (UC-19). EFRAG's B8 block declares its tables *"linked from B1"*, so the basis is what B8's own counts are counted on; a B8 filed without one is incomplete against the template even where every B8 field carries a number.
- **Trigger:** The Contributor reaches the B8 step.
- **Main success scenario:**
  1. The Contributor reports the number of employees by type of contract — permanent and temporary.
  2. The Contributor reports the number of employees by gender — male, female, other, and not reported.
  3. The Contributor selects each country they hold employment contracts in and reports the number of employees for it — one country or many, and the selection is the whole of the condition.
  4. Where the B1 headcount reaches 50 or more, the Contributor additionally reports the number of employees who left during the period and the number employed at its beginning and at its end, and **the system derives the turnover rate from them**.
  5. The turnover rate is derived, not typed: `departures ÷ ((employees at start + employees at end) ÷ 2)`, EFRAG's Digital Template 1.3.0 formula (FR-29). None of the three inputs is a reportable element; they are stored in `core.report_derivation_input` (§7.3) and the rate is written with `origin = 'calculated'`. Overriding a derived figure is UC-34's and is not available here (project owner, 9 Sep 2026, task 36.10).
- **Business rules:** The system shows or hides the turnover field dynamically on the 50-employee threshold rather than presenting it and rejecting it later. The threshold itself is maintained configuration (UC-81).
- **B8 has no FTE figure** (project owner, 9 Sep 2026; task 36.9; standing rule `architecture.md` §12.5.6):
  - All eight elements are counts. FTE is one of the two bases `TypeOfNumberOfEmployees` admits in B1, which is why the workbook declares B8's tables *"linked from B1"*; UC-26's precondition names that link.
  - *Type of contract* and *Gender* are `[Always to be reported]`. *Country of employment* is `[If applicable]` behind a gating question ("does the undertaking operate in more than one country?") that carries no element, as B2's, B4's, B6's and B7's gates do.
  - Nothing gates step 3 and no rule is missing: the condition has no storable answer. A reporter employing in one country selects one, in six selects six.
  - This is the inverse of B6's divergence: there the platform gates a disclosure EFRAG marks `[Always to be reported]` (BR-APP-4); here it declines to gate one marked `[If applicable]`. Both follow from a gating question with no element behind it.
- **Related FRs:** FR-24, FR-28, FR-29
- **Related UCs:** UC-19, UC-81

### UC-27 — Complete B9 — Health and safety

- **Primary actor:** RC
- **Module:** Basic Module data entry
- **Preconditions:** An editable report session; B1's employee count recorded (UC-19), which is the accident rate's denominator — without it the rate has no value and the two counts stand alone.
- **Trigger:** The Contributor reaches the B9 step.
- **Main success scenario:**
  1. The Contributor reports the number of recordable work-related accidents and any work-related fatalities.
  2. The Contributor confirms or changes the number of hours a single full-time employee works in the period, which the system offers at the published default.
  3. **The system derives the accident rate** from the accident count, that figure and the B1 headcount, and shows it beside the values it came from rather than as a bare number.
- **Business rules:** Zero is an affirmative, reportable value and is captured distinctly from an unanswered field — *no fatalities* is the disclosure a reader most needs to tell from a fatalities field nobody filled in, and a derived rate of zero is an answer on the same grounds. The rate is `(accidents ÷ (hours per full-time employee × B1 headcount)) × 200 000`, which is EFRAG's own formula; the reporter cannot type it (FR-29).
- **The hours figure is its own step** (project owner, 9 Sep 2026, task 36.10): the template reports two figures and computes the accident rate, and EFRAG prints 2 000 while letting the undertaking change it, as it varies by country, sector, national rules or collective bargaining agreements. It carries no taxonomy element, so it is stored as a derivation input rather than as a disclosure (§7.3).
- **Related FRs:** FR-24, FR-30
- **Related UCs:** UC-29, UC-31

### UC-28 — Complete B10 — Remuneration, collective bargaining and training

- **Primary actor:** RC
- **Module:** Basic Module data entry
- **Preconditions:** An editable report session; B1's employee count recorded (UC-19), which is the collective-bargaining percentage's denominator and the 150-employee threshold's subject — without it the coverage figure has no value and the pay gap is not yet asked.
- **Trigger:** The Contributor reaches the B10 step.
- **Main success scenario:**
  1. The Contributor confirms all employees are paid at or above the applicable minimum wage. **The field arrives already answered *yes***, which is the value EFRAG's Digital Template prints in the cell.
  2. The Contributor reports how many employees a collective agreement covers, and the average annual training hours for each of the four genders B10 states separately; **the system derives the coverage percentage** against the B1 employee count.
  3. Where the B1 headcount reaches 150 or more, the Contributor additionally reports the average gross hourly pay of male and of female employees, and **the system derives the unadjusted gender pay gap** from them.
- **Business rules:** The gender pay gap is shown conditionally on the 150-employee threshold, maintained as configuration (UC-81) — **and so are the two pay figures it is derived from**, which are asked only to produce it. The pay gap is signed: a negative figure is women paid more on average, which is a reportable state rather than an error.
- **Coverage and pay gap are computed by the Digital Template 1.3.0** as `covered ÷ B1 headcount` and `(male pay − female pay) ÷ male pay` (project owner, 9 Sep 2026, task 36.11). None of the three inputs is a reportable element: the taxonomy carries the two percentages and neither pay figure nor the covered count, the same mechanism as B8 and B9 (task 36.10). Step 1's pre-answer follows EFRAG's `YES` at `D147`; the project owner chose to carry it, with the cost stated: a reporter who never opens B10 files a positive claim about legal compliance. `architecture.md` §12.5.6 holds both decisions.
- **Related FRs:** FR-24, FR-28, FR-29
- **Related UCs:** UC-19, UC-81

### UC-29 — Complete B11 — Corruption and bribery

- **Primary actor:** RC
- **Module:** Basic Module data entry
- **Preconditions:** An editable report session.
- **Trigger:** The Contributor reaches the B11 step.
- **Main success scenario:**
  1. The Contributor reports the number of convictions and the total value of fines for corruption and bribery during the reporting period. **The fine is stated in the filing's own currency**, which the report carries and the step shows beside the field.
- **Business rules:** As with B9, a nil return is an affirmative disclosure and is recorded as such — and B11 is the module where that matters most, its whole content being an absence: *no convictions and no fines* must reach a reader as something the undertaking stated, not as a module nobody opened.
- **The report carries one currency** (project owner, 9 Sep 2026, task 36.12). B11's fine is one of four monetary disclosures in the Basic module, with B1's `Assets` and `Turnover` and B2's financial investment, and XBRL admits no monetary fact without an ISO 4217 unit. EFRAG's template carries one currency for the whole workbook, so the platform does too: it is a property of the report, pinned like its template and taxonomy versions. `architecture.md` §12.5.6 records the decision and supersedes task 30.2's deferral of it.
- **Note on the gating question.** EFRAG's B11 block opens with *"has the undertaking incurred in convictions and fines in the reporting period?"*, which carries **no taxonomy element** — the sixth such gate, after B2's, B4's, B6's, B7's and B8's. This platform therefore does not gate on it, and the reason is stronger here than elsewhere: with FR-30's nil return, answering **0** says *none* affirmatively, where EFRAG's *No* leaves two empty cells that say nothing at all.
- **Related FRs:** FR-24, FR-30
- **Related UCs:** UC-27

### UC-192 — Add the Comprehensive Module to a report in progress

*Written 27 Oct 2026 by task 78.3, before it was built, under the standing rule `architecture.md` §12.5.6 records for module slices (task 36.8) and its task-182 report-authoring row (8); read against EFRAG's package, whose B1 states the basis for preparation as one of two options — *Option A (Basic Module only)* and *Option B (Basic Module and Comprehensive Module)* — under `BasisForPreparation`, the element D-A's scope flag is (`architecture.md` §12.5.6's task-91.2 row). The decisions are §12.5.6's task-182 report-authoring row (10), (11) and its task-78 row.*

- **Primary actor:** RC; the Organization Administrator too, who may write report content (`architecture.md` §12.5.6's task-182 report-authoring row (1)).
- **Module:** Comprehensive Module
- **Stakeholders and interests:** Contributor — extends a report already under way when a bank or a large customer asks for the Comprehensive Module, without re-entering anything; the counterparty — receives one report whose basis for preparation states what it covers; a future limited-assurance reviewer — needs every change of scope attributable.
- **Preconditions:** An editable report session (UC-18): the report's period is open and its entity is not archived. The report's scope is Basic.
- **Trigger:** The Contributor chooses to add the Comprehensive Module, from the report's module list.
- **Main success scenario:**
  1. The Contributor adds C1 … C9 to the report.
  2. The system sets the report's scope to Basic and Comprehensive, and with it B1's basis for preparation to Option B where B1 already holds an answer; where B1 has not been opened, its basis opens as Option B (FR-27).
  3. The system records the change with the acting user and the time (FR-54).
  4. The module list shows C1 … C9 after B1 … B11, and the Contributor arrives at C1. Every Basic answer stands as it was, and applicability is evaluated again from B1's answers rather than reset (FR-28).
- **Alternate flows:** 1a. **The Contributor removes the Comprehensive Module** from a Basic-and-Comprehensive report. The system names the C modules that hold answers and says they will be kept, hidden, not counted and not exported, and restored if the module is added again; the Contributor confirms. The system sets the scope to Basic and B1's basis to Option A where B1 holds one, records the change (FR-54), and returns the Contributor to the report's resume point. The C answers remain stored and untouched.
- **Exception flows:** Where the period is locked, the change is refused and the lock is named; reopening the period (UC-58) lifts it. Where the report's entity is archived, the change is refused and nothing restores it. A view-only member is not offered either action. A write to a C element, or a C step read, on a Basic report is refused rather than stored or served, so a C answer can only be given once the module is added.
- **Postconditions:** The report's scope and B1's basis for preparation agree. Its C answers are shown, counted and exported exactly while the scope is Basic and Comprehensive. Both changes are in the report's change trail.
- **Business rules:** Comprehensive is additive over Basic and never a second report (D-A). The basis for preparation is the scope and is not answered separately in B1, so the report cannot state two bases (`architecture.md` §12.5.6's task-78 row (1)). Lowering the scope never deletes an answer — the rule task 91.3 set for a field that stops applying. A report's last validation run is not moved by a change of scope; it is read as it was left until the next run (182/26), and an export runs validation first (FR-44). Gating the Comprehensive scope by plan is task 81.1's; until then, and with billing disabled, it is authorable (NFR-1).
- **Related FRs:** FR-177, FR-27, FR-28, FR-54
- **Related UCs:** UC-18, UC-19, UC-57, UC-58, UC-183 … UC-191

### UC-183 — Complete C1 — Strategy: business model and sustainability-related initiatives

*Written 27 Oct 2026 by task 79.1, before it was built, under the standing rule `architecture.md` §12.5.6 records for module slices (task 36.8) and its task-182 report-authoring row (8); read against EFRAG's package — the Digital Template 1.3.0's* General Information *sheet, rows 526 … 531, headed* C1 - Strategy: Business Model and Sustainability - Related Initiatives *[Always to be reported + If applicable], and the four C1 elements both registered taxonomies carry. The decisions are §12.5.6's task-79.1 row.*

- **Primary actor:** RC; the Organization Administrator too, who may write report content (`architecture.md` §12.5.6's task-182 report-authoring row (1)).
- **Module:** Comprehensive Module
- **Stakeholders and interests:** Contributor — describes the business once, in the company's own words; the counterparty that asked for the Comprehensive Module, a bank or a large customer — reads what the company sells, to whom and through whom, and where sustainability sits in its strategy; a future limited-assurance reviewer — reads each answer as it was written.
- **Preconditions:** An editable report session (UC-18) on a report whose scope is Basic and Comprehensive — chosen at creation (FR-177) or added since (UC-192).
- **Trigger:** The Contributor reaches the C1 step: on adding the Comprehensive Module (UC-192 step 4), or from the module list.
- **Main success scenario:**
  1. The Contributor describes the significant groups of products and/or services the undertaking offers (VSME ¶47(a)).
  2. The Contributor describes the significant markets it operates in — for example business-to-business, wholesale, retail, and the countries (¶47(b)).
  3. The Contributor describes its main business relationships, such as key suppliers, customers and distribution channels (¶47(c)).
  4. Where the strategy has key elements that relate to or affect sustainability issues, the Contributor describes them (¶47(d)).
  5. The system stores each answer as written, in the change trail (FR-54), and counts C1's progress over the four (FR-24).
- **Alternate flows:** 1a. **The Comprehensive Module was added after the report was created, and no Comprehensive answer exists yet.** C1 opens by saying when the module was added and that nothing answered in the Basic Module changed, and the module list says when on the Comprehensive group's head; both give way to C1's summary and the group's count once a Comprehensive answer exists (`architecture.md` §12.5.6's task-79.1 row (1)). 4a. **The strategy has no such elements.** The Contributor leaves ¶47(d) unanswered or declares it not available with a reason (UX-15). EFRAG's template asks a yes/no before ¶47(d) — *"Has the strategy key elements that relate to or affect sustainability issues?"* — which no element in either registered taxonomy carries: it is the template's scaffolding for the *If applicable* heading, answered by the export from whether ¶47(d) holds an answer (task 80.3), as B1's certification question and B2's practice question are (task 46).
- **Exception flows:** A Basic report has no C1 step: its address answers not found, and a write to a C1 element is refused (UC-192's exception flows). A read-only report shows C1's answers and takes none, and says why (UX-13).
- **Postconditions:** Each answer stored as written, attributed and timestamped; shown, counted and exported exactly while the report's scope is Basic and Comprehensive (UC-192).
- **Business rules:** C1 is narrative throughout — four text blocks, with no axis, no unit and no applicability rule naming them. It extends B2's ground rather than repeating it: B2 states the practices, policies and initiatives, C1 the business and the strategy they sit in, and nothing in C1 restates a B2 answer. No length is required of an answer; UX-19's soft target stays deferred (`architecture.md` §12.5.6's task-36.2 row). Every answer is printed as written.
- **Related FRs:** FR-177, FR-24, FR-27
- **Related UCs:** UC-18, UC-20, UC-192

### UC-184 — Complete C2 — Practices, policies and future initiatives for the transition

*Specified 28 Oct 2026, task 79.2, against EFRAG's package — the Digital Template 1.3.0's* General Information *sheet, rows 520 … 523, headed* C2 - Description of practices policies and future initiatives for transitioning towards a more sustainable economy *[If applicable linked with B2] and printed inside B2's block rather than beside C1 (rows 518 … 521 in 1.2.0, the same three), and the three C2 elements both registered taxonomies carry. What the build took is §12.5.6's task-79.2 row.*

- **Primary actor:** RC; the Organization Administrator too, who may write report content (`architecture.md` §12.5.6's task-182 report-authoring row (1)).
- **Module:** Comprehensive Module
- **Stakeholders and interests:** Contributor — describes the practices, policies and initiatives B2 named, once, without restating B2's answers; the counterparty that asked for the Comprehensive Module — reads what each covers, whether it reaches suppliers or clients, who answers for it and what it aims at; a future limited-assurance reviewer — reads each answer as it was written.
- **Preconditions:** An editable report session (UC-18) on a report whose scope is Basic and Comprehensive — chosen at creation (FR-177) or added since (UC-192).
- **Trigger:** The Contributor reaches the C2 step, from the module list or from C1.
- **Main success scenario:**
  1. The Contributor briefly describes the practices, policies and future initiatives for transitioning towards a more sustainable economy that B2 states, and mentions where one covers suppliers or clients (VSME ¶48).
  2. The Contributor names the most senior level among the undertaking's employees that is accountable for implementing the policies (¶49).
  3. The Contributor describes the targets related to those policies.
  4. The system stores each answer as written, in the change trail (FR-54), and counts C2's progress over the three (FR-24).
- **Alternate flows:** 1a. **B2 states no practice, policy or initiative.** The Contributor leaves step 1 unanswered or declares it not available with a reason (UX-15). EFRAG's template requires the description only after its own yes/no — *"Has the undertaking put in place specific practices policies and or future initiatives for transitioning towards a more sustainable economy?"* — which no element in either registered taxonomy carries, so nothing makes step 1 required (`architecture.md` §12.5.6's task-41 row (1) (ii)). 2a. **The undertaking has not determined who is accountable.** ¶49 asks it only where that has been determined; the Contributor leaves step 2 unanswered or declares it not available with a reason. 3a. **B2's target answer is not yes — a *no* or unanswered.** Step 3 is not asked: it is hidden, and appears once B2 says a target has been set, with a note naming the B2 answer that brought it (UX-27; `architecture.md` §12.5.6's task-80.1 row (2)). Where B2 says yes, a validation run requires its description (the seeded rule set's C2 rule, carried from the template's own status column by task 41) — and since that rule reads a B2 answer the C2 step does not present, the step shows its finding as the last run left it rather than live (`architecture.md` §12.5.6's task-42 row (1)).
- **Exception flows:** A Basic report has no C2 step: its address answers not found, and a write to a C2 element is refused (UC-192's exception flows). A read-only report shows C2's answers and takes none, and says why (UX-13).
- **Postconditions:** Each answer stored as written, attributed and timestamped; shown, counted and exported exactly while the report's scope is Basic and Comprehensive (UC-192).
- **Business rules:** C2 is narrative throughout — three text blocks, with no axis and no unit; one applicability rule names it, the target description applying only after B2's target answer is yes (`architecture.md` §12.5.6's task-80.1 row (2)). It extends B2 rather than repeating it: B2 states which sustainability issues a practice, policy or initiative addresses, whether one is publicly available and whether a target is set; C2 describes them, and nothing in C2 restates a B2 answer. The template prints C2 inside B2's block; the platform asks it as its own step among C1 … C9, and the Excel export writes it where the template does (task 80.3). The step presents the three in the taxonomy's presentation order — description, accountable level, target — where the template prints the target second. No length is required of an answer; UX-19's soft target stays deferred (`architecture.md` §12.5.6's task-36.2 row). Every answer is printed as written.
- **Related FRs:** FR-177, FR-24, FR-27, FR-40
- **Related UCs:** UC-18, UC-20, UC-192

### UC-185 — Complete C3 — GHG reduction targets and climate transition

*Specified 28 Oct 2026, task 79.3, against EFRAG's package — the Digital Template's* Environmental Disclosures *sheet, rows 16 … 62 in both 1.2.0 and 1.3.0: the targets beside B3's emissions (*C3 - GHG reduction targets (in tCO2e) [If applicable]*, a base-year and a target-year column beside B3's current period), the main actions (rows 49 … 52) and the transition plan for undertakings operating in high climate impact sectors (rows 55 … 62) — and the thirteen elements both registered taxonomies present in C3, eight of them B3's emissions on `ReportingScopesAxis`. The decisions are §12.5.6's task-79.3 row.*

- **Primary actor:** RC; the Organization Administrator too, who may write report content (`architecture.md` §12.5.6's task-182 report-authoring row (1)).
- **Module:** Comprehensive Module
- **Stakeholders and interests:** Contributor — states the target once, against the year it is measured from, without restating B3's figures; the counterparty that asked for the Comprehensive Module — reads how far the undertaking means to cut its emissions, by when, from what, and how far it has come; a future limited-assurance reviewer — retraces each figure to the year it states.
- **Preconditions:** An editable report session (UC-18) on a report whose scope is Basic and Comprehensive — chosen at creation (FR-177) or added since (UC-192).
- **Trigger:** The Contributor reaches the C3 step, from the module list or from C2.
- **Main success scenario:**
  1. The Contributor states the base year and the target year of the undertaking's GHG emission reduction targets (VSME ¶54(b), ¶54(a)), each a calendar year.
  2. For each emission B3 reports — gross Scope 1, gross location-based and market-based Scope 2, gross Scope 3 and the four totals — the Contributor states the figure at the base year and the figure the target sets for the target year, in tonnes of CO₂ equivalent. This year's figure is shown beside them as B3 holds it and is not answered here.
  3. The system works out the location-based Scope 1 and Scope 2 total at each year, as it does B3's (FR-29), and shows, for each emission, the reduction the target seeks from the base year (¶54(d)) and the change from the base year to this year's figure. Neither is stored.
  4. The Contributor lists the main actions the undertaking seeks to take to achieve its targets (¶54(e)).
  5. Where the undertaking operates in a high climate impact sector, the Contributor describes its transition plan for climate change mitigation and how it contributes to reducing GHG emissions, or, where none is adopted yet, gives the date by which one is foreseen (¶55, ¶56).
  6. The system stores each answer as written, in the change trail (FR-54), and counts C3's progress over the rows C3 asks, never over B3's (FR-24).
- **Alternate flows:** 1a. **The undertaking has set no GHG emission reduction target.** The Contributor leaves C3's targets unanswered or declares them not available with a reason (UX-15). EFRAG's template asks a yes/no first — *"Has the undertaking established GHG emission reduction targets?"* — which no element in either registered taxonomy carries, so nothing makes C3's targets, its years or its actions required (`architecture.md` §12.5.6's task-41 row (1) (ii)). 2a. **This year's figure is not answered yet.** The row says so, and the change from the base year is not shown; it is answered on B3, or by the carbon calculator (UC-33). 3a. **The base-year figure is zero or unanswered.** No reduction and no change are shown for that emission — a change from nothing has no size, as the template's own cell shows *-*. 5a. **No transition plan applies.** The two transition-plan fields are asked only where B1 names a NACE code in sections A … H or M of NACE Rev. 2.1, the template's own test; otherwise they are not shown, and where they appear a note names the B1 answer that brought them (UX-27; `architecture.md` §12.5.6's task-80.1 row (1)). EFRAG's *"Status of implementation of a transition plan"* is the template's own list, carried by no element, and the export answers it from which of the two fields holds an answer (task 80.3).
- **Exception flows:** A Basic report has no C3 step: its address answers not found, and a write at the base or target year of a B3 emission, like a write to a C3 element, is refused (UC-192's exception flows). A year that is not four digits is refused and kept aside, naming the field (task 218). A read-only report shows C3's answers and takes none, and says why (UX-13).
- **Postconditions:** Each answer stored as written, attributed and timestamped; the targets stored at their own years beside B3's figure, never over it; shown, counted and exported exactly while the report's scope is Basic and Comprehensive (UC-192). Every C3 field shows last year's answer beside it where a prior report exists, and an unchanged target is carried forward (UC-45, UC-46).
- **Business rules:** A year is a calendar year — four digits, never an instant (NFR-34). The base-year and target-year figures are the emissions B3 reports, at another year: one element, one unit, and the year is the row; this year's figure is B3's, answered there and shown here. EFRAG's Scope 3 categories are the template's working rows, and C3 asks total Scope 3 at each year as B3 asks it for this one. A target is stated as a figure, not a percentage: the percentage is worked out from the two figures, signed — a cut reads negative — as the template's own column computes it. No length is required of a narrative answer; UX-19's soft target stays deferred (`architecture.md` §12.5.6's task-36.2 row).
- **Related FRs:** FR-177, FR-24, FR-27, FR-29, FR-45, FR-46
- **Related UCs:** UC-18, UC-21, UC-33, UC-45, UC-46, UC-192

### UC-186 — Complete C4 — Climate risks

*Specified 29 Oct 2026, task 79.4, against EFRAG's package — the Digital Template's* Environmental Disclosures *sheet, rows 538 … 544 in both 1.2.0 and 1.3.0, headed* C4 - Climate risks *[If applicable], and the five C4 elements both registered taxonomies carry. What the build took is §12.5.6's task-79.4 row.*

- **Primary actor:** RC; the Organization Administrator too, who may write report content (`architecture.md` §12.5.6's task-182 report-authoring row (1)).
- **Module:** Comprehensive Module
- **Stakeholders and interests:** Contributor — says which climate hazards and transition events the undertaking faces and what it does about them, in its own words; the counterparty that asked for the Comprehensive Module — reads the exposure a loan or a contract carries, its horizon and how severe the undertaking judges it; a future limited-assurance reviewer — reads each answer as it was written.
- **Preconditions:** An editable report session (UC-18) on a report whose scope is Basic and Comprehensive — chosen at creation (FR-177) or added since (UC-192).
- **Trigger:** The Contributor reaches the C4 step, from the module list or from C3.
- **Main success scenario:**
  1. The Contributor describes the climate-related hazards and climate-related transition events the undertaking has identified (VSME ¶57(a)).
  2. The Contributor discloses how it has assessed the exposure and sensitivity of its assets, activities and value chain to them (¶57(b)).
  3. The Contributor states the time horizons of the hazards and transition events identified (¶57(c)).
  4. The Contributor answers whether the undertaking has undertaken climate change adaptation actions for any of them, yes or no (¶57(d)).
  5. Optionally, the Contributor describes the potential adverse effects of climate risks on its financial performance or business operations in the short, medium or long term, saying whether it assesses each as high, medium or low (¶58).
  6. The system stores each answer as written, in the change trail (FR-54), and counts C4's progress over the five (FR-24).
- **Alternate flows:** 1a. **The undertaking has identified no climate-related hazard or transition event.** The Contributor leaves C4 unanswered or declares its fields not available with a reason (UX-15). EFRAG's template asks a yes/no first — *"Has the undertaking identified climate-related hazards and climate-related transition events creating gross climate-related risks for the undertaking?"* — which no element in either registered taxonomy carries, so nothing makes ¶57's four required (`architecture.md` §12.5.6's task-41 row (1) (ii)); the export answers it from whether ¶57 holds an answer (task 80.3). 5a. **The Contributor gives no assessment of adverse effects.** ¶58 is a *may* in the standard and in the template, whose status column never flags it; it is left unanswered.
- **Exception flows:** A Basic report has no C4 step: its address answers not found, and a write to a C4 element is refused (UC-192's exception flows). A read-only report shows C4's answers and takes none, and says why (UX-13).
- **Postconditions:** Each answer stored as written, attributed and timestamped; shown, counted and exported exactly while the report's scope is Basic and Comprehensive (UC-192).
- **Business rules:** C4 is four text blocks and one yes/no, with no axis, no unit and no applicability rule naming them, presented in the taxonomy's order, which is the template's. High, medium or low is part of ¶58's narrative, not a choice the template or the taxonomy offers. No length is required of an answer; UX-19's soft target stays deferred (`architecture.md` §12.5.6's task-36.2 row). Every answer is printed as written.
- **Related FRs:** FR-177, FR-24, FR-27
- **Related UCs:** UC-18, UC-20, UC-192

### UC-187 — Complete C5 — Additional workforce characteristics

*Specified 29 Oct 2026, task 79.5, against EFRAG's package — the Digital Template's* Social Disclosures *sheet, rows 164 … 169 in both 1.2.0 and 1.3.0, headed* C5 - Additional (general) workforce characteristics *[May (optional)], and the three C5 elements both registered taxonomies carry. What the build took is §12.5.6's task-79.5 row.*

- **Primary actor:** RC; the Organization Administrator too, who may write report content (`architecture.md` §12.5.6's task-182 report-authoring row (1)).
- **Module:** Comprehensive Module
- **Stakeholders and interests:** Contributor — counts the people at management level once and is told the ratio, rather than working it out; the counterparty that asked for the Comprehensive Module — reads the balance of women and men in management and how much of the workforce sits outside the payroll B8 counts; a future limited-assurance reviewer — retraces the ratio to the two counts it is worked out from.
- **Preconditions:** An editable report session (UC-18) on a report whose scope is Basic and Comprehensive — chosen at creation (FR-177) or added since (UC-192).
- **Trigger:** The Contributor reaches the C5 step, from the module list or from C4.
- **Main success scenario:**
  1. The Contributor states the number of male and the number of female employees at management level.
  2. **The system works out the female-to-male ratio at management level** for the reporting period — the female count divided by the male count, as the template's cell computes it — and shows it beside the two counts, read-only (VSME ¶59; FR-29).
  3. The Contributor states the number of self-employed workers without personnel working exclusively for the undertaking, and the number of temporary workers provided by undertakings primarily engaged in employment activities (¶60).
  4. The system stores each answer as written, in the change trail (FR-54), and counts C5's progress over the three elements (FR-24).
- **Alternate flows:** 2a. **Either count is unanswered, or there are no male employees at management level.** No ratio is shown or stored — the template's cell shows *-* for the first and cannot divide for the second. 2b. **There are no female employees at management level.** The ratio is zero, a nil return (FR-30). 3a. **The undertaking engages none.** The Contributor answers 0, a nil return; an unanswered count is not a zero.
- **Exception flows:** A Basic report has no C5 step: its address answers not found, and a write to a C5 element or to one of the two management counts is refused (UC-192's exception flows). A count that is not a number is refused at the field and kept (task 218). A read-only report shows C5's answers and takes none, and says why (UX-13).
- **Postconditions:** The two counts stored as derivation inputs and the ratio as a derived figure (§7.3), the other two as answers, each attributed and timestamped; shown, counted and exported exactly while the report's scope is Basic and Comprehensive (UC-192).
- **Business rules:** The management-level counts are no taxonomy element; they are the template's own working rows, held as derivation inputs exactly as B8's and B10's are (`architecture.md` §12.5.6's task-36.10 and task-36.11 rows). The ratio is rounded to two places for display, EFRAG's cell format, and stored exact. C5 extends B8 with three further figures and no breakdown — the template draws none — so it is presented as B8 is, labelled fields in a flat list (the task-36.9 row). The whole of C5 is a *may* in the template's heading, and its status column flags nothing unanswered.
- **Related FRs:** FR-177, FR-24, FR-27, FR-29, FR-30
- **Related UCs:** UC-18, UC-26, UC-192

### UC-188 — Complete C6 — Human rights policies and processes

*Specified 29 Oct 2026, task 79.6, against EFRAG's package — the Digital Template's* Social Disclosures *sheet, rows 171 … 181 in both 1.2.0 and 1.3.0, headed* C6 - Additional own workforce information - Human rights policies and processes *[Always to be reported], and the four C6 elements both registered taxonomies carry. What the build took is §12.5.6's task-79.6 row.*

- **Primary actor:** RC; the Organization Administrator too, who may write report content (`architecture.md` §12.5.6's task-182 report-authoring row (1)).
- **Module:** Comprehensive Module
- **Stakeholders and interests:** Contributor — says whether a code of conduct or human rights policy covers the undertaking's own workforce, what it covers, and whether workers can raise a complaint; the counterparty that asked for the Comprehensive Module — reads the policies its own supply-chain due diligence asks about; a future limited-assurance reviewer — reads each answer as it was given.
- **Preconditions:** An editable report session (UC-18) on a report whose scope is Basic and Comprehensive — chosen at creation (FR-177) or added since (UC-192).
- **Trigger:** The Contributor reaches the C6 step, from the module list or from C5.
- **Main success scenario:**
  1. The Contributor answers whether the undertaking has a code of conduct or human rights policy for its own workforce, yes or no (VSME ¶61(a)).
  2. Where it has, the Contributor chooses what it covers among child labour, forced labour, human trafficking, discrimination, accident prevention and other content, any number of them (¶61(b)).
  3. Where other content is chosen, the Contributor specifies it.
  4. The Contributor answers whether the undertaking has a complaint-handling mechanism for its own workforce, yes or no (¶61(c)).
  5. The system stores each answer as given, in the change trail (FR-54), and counts C6's progress over the four (FR-24).
- **Alternate flows:** 1a. **The undertaking has no such code or policy.** The Contributor answers no, and steps 2 and 3 are not required: a validation run asks what the policy covers only where step 1 is yes, and the specification only where other content is chosen (the seeded rule set's C6 rules, carried from the template's status column by task 41). The content choice is hidden until step 1 is yes, an unanswered step 1 hiding it as a *no* does, and the specification is hidden until other content is chosen (`architecture.md` §12.5.6's task-80.1 row (2)); a field that is shown has its finding live on the step (task-42 row (1)).
- **Exception flows:** A Basic report has no C6 step: its address answers not found, and a write to a C6 element is refused (UC-192's exception flows). A read-only report shows C6's answers and takes none, and says why (UX-13).
- **Postconditions:** Each answer stored as given, attributed and timestamped; shown, counted and exported exactly while the report's scope is Basic and Comprehensive (UC-192).
- **Business rules:** C6 is two yes/no answers, one choice of several and one text, with no axis and no unit, in the taxonomy's order. EFRAG's template draws the choice as six checkboxes that ship unticked; an unticked set is no answer, so nothing is pre-answered (the task-79.6 row). C6 is *always to be reported* in the template; its two yes/no answers are required by a validation run on a Basic-and-Comprehensive report.
- **Related FRs:** FR-177, FR-24, FR-27, FR-40
- **Related UCs:** UC-18, UC-192

### UC-189 — Complete C7 — Severe negative human rights incidents

*Specified 29 Oct 2026, task 79.7, against EFRAG's package — the Digital Template's* Social Disclosures *sheet, rows 183 … 194 in both 1.2.0 and 1.3.0, headed* C7 - Severe negative human rights incidents *[Always to be reported], and the six C7 elements both registered taxonomies carry. The decision is §12.5.6's task-79.7 row.*

- **Primary actor:** RC; the Organization Administrator too, who may write report content (`architecture.md` §12.5.6's task-182 report-authoring row (1)).
- **Module:** Comprehensive Module
- **Stakeholders and interests:** Contributor — states that there were no confirmed incidents, or what there were and what was done, without having to answer questions that only follow an incident; the counterparty that asked for the Comprehensive Module — reads *no confirmed incidents* as something the undertaking stated, never as a module nobody opened; a future limited-assurance reviewer — reads each answer as it was given.
- **Preconditions:** An editable report session (UC-18) on a report whose scope is Basic and Comprehensive — chosen at creation (FR-177) or added since (UC-192).
- **Trigger:** The Contributor reaches the C7 step, from the module list or from C6.
- **Main success scenario:**
  1. The Contributor answers whether the undertaking has confirmed incidents in its own workforce, yes or no (VSME ¶62).
  2. Where it has, the Contributor chooses which human rights the incidents relate to among child labour, forced labour, human trafficking, discrimination and other, any number of them, and specifies any other (¶62(a)).
  3. Where it has, the Contributor describes the actions taken to address them (¶62(b)).
  4. The Contributor answers whether the undertaking is aware of any confirmed incidents involving workers in the value chain, affected communities, consumers and end-users, yes or no, and where it is, specifies them (¶62(c)).
  5. The system stores each answer as given, in the change trail (FR-54), and counts C7's progress (FR-24).
- **Alternate flows:** 1a. **The nil return.** The Contributor answers no at step 1 and no at step 4. Each *no* is a stored answer, distinguishable from a question left unanswered, and nothing else is required: a validation run asks the rights and their specification only where step 1 is yes and the value chain's specification only where step 4 is yes (the seeded rule set's C7 rules, carried from the template's status column by task 41). So a run finds C7 complete on the two answers, which is the distinction FR-30 draws for B11's nil return carried to a yes/no — *no confirmed incidents* reaches the reader as a statement. The follow-on fields — the rights, their *other* specification and the actions taken after step 1, the value chain's specification after step 4 — are hidden until their question is answered yes, an unanswered question hiding them as a *no* does (`architecture.md` §12.5.6's task-80.1 row (2)); a field that is shown has its finding live on the step (task-42 row (1)).
- **Exception flows:** A Basic report has no C7 step: its address answers not found, and a write to a C7 element is refused (UC-192's exception flows). A right the template's C7 does not offer — accident prevention, which C6's list carries — is refused and kept aside, naming the field (task 218). A read-only report shows C7's answers and takes none, and says why (UX-13).
- **Postconditions:** Each answer stored as given, attributed and timestamped; shown, counted and exported exactly while the report's scope is Basic and Comprehensive (UC-192).
- **Business rules:** C7 offers the five rights EFRAG's template lists for an incident. The taxonomy draws C7's rights from the same domain as C6's code-of-conduct content, which carries a sixth, accident prevention; which members an element offers is configuration (`architecture.md` §12.5.6's task-79.7 row). Steps 1 and 4 are required by a validation run on a Basic-and-Comprehensive report — C7 is *always to be reported* in the template. Step 3 is never flagged unanswered, as the template's status column never flags it.
- **Related FRs:** FR-177, FR-24, FR-27, FR-30, FR-40
- **Related UCs:** UC-18, UC-29, UC-192

### UC-190 — Complete C8 — Revenues from certain sectors and benchmark exclusion

*Specified 29 Oct 2026, task 79.8, against EFRAG's package — the Digital Template's* Governance Disclosures *sheet, rows 9 … 27 in both 1.2.0 and 1.3.0: the revenues (*C8 - Revenues from certain activities [If applicable]*, rows 9 … 18) and the exclusion (*C8 - Exclusion from EU reference benchmarks [Always to be reported]*, rows 20 … 27) — and the eight C8 elements both registered taxonomies carry. The decisions are §12.5.6's task-79.8 row.*

- **Primary actor:** RC; the Organization Administrator too, who may write report content (`architecture.md` §12.5.6's task-182 report-authoring row (1)).
- **Module:** Comprehensive Module
- **Stakeholders and interests:** Contributor — answers four questions about where its revenue comes from rather than a question about EU benchmark regulation it cannot be expected to know; the counterparty that asked for the Comprehensive Module, a bank above all — reads the sector exposure its own benchmark screening asks about; a future limited-assurance reviewer — retraces the exclusion to the four answers it is worked out from, and the fossil-fuel total to its three parts.
- **Preconditions:** An editable report session (UC-18) on a report whose scope is Basic and Comprehensive — chosen at creation (FR-177) or added since (UC-192).
- **Trigger:** The Contributor reaches the C8 step, from the module list or from C7.
- **Main success scenario:**
  1. The Contributor states the revenue derived from controversial weapons, from the cultivation and production of tobacco, from coal, from oil, from gas and from chemicals production, each in the report's currency, which the step shows beside the field (VSME ¶63(a) … (d); task 36.12).
  2. **The system works out the total revenue from the fossil fuel sector**, coal plus oil plus gas, and shows it read-only (¶63(c); FR-29).
  3. The Contributor answers four questions, each yes or no: whether 1 % or more of revenue comes from the exploration, mining, extraction, distribution or refining of hard coal and lignite; 10 % or more from the exploration, extraction, distribution or refining of oil fuels; 50 % or more from the exploration, extraction, manufacturing or distribution of gaseous fuels; and 50 % or more from electricity generation with a GHG intensity above 100 g CO₂e/kWh (¶64).
  4. **The system works out whether the undertaking is excluded from EU reference benchmarks aligned with the Paris Agreement** — yes as soon as one of the four is yes, no once all four are no — and shows it read-only (¶64; FR-29).
  5. The system stores each answer as given, in the change trail (FR-54), and counts C8's progress over the eight elements (FR-24).
- **Alternate flows:** 1a. **The undertaking derives no revenue from these activities.** The Contributor answers 0 for each, a nil return (FR-30), or leaves them unanswered. EFRAG's template asks a yes/no first — *"Is the undertaking deriving revenues from one of the activities listed below?"* — which no element in either registered taxonomy carries, so nothing makes the six required (`architecture.md` §12.5.6's task-41 row (1) (ii)). 2a. **Coal, oil or gas is unanswered.** No total is shown or stored: a revenue nobody answered is not a revenue of zero, as for B3's total (FR-30). 4a. **Some of the four are unanswered and none is yes.** No exclusion is shown or stored, and a validation run flags it missing.
- **Exception flows:** A Basic report has no C8 step: its address answers not found, and a write to a C8 element or to one of the four questions is refused (UC-192's exception flows). A typed total or exclusion is refused, being the system's to work out (FR-29). A revenue that is not a number, or an answer to the four that is not yes or no, is refused and kept aside, naming the field (task 218). A read-only report shows C8's answers and takes none, and says why (UX-13).
- **Postconditions:** The revenues stored as answers, the total and the exclusion as derived figures, and the four answers as derivation inputs (§7.3), each attributed and timestamped; shown, counted and exported exactly while the report's scope is Basic and Comprehensive (UC-192).
- **Business rules:** The exclusion is EFRAG's to compute from the four thresholds, which carry no taxonomy element, so they are held as derivation inputs as B8's and B10's working rows are (`architecture.md` §12.5.6's task-36.10 and task-79.8 rows). EFRAG's template adds a fifth box, *None of the above*; four answers of no say the same, so it is not asked. The step presents C8 in the standard's presentation order — weapons, tobacco, the fossil-fuel total with coal, oil and gas beneath it, chemicals, then the exclusion — where the template prints the total below its parts (`architecture.md` §12.5.6's task-79.6 row (4)); the four questions follow the fields, as every derivation input does. A validation run holds the six revenues' sum to no more than B1's turnover (the seeded rule set's C8 rule, from the template's status column).
- **Related FRs:** FR-177, FR-24, FR-27, FR-29, FR-30, FR-40
- **Related UCs:** UC-18, UC-19, UC-192

### UC-191 — Complete C9 — Gender diversity ratio in the governance body

*Specified 29 Oct 2026, task 79.9, against EFRAG's package — the Digital Template's* Governance Disclosures *sheet, rows 29 … 33 in both 1.2.0 and 1.3.0, headed* C9 - Gender diversity ratio in the governance body *[If applicable], and the one C9 element both registered taxonomies carry. The decision is §12.5.6's task-79.9 row.*

- **Primary actor:** RC; the Organization Administrator too, who may write report content (`architecture.md` §12.5.6's task-182 report-authoring row (1)).
- **Module:** Comprehensive Module
- **Stakeholders and interests:** Contributor — counts the members of the governance body once and is told the ratio; the counterparty that asked for the Comprehensive Module — reads the gender balance of the body that governs the undertaking, as every VSME report computes it; a future limited-assurance reviewer — retraces the ratio to the two counts beside it.
- **Preconditions:** An editable report session (UC-18) on a report whose scope is Basic and Comprehensive — chosen at creation (FR-177) or added since (UC-192).
- **Trigger:** The Contributor reaches the C9 step, from the module list or from C8.
- **Main success scenario:**
  1. The Contributor states the number of female and the number of male members of the governance body at the end of the reporting period.
  2. **The system works out the gender diversity ratio in the governance body** — the female count divided by the male count — and shows it beside the two counts, read-only (VSME ¶65; FR-29).
  3. The system stores each count as written, in the change trail (FR-54), and counts C9's progress over its one element (FR-24).
- **Alternate flows:** 1a. **The undertaking has no governance body.** The Contributor leaves C9 unanswered or declares it not available with a reason (UX-15). EFRAG's template asks a yes/no first — *"Does the undertaking have a governance body in place?"* — which no element in either registered taxonomy carries, so nothing makes C9 required (`architecture.md` §12.5.6's task-41 row (1) (ii)). 2a. **Either count is unanswered.** No ratio is shown or stored, as the template's cell shows *-*. 2b. **Either count is zero.** The ratio is zero, as the template's cell computes it — so a body of women alone, like a body of men alone, reads 0 (`architecture.md` §12.5.6's task-79.9 row).
- **Exception flows:** A Basic report has no C9 step: its address answers not found, and a write to one of the two counts is refused (UC-192's exception flows). A count that is not a number is refused at the field and kept (task 218). A read-only report shows C9's answer and takes none, and says why (UX-13).
- **Postconditions:** The two counts stored as derivation inputs and the ratio as a derived figure (§7.3), attributed and timestamped; shown, counted and exported exactly while the report's scope is Basic and Comprehensive (UC-192).
- **Business rules:** The board counts are no taxonomy element; they are the template's own working rows, held as derivation inputs (`architecture.md` §12.5.6's task-36.10 row). The ratio is a figure at the end of the reporting period, the element's instant period type, rounded to two places for display, EFRAG's cell format, and stored exact. The derivation is visible beside its inputs rather than asserted, as B9's accident rate is.
- **Related FRs:** FR-177, FR-24, FR-27, FR-29, FR-30
- **Related UCs:** UC-18, UC-27, UC-192

### UC-30 — Declare a section omitted as classified or sensitive information

- **Primary actor:** RC
- **Module:** Basic Module data entry
- **Stakeholders and interests:** Contributor — needs the standard's own legitimate way to withhold a disclosure; report reader — should see a stated omission rather than an unexplained gap, and should be able to trust the ground it is stated on.
- **Preconditions:** An editable report session, and a disclosure section whose content the Contributor deems classified or sensitive.
- **Trigger:** The Contributor withholds a section rather than leaving it empty.
- **Main success scenario:**
  1. The Contributor selects the section among B1's omitted disclosures, which is where the standard requires the omission to be stated (¶24(b)).
  2. The interface says, at the point of entry, that this is a statement a third party reads in the export.
  3. The section's module shows a distinct third state in the module list — neither complete nor incomplete — and stops counting as outstanding.
  4. The declaration is carried into both exports, natively in the Excel template.
- **Business rules:** The declaration satisfies validation rather than suppressing it, and is discounted in the completion rollup (UC-38). It is reversible: deselecting the section restores it. **A module reads as omitted when its own member is selected or when every one of its sections is** — EFRAG's template derives the module checkbox the same way, and the divergence is recorded in `architecture.md` §12.5.6.
- **Renamed and amended 9 Sep 2026 (project owner, task 36.13), against the VSME standard text.** The only ground for omission is classified or sensitive information (¶19). *Not material* and *not applicable* are not grounds: ¶21 requires B1–B11 to be reported, and ¶13's *if applicable* principle is instruction-driven and needs no explanation. No rationale is recorded, since ¶24(b) asks only *which* disclosure was omitted. The mechanism is the ordinary B1 choice field `ListOfOmittedDisclosuresDeemedToBeClassifiedOrSensitiveInformation`, over a 51-section domain, with UX-29 and UX-30 on top of it. There is no separate store: `§7.1`'s `core.section_declaration` is withdrawn.
- **Related FRs:** FR-31
- **Related UCs:** UC-22, UC-24, UC-31, UC-38, UC-42, UC-43

### UC-31 — Declare an individual field not available, with reason

- **Primary actor:** RC
- **Module:** Basic Module data entry
- **Preconditions:** An editable report session on a field whose data is not held.
- **Trigger:** The Contributor cannot supply a specific field value.
- **Main success scenario:**
  1. The Contributor marks the field as not currently available.
  2. The Contributor states why — typically that data collection for that metric is not yet established.
- **Business rules:** A distinct terminal state from `MISSING VALUE` (D-4), mirroring the disclosure practice observed across every reference report in this project.
- **Related FRs:** FR-32
- **Related UCs:** UC-30, UC-37

### UC-32 — Enter energy and fuel consumption data

- **Primary actor:** RC
- **Module:** Carbon calculator
- **Stakeholders and interests:** Contributor — enters data from their own invoices; a future assurance reviewer — must be able to retrace the calculation.
- **Preconditions:** An editable report session; sites defined on the entity (UC-52).
- **Trigger:** The Contributor begins the carbon calculation.
- **Main success scenario:**
  1. The Contributor records consumption by energy source (electricity, natural gas, diesel, heating fuel and so on) and by site, in the units their own invoices use.
  2. The system stores the raw inputs permanently alongside the derived figures.
- **Postconditions:** Raw inputs are retained for retracing.
- **Related FRs:** FR-33
- **Related UCs:** UC-33, UC-52

### UC-33 — Calculate Scope 1 and location-based Scope 2 emissions

- **Primary actor:** RC
- **Module:** Carbon calculator
- **Stakeholders and interests:** Contributor — wants B3 populated; Platform Administrator — maintains the factor set (UC-80).
- **Preconditions:** Consumption data entered (UC-32); an emission factor set is active (UC-80).
- **Trigger:** The Contributor runs the calculation.
- **Main success scenario:**
  1. The system converts entered consumption to MWh.
  2. The system applies the versioned emission factor set maintained by the Platform Administrator (UC-80).
  3. The system computes Scope 1, location-based Scope 2 and GHG intensity in tCO₂e.
  4. The system writes the results into the B3 fields.
  5. The system stores the factor-set version used with the result.
- **Business rules:** The factor-set version is stored with the result so a later factor update does not silently restate a filed report.
- **Related FRs:** FR-34, FR-35
- **Related UCs:** UC-21, UC-32, UC-34, UC-80, UC-171

### UC-34 — Review, annotate or override calculated emissions

- **Primary actor:** RC
- **Module:** Carbon calculator
- **Preconditions:** A computed emissions result exists (UC-33).
- **Trigger:** The Contributor inspects the computed result.
- **Main success scenario:**
  1. The Contributor inspects the computed result.
  2. The Contributor adds an explanatory note, or replaces the computed value with an externally calculated figure.
- **Business rules:** Any override is flagged, attributed, and retains the superseded computed value, so the report never presents an unexplained substitution.
- **Related FRs:** FR-36
- **Related UCs:** UC-33, UC-47

### UC-215 — Import energy and fuel consumption from a spreadsheet

- **Primary actor:** RC
- **Module:** Carbon calculator
- **Stakeholders and interests:** Contributor — already keeps their bills in a spreadsheet, or receives one from their accountant, and wants the lines without typing each again; a future assurance reviewer — needs every imported line to be retained and retraceable exactly as a typed one is.
- **Preconditions:** An editable report session; a factor set serves the reporting period (UC-80); the report's B1 holds at least one site (UC-52) — the conditions under which a line can be entered at all (UC-32).
- **Trigger:** The Contributor chooses to import consumption from a spreadsheet.
- **Main success scenario:**
  1. The Contributor chooses an `.xlsx` or `.csv` file, and the sheet where an `.xlsx` holds several.
  2. The system reads the file's first row as its column names and proposes which column holds the source, the figure, the unit, the site — asked only where the report holds more than one — and the description. The Contributor confirms or changes each.
  3. The system lists each distinct value found in the source, unit and site columns, proposing the calculator's option where the value reads as one. The Contributor matches each value once.
  4. The system lists every row it could not read, by its row number in the file and what is wrong with it, beside the number of lines it will add.
  5. The Contributor imports the readable rows.
  6. Each readable row becomes a new line, at its site, in the unit of the file, holding one figure for the period. The lines are on screen at once and saved as any typed line is (UC-35).
- **Alternate flows:** The Contributor cancels at any step and nothing is added. Offline, the lines are added and queued, and sent when the connection returns (UC-35).
- **Exception flows:** A file that is neither `.xlsx` nor `.csv`, is larger than 1 MB, holds more than 500 rows below its first, cannot be read, or holds no rows is refused whole with its reason. Where no row can be read there is nothing to import, and step 4 says why for each.
- **Postconditions:** The imported lines stand in the calculator exactly as typed ones do, retained as UC-32's inputs are; the lines already there are unchanged. Nothing about the import itself is stored.
- **Business rules:** One row is one line with one figure for the period, so twelve monthly bills are twelve lines; the monthly form is entered on screen, not imported. A row with no figure is reported rather than imported, because why a figure is missing is the Contributor's to write. An import only adds: importing a file twice enters its lines twice. A row whose source, unit or site the calculator would refuse is reported and never entered. The import is the Contributor's own act on a file they choose, not the automated ingestion from energy providers and accounting software deferred in section 7. Decided 7 Oct 2026 (project owner, task 204; `architecture.md` §12.5.6's task-204 row).
- **Related FRs:** FR-211, FR-33, FR-38
- **Related UCs:** UC-32, UC-33, UC-35

### UC-35 — Autosave in-progress report data

- **Primary actor:** RC
- **Module:** Draft management
- **Preconditions:** An editable report session.
- **Trigger:** A field change, on blur or step change.
- **Main success scenario:**
  1. The system persists each field change automatically, without an explicit save action.
- **Exception flows:** If the network is unavailable the change is queued locally and retried, and the Contributor is warned while anything remains unsynced.
- **Related FRs:** FR-37, FR-38
- **Related UCs:** UC-06, UC-07, UC-36

### UC-36 — Resume an in-progress report draft

- **Primary actor:** RC
- **Module:** Draft management
- **Preconditions:** A draft exists for the entity/period.
- **Trigger:** The Contributor returns to a report.
- **Main success scenario:**
  1. The Contributor is restored to their previous state — field values, wizard position, validation flags intact.
  2. Restoration is independent of the device or session that ended.
- **Business rules:** Reporting for an SME is intermittent work spread over weeks, so lossless resumption is a core requirement rather than a convenience.
- **Related FRs:** FR-39
- **Related UCs:** UC-18, UC-35

### UC-37 — View field-level validation state

- **Primary actor:** RC
- **Module:** Validation
- **Preconditions:** A report session; validation rule definitions are in force (UC-82).
- **Trigger:** The Contributor views or edits a field.
- **Main success scenario:**
  1. For any individual field the Contributor sees its state among `OK`, `MISSING VALUE`, `VALUE INCONSISTENCY`, `ERROR` and `INVALID URL`, plus the declared-not-available state from UC-31.
  2. State is shown inline at the point of entry, not only in a separate report.
- **Related FRs:** FR-40
- **Related UCs:** UC-31, UC-38, UC-39, UC-82

### UC-38 — View section- and report-level completion status

- **Primary actor:** RC
- **Module:** Validation
- **Preconditions:** A report session.
- **Trigger:** The Contributor checks readiness, typically before export.
- **Main success scenario:**
  1. The Contributor sees validation states rolled up per module and across the whole report.
  2. The rollup gives a single readiness signal before export. *(Amended 5 Oct 2026, project owner, task 182, 182/18: the signal is the rollup's derived status, with counts per module and for the report, never a percentage.)*
- **Business rules:** The rollup accounts for sections declared omitted as classified or sensitive (UC-30) so a legitimate omission does not depress the completion figure. The rollup also supplies the named outstanding items used by UC-169.
- **Related FRs:** FR-41
- **Related UCs:** UC-30, UC-37, UC-67, UC-169

### UC-39 — Navigate from a validation finding to the affected field

- **Primary actor:** RC
- **Module:** Validation
- **Preconditions:** At least one validation finding exists.
- **Trigger:** The Contributor selects a finding.
- **Main success scenario:**
  1. The Contributor selects a finding.
  2. The system takes the Contributor directly to the field that produced it, focused, with the rule explanation shown.
- **Business rules:** This keeps a long report navigable without hunting through eleven modules.
- **Related FRs:** FR-42
- **Related UCs:** UC-37, UC-38

### UC-40 — Re-run validation after corrections

- **Primary actor:** RC
- **Module:** Validation
- **Preconditions:** A report session.
- **Trigger:** The Contributor re-evaluates the report after making changes.
- **Main success scenario:**
  1. The Contributor re-runs validation.
  2. The system returns updated states.
- **Business rules:** Validation is idempotent and can be run at any completeness level, so it functions as a working tool during drafting rather than only as a pre-export gate.
- **Related FRs:** FR-43
- **Related UCs:** UC-37, UC-38

### UC-41 — Preview the assembled report before export

- **Primary actor:** RC
- **Module:** Export
- **Preconditions:** A report session.
- **Trigger:** The Contributor requests a preview.
- **Main success scenario:**
  1. The Contributor views the fully assembled report — narrative, indicator tables, comparatives — as it will appear when exported, without generating a file.
- **Business rules:** This catches presentation problems, such as a narrative reading oddly next to its figure, before anything leaves the platform.
- **Related FRs:** FR-48
- **Related UCs:** UC-42, UC-45

### UC-42 — Export the report as PDF

- **Primary actor:** RC
- **Module:** Export
- **Stakeholders and interests:** Contributor — needs a publication-ready document; platform operator — counts the export event for adoption metrics (UC-83).
- **Preconditions:** A report session; an export language selected (UC-48).
- **Trigger:** The Contributor requests a PDF export.
- **Main success scenario:**
  1. The system renders a formatted, publication-ready PDF from stored data in the Contributor's selected language.
  2. The export event is recorded for the adoption metrics.
- **Alternate flows:** Export is permitted with unresolved findings, but the Contributor is warned first and any gaps appear visibly marked rather than silently omitted. *(Amended 5 Oct 2026, project owner, task 182, 182/20: the api also requires the acknowledgement the warning collects.)*
- **Postconditions:** The export is retrievable from export history (UC-44).
- **Related FRs:** FR-44, FR-49
- **Related UCs:** UC-41, UC-44, UC-48, UC-83, UC-152

### UC-43 — Export into the EFRAG Excel Digital Template

- **Primary actor:** RC
- **Module:** Export
- **Preconditions:** A report session; a template version pinned to the report (UC-56, UC-75).
- **Trigger:** The Contributor requests an Excel Digital Template export.
- **Main success scenario:**
  1. The system writes stored values into the named ranges of the official EFRAG Digital Template at the version pinned to the report.
  2. The template's own dropdowns and consistency-check formulas are preserved.
- **Alternate flows:** Where the report is pinned to a superseded version, the Contributor is shown a notice that the platform runs migrations and that organizations are told when (a migration is the Platform Administrator's act, UC-78), and the export against the original version is offered now, with an explicit notice (project owner, task 182, 182/35, 5 Oct 2026).
- **Related FRs:** FR-50, FR-51
- **Related UCs:** UC-44, UC-56, UC-75, UC-77, UC-78

### UC-44 — View and re-download previous exports

- **Primary actor:** RC
- **Module:** Export
- **Preconditions:** At least one export has been generated.
- **Trigger:** The Contributor opens export history.
- **Main success scenario:**
  1. The Contributor sees the history of exports generated for a report — format, language, taxonomy version, timestamp, generating user.
  2. The Contributor re-downloads any of them.
- **Business rules:** A filed or circulated PDF must remain retrievable in exactly the form it was distributed, even after the underlying data has moved on.
- **Related FRs:** FR-53
- **Related UCs:** UC-42, UC-43, UC-142

### UC-45 — View prior-period values alongside current fields

- **Primary actor:** RC
- **Module:** Comparative periods
- **Preconditions:** A prior reporting period exists for the same entity and is linked (UC-56).
- **Trigger:** The Contributor edits a field for which a prior-period value exists.
- **Main success scenario:**
  1. The Contributor sees last year's value next to this year's input.
- **Business rules:** Comparative data is mandatory from a company's second reporting year, and showing it at the point of entry is what makes an implausible year-over-year movement visible while it can still be checked. Comparatives are MVP for storage and inline display; the standalone year-over-year dashboard is Phase 2 (D-3).
- **Related FRs:** FR-45, FR-46
- **Related UCs:** UC-46, UC-56

### UC-46 — Carry a prior-period value forward

- **Primary actor:** RC
- **Module:** Comparative periods
- **Preconditions:** A linked prior period with a value for the field.
- **Trigger:** The Contributor judges that a value has not changed.
- **Main success scenario:**
  1. The Contributor copies the prior-year value into the current period — for fields that genuinely have not changed, such as a policy statement or site list.
  2. The system marks the value as carried forward.
- **Business rules:** Carried-forward values are marked as such so they can be reviewed rather than accumulating unnoticed across years. *(Amended 5 Oct 2026, project owner, task 182, 182/29: the mark is cleared by editing the value or by an explicit per-field confirmation.)* The action is offered on an **empty** field only: this use case's trigger is *the Contributor judges that a value has not changed*, and overwriting an answer already given is a different act.
- **Note on VSME's own mechanism, added 9 Sep 2026 (task 36.14).** The standard does not carry a value forward — it lets an undertaking **not repeat** it: B1 holds *"report contains disclosures from the previous reporting period that remain unchanged"*, the list of which sections, and a **link to the previous report** where a reader finds them. All three are ordinary B1 fields and already ship. The two are not alternatives: carrying forward produces a value that is *this year's disclosure*, which is what a standalone report needs and what UC-45's plausibility check compares against, while the standard's is a filing statement that spares repeating an unchanged narrative. The `carried_forward` mark is this platform's and is not exported — VSME has no element for it, and FR-47's purpose is review rather than disclosure.
- **Related FRs:** FR-47
- **Related UCs:** UC-20, UC-45

### UC-47 — View the change history of a report

- **Primary actor:** RC
- **Module:** Traceability
- **Stakeholders and interests:** Contributor — needs to see what changed; a future limited-assurance reviewer — requires exactly this trail.
- **Preconditions:** A report exists with recorded changes.
- **Trigger:** The Contributor opens the change history.
- **Main success scenario:**
  1. The Contributor sees, per field, who changed a value, when, and what the previous value was.
- **Business rules:** This exists at MVP because retrofitting attribution later is not possible. Historical attribution survives removal of a user's access (UC-63).
- **Related FRs:** FR-54, FR-55
- **Related UCs:** UC-34, UC-58, UC-63

### UC-48 — Select the language of an exported report

- **Primary actor:** RC
- **Module:** Traceability *(as grouped in the source register)*
- **Preconditions:** More than one locale is published (UC-72, UC-73).
- **Trigger:** The Contributor generates an export.
- **Main success scenario:**
  1. Independently of their interface language, the Contributor chooses the language of labels and help text in the generated export.
- **Business rules:** A Moldovan SME frequently works in Romanian but must deliver an English report to a foreign buyer or bank, so the two settings are deliberately decoupled.
- **Related FRs:** FR-52
- **Related UCs:** UC-14, UC-42, UC-43

### UC-49 — Create an organization

- **Primary actor:** OA (Organization Administrator)
- **Module:** Organization profile
- **Stakeholders and interests:** Founding user — becomes the administrator; platform — needs the generic org-relationship model in place from day one.
- **Preconditions:** The user's account is verified (UC-03).
- **Trigger:** A verified user creates an organization.
- **Main success scenario:**
  1. The user creates the organization record — legal name, country, contact details.
  2. The system automatically grants the creating user the Organization Administrator role over it (D-1).
  3. The system creates the organization's first reporting entity, named after the organization (UC-52). Most SMEs are one company, so the name is typed once (project owner, 29 Sep 2026).
- **Business rules:** The organization is created against the generic org-relationship model, with only the "direct SME org" type active at MVP, so Advisor, Buyer and Licensee relationship types can be introduced later without a schema change. **Amended 5 Oct 2026** (project owner, task 182, 182/8): the organization records its own type, in a column of its own, from the same registered vocabulary; the advisor type is active at MVP too (UC-196), and an advisor organization is created without the reporting entity of step 3. No migration beyond that column is needed for it.
- **Related FRs:** FR-13, FR-14
- **Related UCs:** UC-01, UC-02, UC-03, UC-52

### UC-50 — View and edit the organization profile

- **Primary actor:** OA
- **Module:** Organization profile
- **Preconditions:** The organization exists and the user holds the OA role.
- **Trigger:** The Administrator opens the organization profile.
- **Main success scenario:**
  1. The Administrator maintains the organization's name, its country and the contact details the platform writes to. **Amended 29 Sep 2026 (project owner, task 177):** the legal form, the registered address and the report-cover contact are each reporting entity's (UC-52, UC-53).
  2. Changes are attributed and timestamped.
- **Business rules:** These values are the account's. A report prints its reporting entity's legal identity, not the organization's (amended 29 Sep 2026). They are distinct from billing account details (UC-108), because the invoiced legal person is not always the reporting entity.
- **Related FRs:** FR-15
- **Related UCs:** UC-51, UC-108

### UC-51 — Maintain entity identifiers

- **Primary actor:** OA
- **Module:** Reporting entity (**moved 29 Sep 2026** from Organization profile)
- **Preconditions:** The reporting entity exists.
- **Trigger:** The Administrator records or updates an identifier.
- **Main success scenario:**
  1. The Administrator records the entity's IDNO as the primary identifier, and an LEI alongside it where the entity holds one.
  2. The system validates format and checksum on entry.
- **Business rules:** **The identifiers are each reporting entity's, not the organization's** (project owner, 29 Sep 2026). EFRAG's VSME Digital Template ties its *Entity Identifier* to the reporting undertaking, one per report, and each company of a group holds its own IDNO; on the organization, every entity of a group would have reported under one number. An identifier that fails validation downstream in EFRAG's own tooling is expensive to discover at filing time. IDNO is the primary identifier and LEI is optional (`architecture.md` OQ-18, closed 18 Aug 2026; this use case amended 28 Aug 2026): IDNO is universal and free across the tenant population, while LEI carries an annual fee and is held by very few Moldovan SMEs, so it is kept for the banks and EU buyers whose reading of B1 requires one. DUNS, EU ID and PermID are not modelled at MVP.
- **Related FRs:** FR-16
- **Related UCs:** UC-52, UC-53

### UC-52 — Create a reporting entity

- **Primary actor:** OA
- **Module:** Reporting entity
- **Preconditions:** The organization exists.
- **Trigger:** The Administrator creates a legal entity that will be reported on.
- **Main success scenario:**
  1. The Administrator captures the entity's legal form, NACE code(s) and site locations, and — since 29 Sep 2026, from the organization's profile — its registered address and the contact printed on its report's cover.
- **Business rules:** An organization may hold several entities; most SMEs will hold exactly one, but the model does not assume it. **The first is created with the organization** (UC-49, 29 Sep 2026), so this use case is how a group adds its further companies.
- **Related FRs:** FR-17
- **Related UCs:** UC-19, UC-53, UC-54, UC-56

### UC-53 — Edit reporting entity master data

- **Primary actor:** OA
- **Module:** Reporting entity
- **Preconditions:** The entity exists.
- **Trigger:** Entity master data changes — a new site, a revised NACE classification, a change of legal form.
- **Main success scenario:**
  1. The Administrator updates the entity's master data.
- **Alternate flows:** 1a. **The classifier has a new revision** (added 23 Dec 2026, task 297; `architecture.md` §12.5.6's task-297 row). The record shows each activity code of the earlier one by its old name with what it became. The Administrator takes the clear ones in one press, chooses among the successors of a split one, and saves; until then the codes stay as they are and any other change can be saved.
- **Business rules:** Reports already filed for closed periods retain the values in force at the time, so a later correction does not retroactively alter a distributed report.
- **Related FRs:** FR-17, FR-18
- **Related UCs:** UC-19, UC-52, UC-57

### UC-54 — Define the consolidation scope of an entity

- **Primary actor:** OA
- **Module:** Reporting entity
- **Preconditions:** The entity exists.
- **Trigger:** The Administrator sets or revises the reporting basis.
- **Main success scenario:**
  1. The Administrator specifies whether the entity reports on an individual or consolidated basis.
  2. If consolidated, the Administrator specifies which subsidiaries are inside the reporting boundary.
- **Business rules:** This feeds directly into B1 (UC-19) and determines the boundary against which every quantitative figure in the report must be gathered.
- **Related FRs:** FR-19
- **Related UCs:** UC-19, UC-52

### UC-55 — Archive a reporting entity

- **Primary actor:** OA
- **Module:** Reporting entity
- **Preconditions:** The entity is no longer reported on — sold, merged or dissolved.
- **Trigger:** The Administrator archives the entity.
- **Main success scenario:**
  1. The system removes the entity from active selection.
  2. The system retains its historical reports and exports intact.
- **Business rules:** Prior filings must remain retrievable.
- **Related FRs:** FR-20
- **Related UCs:** UC-44, UC-52

### UC-56 — Open a reporting period

- **Primary actor:** OA
- **Module:** Reporting period
- **Stakeholders and interests:** Administrator — opens the period; Contributor — works inside it; platform — pins the version the report is prepared under.
- **Preconditions:** The entity exists (UC-52); a current template and taxonomy version is registered (UC-75).
- **Trigger:** The Administrator opens a reporting period for an entity.
- **Main success scenario:**
  1. The Administrator specifies the fiscal year and its start and end dates.
  2. The system creates the period shell.
  3. The system pins the current VSME template and taxonomy version to it.
  4. The system links the immediately preceding period so comparatives resolve automatically.
  5. Optionally, the Administrator records a due date — the date by which the report must be complete, which is not the same as the period end.
- **Alternate flows:** **Opened with its report** (added 29 Dec 2026, project owner, task 312). The Administrator starts a report (UC-18) for a year that is not open yet. The year's dates are its calendar year unless changed, and the due date is optional. The system does steps 2 to 4 and creates the report in one act, or does neither. A Contributor starts a report only for a year already open.
- **Business rules:** The optional due date is what deadline notifications count down to (UC-170).
- **Related FRs:** FR-21, FR-45, FR-66
- **Related UCs:** UC-45, UC-52, UC-57, UC-75, UC-170

### UC-57 — Lock a reporting period

- **Primary actor:** OA
- **Module:** Reporting period
- **Preconditions:** The report is final and distributed. **Amended 5 Oct 2026** (project owner, task 182, 182/11): the system does not check this at MVP. It is the Administrator's judgement, and a lock is reversible by a recorded reopening (UC-58); it was revisited at task 41.3 and kept: readiness gates nothing (182/27; `architecture.md` §12.5.6's task-41 row (6)).
- **Trigger:** The Administrator locks the period.
- **Main success scenario:**
  1. The system makes the period read-only for every writer, the Organization Administrator included.
- **Business rules:** Locking is what makes a published figure stable and gives the change history a defensible endpoint.
- **Related FRs:** FR-22
- **Related UCs:** UC-18, UC-47, UC-58

### UC-58 — Reopen a locked reporting period

- **Primary actor:** OA
- **Module:** Reporting period
- **Preconditions:** The period is locked and a genuine correction is required.
- **Trigger:** The Administrator reopens the period.
- **Main success scenario:**
  1. The Administrator reopens the period.
  2. The system records the reopening with acting user, timestamp and a stated reason.
- **Business rules:** A post-publication amendment is visible as an amendment rather than appearing as ordinary editing.
- **Related FRs:** FR-22
- **Related UCs:** UC-47, UC-57

### UC-59 — View the organization's users and access levels

- **Primary actor:** OA
- **Module:** Users & access
- **Preconditions:** The user holds the OA role in the active organization.
- **Trigger:** The Administrator opens the user list.
- **Main success scenario:**
  1. The Administrator sees every user with access to the organization, their role, status (active or pending invitation), and last activity.
- **Business rules:** This is the single place where "who can see our ESG data" is answerable.
- **Related FRs:** FR-56
- **Related UCs:** UC-60, UC-62, UC-63

### UC-60 — Invite a user to the organization

- **Primary actor:** OA
- **Module:** Users & access
- **Stakeholders and interests:** Administrator — needs a second person on the report; invitee — receives the invitation (UC-15); entitlement service — evaluates seat quota.
- **Preconditions:** The organization has seat entitlement available, or the quota path applies.
- **Trigger:** The Administrator invites a person by email.
- **Main success scenario:**
  1. The Administrator supplies the invitee's email and assigns an edit or view-only role.
  2. The system issues the invitation through the common notification mechanism.
- **Exception flows:** Inviting beyond the plan's seat entitlement triggers the quota path (UC-150).
- **Business rules:** A capped number of users is included on the Free plan, because the realistic SME pattern is an owner plus a bookkeeper and gating that entirely would block the primary workflow.
- **Related FRs:** FR-57
- **Related UCs:** UC-15, UC-61, UC-148, UC-150, UC-173

### UC-61 — Resend or revoke a pending invitation

- **Primary actor:** OA
- **Module:** Users & access
- **Preconditions:** An invitation is outstanding.
- **Trigger:** The invitation was not received or acted on, or was issued in error or is no longer wanted.
- **Main success scenario:**
  1. The Administrator resends the invitation, or revokes it.
  2. Revocation invalidates the outstanding link immediately.
- **Related FRs:** FR-57
- **Related UCs:** UC-15, UC-60

### UC-62 — Change a user's role

- **Primary actor:** OA
- **Module:** Users & access
- **Preconditions:** The target user is an existing member.
- **Trigger:** The Administrator changes a member's role.
- **Main success scenario:**
  1. The Administrator moves the member between edit and view-only.
  2. The change takes effect on that user's next request.
- **Business rules:** Effect on next request rather than next login, so a downgrade is immediate.
- **Related FRs:** FR-58
- **Related UCs:** UC-59, UC-64

### UC-63 — Remove a user from the organization

- **Primary actor:** OA
- **Module:** Users & access
- **Stakeholders and interests:** Administrator — closing off a departing employee or an ended accountant engagement; assurance reviewer — depends on attribution surviving.
- **Preconditions:** The target user is a member.
- **Trigger:** The Administrator removes a member's access.
- **Main success scenario:**
  1. The system removes the member's access entirely.
- **Postconditions:** The user's account continues to exist; their historical contributions remain attributed in the change history.
- **Business rules:** Removing access must not erase the audit trail.
- **Related FRs:** FR-55, FR-59
- **Related UCs:** UC-47, UC-59

### UC-64 — Grant Organization Administrator rights to another user

- **Primary actor:** OA
- **Module:** Users & access
- **Preconditions:** The target user is a member.
- **Trigger:** The Administrator promotes another member.
- **Main success scenario:**
  1. The Administrator promotes the member to Organization Administrator.
- **Business rules:** This exists at MVP specifically to avoid the single-admin lockout scenario, in which the only administrator leaves the company and no one can reach the organization's settings.
- **Related FRs:** FR-60
- **Related UCs:** UC-59, UC-62

### UC-65 — View plan and entitlement status

- **Primary actor:** OA
- **Module:** Plan & oversight
- **Preconditions:** The organization has a subscription in some state, or none: an organization with no subscription is on Free (**amended 5 Oct 2026**, project owner, task 182, 182/57).
- **Trigger:** The Administrator opens the plan status view.
- **Main success scenario:**
  1. The Administrator views the organization's current plan — Free, Standard or Enterprise — the specific entitlements and quotas it grants, the current billing cycle, and the next renewal date.
- **Business rules:** This is the read-only status view; the actions that change any of it are the subscription lifecycle use cases (UC-96 onward). Three plans at MVP (D-12).
- **Related FRs:** FR-90
- **Related UCs:** UC-66, UC-96, UC-106

### UC-66 — View organization usage counters

- **Primary actor:** OA
- **Module:** Plan & oversight
- **Preconditions:** Metering events exist for the organization (UC-152).
- **Trigger:** The Administrator opens the usage view.
- **Main success scenario:**
  1. The Administrator sees the organization's own usage against plan quotas as derived from the metering event stream: reporting entities, active users, reports created, exports generated by format, API calls.
  2. Consumption is shown against the entitlement limit rather than as a bare number.
- **Business rules:** Showing consumption against the limit lets the Administrator see a limit approaching before it is hit.
- **Related FRs:** FR-105
- **Related UCs:** UC-149, UC-150, UC-152

### UC-67 — View the organization-wide report status overview

- **Primary actor:** OA
- **Module:** Plan & oversight
- **Preconditions:** At least one entity and period exist.
- **Trigger:** The Administrator opens the overview.
- **Main success scenario:**
  1. The Administrator sees every entity and period in the organization with completion and validation status in one view.
- **Business rules:** For a multi-entity organization this is the only place the question "is everything ready before the deadline" is answerable without opening each report individually. It is also the Administrator's substitute for a per-notification assignment model in the notifications module.
- **Related FRs:** FR-23
- **Related UCs:** UC-17, UC-38, UC-169, UC-175

### UC-68 — Log in with elevated privileges

- **Primary actor:** PA (Platform Administrator)
- **Module:** Admin access
- **Stakeholders and interests:** Platform Administrator — needs cross-organization operational access; every tenant — depends on that access not being exposed by a compromised password.
- **Preconditions:** An elevated administrator account exists (UC-87) with MFA enrolled.
- **Trigger:** The Platform Administrator authenticates on the administrative surface.
- **Main success scenario:**
  1. The Administrator authenticates through a separate administrative surface.
  2. Multi-factor authentication is required.
- **Business rules:** Elevated credentials are held apart from ordinary tenant accounts. MFA is required now for the Platform Administrator, while MFA for ordinary tenant users is deferred. An Administrator whose authenticator is unavailable, or whose account is locked, signs in with their password and a recovery code instead (UC-212).
- **Related FRs:** FR-75
- **Related UCs:** UC-69, UC-87, UC-212

### UC-69 — View and search the organization register

- **Primary actor:** PA
- **Module:** Admin access
- **Preconditions:** An elevated session (UC-68).
- **Trigger:** Support triage or operational oversight.
- **Main success scenario:**
  1. The Administrator browses and searches all organizations on the platform.
  2. The Administrator sees account-level metadata — registration date, entity count, plan, activity — but not report content.
- **Business rules:** Holds the boundary set in D-5: no standing access to tenant report data.
- **Related FRs:** FR-76, FR-77
- **Related UCs:** UC-68, UC-85

### UC-70 — Manage social identity provider configuration

- **Primary actor:** PA
- **Module:** Identity providers
- **Stakeholders and interests:** Platform Administrator — rotates credentials; users of the provider — must not be stranded when it is withdrawn.
- **Preconditions:** An elevated session.
- **Trigger:** A provider is added, withdrawn, or its client secret must be rotated.
- **Main success scenario:**
  1. The Administrator registers, enables and disables the social identity providers offered on the sign-in screen. **Registering is giving one of the providers FR-2 names — Google or Microsoft — its client id; a provider FR-2 does not name ships as a release, not as a registration** (amended 14 Sep 2026, project owner, task 67.11).
  2. The Administrator maintains each provider's client credentials, requested scopes and redirect configuration. **The client id, the issuer and the redirect addresses are edited; the requested scopes are shown and stay FR-2's three; the client secret is held in the server's environment, and the Administrator sees whether it is held and where it is set, never its value** (amended 14 Sep 2026, task 67.11).
- **Alternate flows:** Disabling a provider stops new registrations and links through it while leaving existing accounts able to authenticate by their other credential. **An account whose only credential is that provider recovers through a password reset, which gives it a first password (UC-09), and the confirmation states how many accounts that is** (amended 14 Sep 2026, task 67.11). Enabling a provider is refused, with the reason, while it has no client id, no redirect address or no client secret held.
- **Business rules:** Credential rotation happens here rather than through a redeploy, which keeps an expiring or leaked client secret from becoming a platform-wide outage. **Deferred for the client secret until task 154** (14 Sep 2026): until the secret manager holds it, rotating the secret is an environment change and a restart (`architecture.md` §12.5.6's task-24 row); what rotates here without a redeploy is everything else — the client id, the issuer, the redirect addresses and the enabled state.
- **Related FRs:** FR-82
- **Related UCs:** UC-02, UC-05, UC-11, UC-12

### UC-71 — Create or edit a translatable content string

- **Primary actor:** PA
- **Module:** Content & localization
- **Preconditions:** An elevated session; the locale is registered (UC-73).
- **Trigger:** A wording correction or a new string is required.
- **Main success scenario:**
  1. The Administrator maintains help-centre articles and plan presentation copy per locale through a content console.
- **Business rules:** Help-centre articles and plan presentation copy are data rather than code, so a correction to them reaches users without a release — the mechanism that makes a quarterly regulatory-watch cadence sustainable. The wording of labels, help text and validation messages ships in the release as committed catalogues (`architecture.md` OQ-43).
- **Related FRs:** FR-61, FR-74
- **Related UCs:** UC-72, UC-73, UC-74, UC-176

### UC-72 — Publish a translation set

- **Primary actor:** PA
- **Module:** Content & localization
- **Preconditions:** A reviewed set of content changes exists (UC-71).
- **Trigger:** The Administrator publishes the set.
- **Main success scenario:**
  1. The Administrator publishes the reviewed set.
  2. The changes take effect across all tenants at once.
- **Business rules:** Publishing is an explicit, versioned, reversible step rather than a side effect of editing, so half-finished translations are never live. **Amended 5 Oct 2026** (project owner, task 182, 182/36, 182/37): the reviewed set is several content slots published in one transaction, each version carrying the set's identifier, and revert stays per item. An edit waits in the store as a draft and then in review, and editorial sign-off is recorded for each locale on the publication.
- **Related FRs:** FR-62
- **Related UCs:** UC-71, UC-176

### UC-73 — Register an additional locale

- **Primary actor:** PA
- **Module:** Content & localization
- **Preconditions:** An elevated session.
- **Trigger:** A language beyond Romanian and English is required.
- **Main success scenario:**
  1. The Administrator adds a new interface and export language.
- **Business rules:** Localization is not hardcoded to two languages — EFRAG's own template ships in eleven — so adding one requires no schema change, no route change and no per-locale branch in application code. **Amended 19 Aug 2026 (architecture.md OQ-43):** authoring the catalogue and rebuilding is the mechanism; it is a content task that ships on the release cadence rather than a pure configuration task.
- **Related FRs:** FR-63
- **Related UCs:** UC-14, UC-48, UC-71

### UC-74 — Review untranslated content keys

- **Primary actor:** PA
- **Module:** Content & localization
- **Preconditions:** Runtime fallbacks have been logged (UC-14).
- **Trigger:** The Administrator reviews the fallback log.
- **Main success scenario:**
  1. The Administrator reviews the log of keys that fell back to the default locale at runtime, showing exactly where a translation is missing.
- **Business rules:** This turns localization gaps from user-reported complaints into a maintained work queue.
- **Related FRs:** FR-64
- **Related UCs:** UC-14, UC-71

### UC-75 — Register a new taxonomy or template version

- **Primary actor:** PA
- **Module:** Taxonomy & versioning
- **Stakeholders and interests:** Platform Administrator — registers the version; organizations — have periods pinned to it.
- **Preconditions:** EFRAG has published a new VSME Digital Template or XBRL taxonomy version.
- **Trigger:** Publication of a new version.
- **Main success scenario:**
  1. The Administrator registers the version.
  2. The Administrator registers the template artefact, which is committed in the release under `config/efrag/`.
  3. The Administrator records, with the field mapping of the pair (UC-76), whether the change from the earlier version is backwards-compatible.
  4. Newly opened reporting periods pin to it from that point forward.
- **Business rules:** **Amended 5 Oct 2026** (project owner, task 182, 182/39, 182/47, 182/48): the artefact is registered, not uploaded, and the extractor stays an offline script. The determination belongs to a pair of versions and is held with the mapping, not on the version. A new version's labels and generated typed facade ship in a content release, which is not a code change in NFR-86's sense. Registering a version and adopting it are two actions in the system audit log (182/52).
- **Related FRs:** FR-65, FR-66
- **Related UCs:** UC-43, UC-56, UC-76, UC-77, UC-78, UC-171

### UC-76 — Define the field mapping between versions

- **Primary actor:** PA
- **Module:** Taxonomy & versioning
- **Preconditions:** Both the outgoing and incoming versions are registered (UC-75).
- **Trigger:** A migration is contemplated.
- **Main success scenario:**
  1. The Administrator defines how fields in the outgoing version map to the incoming one, including added, removed and semantically altered fields.
- **Business rules:** This is the essential input to migration and must be authored deliberately — the February 2026 taxonomy release contained a backwards-incompatible change that no automatic mapping would have resolved correctly. **Amended 5 Oct 2026** (project owner, task 182, 182/40): the mapping records each field's kind alone, and holds no transformation. Every semantically altered field goes to manual review in the run (UC-78).
- **Related FRs:** FR-67
- **Related UCs:** UC-75, UC-78

### UC-77 — Identify reports on a superseded version

- **Primary actor:** PA
- **Module:** Taxonomy & versioning
- **Preconditions:** A newer version is registered.
- **Trigger:** The Administrator assesses exposure before a migration.
- **Main success scenario:**
  1. The Administrator lists every report still pinned to an older version, grouped by organization and by version. "Older" means older than the newest registered version (182/49).
- **Business rules:** This is the exposure view: it answers how many customers would be affected before any migration is attempted.
- **Related FRs:** FR-68
- **Related UCs:** UC-43, UC-75, UC-78

### UC-78 — Execute a taxonomy migration run

- **Primary actor:** PA
- **Module:** Taxonomy & versioning
- **Stakeholders and interests:** Platform Administrator — runs the migration; affected organizations — must be notified (UC-79, UC-171) and must not lose the pre-migration state.
- **Preconditions:** A defined mapping (UC-76) and a selected report set (UC-77).
- **Trigger:** The Administrator initiates a migration run.
- **Main success scenario:**
  1. The Administrator runs the defined mapping against a selected set of reports.
  2. For a compatible change, the run proceeds in bulk; for a breaking one, report-by-report, each reviewed by the Organization Administrator of the organization that owns the report (182/43).
  3. The system preserves the pre-migration state.
- **Business rules:** Migration is a versioned transformation. The report is migrated in place, so it stays one report in its period, and its prior values are kept in retained rows, so the pre-migration state is preserved and can be restored (project owner, task 182, 182/41, 182/42, 182/43, 5 Oct 2026). The `esg_worker` role executes the run, one transaction per report. The Platform Administrator starts the run and sees counts and outcomes, never report values; the Organization Administrator accepts or declines the migrated report, and declining restores the pre-migration state.
- **Related FRs:** FR-51, FR-69
- **Related UCs:** UC-43, UC-76, UC-77, UC-79, UC-171

### UC-79 — Notify affected organizations of a version change

- **Primary actor:** PA
- **Module:** Taxonomy & versioning
- **Stakeholders and interests:** Organization Administrator — receives the notice in-app and by email.
- **Preconditions:** Reports were migrated or now need re-export (UC-78).
- **Trigger:** Completion of a migration run, or a version change requiring re-export.
- **Main success scenario:**
  1. The Administrator issues a notice to affected organizations.
  2. The notice is delivered through the common notification mechanism, reaching the Organization Administrator by email as well as in-app.
- **Business rules:** Users are told in the product that their report has moved version rather than discovering it when an export behaves unexpectedly. UC-171 is the mechanised form of this use case.
- **Related FRs:** FR-70
- **Related UCs:** UC-78, UC-171, UC-172, UC-173

### UC-80 — Maintain the emission factor set

- **Primary actor:** PA
- **Module:** Calculation & rules
- **Preconditions:** An elevated session.
- **Trigger:** National or international factors are updated, typically annually.
- **Main success scenario:**
  1. The Administrator maintains the versioned emission and conversion factors used by the carbon calculator.
  2. The Administrator adds a new annual set.
- **Business rules:** Existing results retain the factor version they were computed under, so a factor update never silently restates a filed report. A factor update that obliges review of an existing report raises a notice (UC-171).
- **Related FRs:** FR-71
- **Related UCs:** UC-33, UC-171

### UC-81 — Maintain conditional-applicability thresholds

- **Primary actor:** PA
- **Module:** Calculation & rules
- **Preconditions:** An elevated session.
- **Trigger:** A threshold moves with the standard or with Moldova's transposing legislation.
- **Main success scenario:**
  1. The Administrator maintains the rules determining which fields apply to which reporters — the 50-employee turnover threshold, the 150-employee gender pay gap threshold, and sector-driven applicability.
- **Business rules:** These are configuration rather than code. A threshold change that obliges review of an existing report raises a notice (UC-171).
- **Related FRs:** FR-72, FR-74
- **Related UCs:** UC-19, UC-23, UC-24, UC-26, UC-28, UC-171

### UC-82 — Maintain validation rule definitions

- **Primary actor:** PA
- **Module:** Calculation & rules
- **Preconditions:** An elevated session.
- **Trigger:** A consistency or completeness rule, or the message key it names, must change.
- **Main success scenario:**
  1. The Administrator maintains the consistency and completeness rules behind the five validation states, and the message key each rule names; the wording behind a key ships in the committed catalogues (`architecture.md` OQ-43).
- **Business rules:** Separate from threshold maintenance: one decides whether a field applies, the other whether a supplied value is coherent.
- **Related FRs:** FR-73, FR-74
- **Related UCs:** UC-37, UC-81

### UC-83 — View the adoption and usage dashboard

- **Primary actor:** PA
- **Module:** Metrics
- **Preconditions:** Metering events exist (UC-152).
- **Trigger:** The Administrator opens the dashboard.
- **Main success scenario:**
  1. The Administrator views the defined MVP success metrics: SMEs completing a full report, exports by format, average completion time, and export-usage rate.
  2. The metrics are filterable by period and segment.
- **Business rules:** Where volume is too low to be meaningful, figures are marked low-confidence rather than presented as reliable. **Amended 5 Oct 2026** (project owner, task 182, 182/54, 182/55): the four are defined over metering events (FR-83). A segment is account-level data only: the plan once billing exists, the interface locale and the legal form. Each metric has its own volume threshold, held in configuration, and a metric with no threshold set marks every figure low-confidence.
- **Related FRs:** FR-83
- **Related UCs:** UC-42, UC-84, UC-152, UC-161

### UC-84 — Export platform metrics

- **Primary actor:** PA
- **Module:** Metrics
- **Preconditions:** Metrics are available (UC-83).
- **Trigger:** Stakeholder reporting, or the Phase 2 go/no-go decision.
- **Main success scenario:**
  1. The Administrator extracts the metrics, as a CSV of the filtered figures with their confidence marks. The export is recorded in the system audit log (182/56).
- **Business rules:** Which monetization model is activated after MVP is explicitly demand-driven, and this export is the evidence that decision rests on.
- **Related FRs:** FR-83
- **Related UCs:** UC-83, UC-161

### UC-85 — Raise a time-boxed support access request

- **Primary actor:** PA
- **Module:** Support & audit
- **Stakeholders and interests:** Platform Administrator — needs to act on a support request; the organization — must have that access scoped, justified, **consented to by its own Organization Administrator, visible while it lasts** and expiring (amended 14 Sep 2026, project owner, task 67.9).
- **Preconditions:** A support request exists with a ticket reference.
- **Trigger:** The Administrator needs report data to act on a support request.
- **Main success scenario:**
  1. The Administrator requests read-only, time-limited access to a specific organization's report data, stating a reason and referencing the ticket.
  2. An Organization Administrator of that organization sees the request in the tenant application and grants it.
  3. For 60 minutes the Administrator reads the organization's reports, read-only, while every member of the organization sees that access is active, by whom and why.
  4. Access expires automatically.
- **Alternate flows:** 2a. An Organization Administrator declines, and nothing is permitted. 2b. Nobody answers within 24 hours: the request lapses and permits nothing. 3a. An Organization Administrator, or any Platform Administrator, ends access early. 3b. The need outlasts 60 minutes: the Administrator raises a new request with its own reason, which needs its own grant. **1a. The organization grants first** (amended 2 Dec 2026, project owner, task 238; `architecture.md` §12.5.6's task-238 row): an Organization Administrator writing to support (UC-182) about a report lets support read it, read-only, for 24 hours; there is no request to answer, any Platform Administrator holding the support-access permission reads that report and no other, every member sees the access while it lasts, and an Organization Administrator reads every screen support opened on S-16.
- **Business rules:** Standing access to tenant report data does not exist at any point (D-5). Nobody at the platform can grant a request on the organization's behalf. Access is read-only: nothing under a grant enters a value, resolves a finding, files a report or exports a document.
- **Related FRs:** FR-77, FR-78
- **Related UCs:** UC-69, UC-86

### UC-86 — Review the support-access audit log

- **Primary actor:** PA
- **Module:** Support & audit
- **Preconditions:** Support access grants have been issued (UC-85).
- **Trigger:** Review of the support-access privilege.
- **Main success scenario:**
  1. The Administrator reviews every support access grant — who requested it, over which organization, for what reason, what the organization decided and who decided it, how it ended, and what was accessed.
- **Business rules:** Because it is exactly this role's privilege that most needs restraining, the log is reviewable and cannot be edited from within the console.
- **Related FRs:** FR-79
- **Related UCs:** UC-85, UC-88

### UC-87 — Manage platform administrator accounts and roles

- **Primary actor:** PA
- **Module:** Support & audit
- **Preconditions:** An elevated session with the privilege to manage administrators.
- **Trigger:** An administrator joins, changes function, or leaves.
- **Main success scenario:**
  1. The Administrator creates, modifies and deactivates other platform administrator accounts and the roles they hold.
- **Business rules:** Operational, content and support functions are separable, so a translator does not require the privileges of a taxonomy migration operator. **Amended 5 Oct 2026** (project owner, task 182, 182/3): access is role-based. A permission is the unit, one for each guarded action or screen capability; a role is a named set of permissions; an account holds one or more roles, assigned here. The separation above is expressed as roles composed of permissions, not as fixed levels.
- **Related FRs:** FR-80
- **Related UCs:** UC-68, UC-88

### UC-212 — Manage one's own administrator credentials

- **Primary actor:** PA — and BO, who holds the same realm credential and performs the same use case (project owner, 14 Sep 2026, task 144; counted once, under PA)
- **Module:** Support & audit
- **Preconditions:** An elevated session, for steps 1 to 3. The current password is required for every operation here, including the ones that change the second factor — the confirming step of a re-enrolment included.
- **Trigger:** A routine credential rotation, a lost or replaced authenticator device, a locked account, or a recovery code spent.
- **Main success scenario:**
  1. The Administrator changes their own password, optionally terminating their other sessions.
  2. The Administrator re-enrols a second factor, confirming with the current password and a current code before the new factor becomes active.
  3. The Administrator issues or re-issues recovery codes, each single-use.
  4. Where the authenticator is lost or the account is locked, the Administrator signs in with their password and one recovery code, which spends the code and releases the lock.
- **Business rules:** No other administrator is involved, so that a sole operator who loses their authenticator recovers without shell access to the provisioning CLI (**appended 12 Sep 2026**). Every operation requires the current password, on the rule task 27.5 established for the tenant realm: a route that changes a credential from behind a session must not let a stolen session outlive the password its owner reaches for. Re-enrolment is two steps and activation needs the second, so a scan that silently failed cannot lock the operator out. The realm's credentials are its own (NFR-65) and share no table with `identity.account`. **Recovery codes exist only once the Administrator issues them here**, and a recovery sign-in judges the code before the password, so a lock still ends password guessing (`architecture.md` §12.5.6's task-144 row).
- **Related FRs:** FR-80
- **Related UCs:** UC-68, UC-87, UC-10, UC-193

### UC-214 — Release a locked tenant account

**Added 5 Oct 2026** (project owner, task 182, 182/1).

- **Primary actor:** PA
- **Module:** Admin access
- **Stakeholders and interests:** Locked person — has the password and cannot use it, and cannot or will not wait for a reset mail; platform — must not let a lock be lifted anonymously or without a reason.
- **Preconditions:** An elevated session (UC-68). The tenant account is locked after ten consecutive failed attempts (FR-4).
- **Trigger:** A locked person asks support to release their account.
- **Main success scenario:**
  1. The Administrator finds the organization the person belongs to (UC-69) and opens its record.
  2. The Administrator releases the locked account, stating a reason.
  3. The system clears the lock and the failure count, and records the release against the Administrator in the system audit log (UC-88), with the reason.
- **Exception flows:** An account that is not locked is refused, and nothing is recorded. A missing, blank or over-long reason is refused, and the account stays locked.
- **Business rules:** The reset link (UC-08, UC-09) stays the person's own release and needs no one; this is the second path, for the person who cannot use it. Like every Platform Administrator action it is audited and requires a stated reason. It changes account state only and never touches report content, so no support-access grant is needed (D-5). The Billing Operator holds no such authority.
- **Related FRs:** FR-209, FR-4
- **Related UCs:** UC-04, UC-08, UC-09, UC-68, UC-69, UC-88

### UC-88 — View the platform-wide system audit log

- **Primary actor:** PA
- **Module:** Support & audit
- **Preconditions:** An elevated session.
- **Trigger:** A platform-side change must be explained after the fact.
- **Main success scenario:**
  1. The Administrator reviews platform-level events: version rollouts, content publications, migration runs, factor-set updates and administrator account changes.
- **Business rules:** This is the operational counterpart to the per-report change history (UC-47).
- **Related FRs:** FR-81
- **Related UCs:** UC-47, UC-72, UC-78, UC-80, UC-86, UC-87

### UC-89 — Define a subscription plan

- **Primary actor:** BO (Billing Operator)
- **Module:** Plan catalogue
- **Preconditions:** None.
- **Trigger:** A plan must be created or restated.
- **Main success scenario:**
  1. The Operator creates a plan — Free, Standard or Enterprise — giving it a code, description and customer-facing positioning.
- **Business rules:** The plan is a first-class versioned record rather than a constant in code, because pricing and packaging will change more often than the compliance core ever does. Three plans at MVP (D-12).
- **Related FRs:** FR-84
- **Related UCs:** UC-90, UC-91, UC-92, UC-93

### UC-90 — Define plan entitlements and quotas

- **Primary actor:** BO
- **Module:** Plan catalogue
- **Preconditions:** The plan exists (UC-89).
- **Trigger:** Entitlements must be set or changed.
- **Main success scenario:**
  1. The Operator sets what each plan grants: number of reporting entities, seats, reports in total (**amended 5 Oct 2026**, project owner, task 182, 182/79: not per period), exports per format, API call allowance, module access and support tier.
- **Business rules:** Entitlements are declarative data consumed by the entitlement service, so adding a new gated capability later means adding an entitlement key, not changing plan logic.
- **Related FRs:** FR-85
- **Related UCs:** UC-89, UC-92, UC-148

### UC-91 — Set plan pricing per currency and billing cycle

- **Primary actor:** BO
- **Module:** Plan catalogue
- **Preconditions:** The plan version exists.
- **Trigger:** Pricing must be set or changed.
- **Main success scenario:**
  1. The Operator sets the price of a plan in MDL and, where applicable, EUR or USD, for each supported cycle (monthly, annual).
- **Business rules:** Prices are authored per currency rather than converted at display time (D-14), so an annual MDL price is a deliberate commercial decision and not an artefact of an exchange rate on the day.
- **Related FRs:** FR-86
- **Related UCs:** UC-89, UC-92, UC-136

### UC-92 — Version a plan and grandfather existing subscribers

- **Primary actor:** BO
- **Module:** Plan catalogue
- **Stakeholders and interests:** Operator — changes commercial terms; existing subscribers — must not be silently restated.
- **Preconditions:** A plan with active subscribers.
- **Trigger:** Price or entitlements change.
- **Main success scenario:**
  1. The Operator issues a new version of the plan.
  2. The Operator chooses whether existing subscribers migrate at their next renewal or remain on their original terms.
- **Business rules:** Every subscription references the exact plan version it was sold under, so a price rise never silently restates an in-force agreement.
- **Related FRs:** FR-87
- **Related UCs:** UC-89, UC-90, UC-91, UC-107

### UC-93 — Publish or retire a plan

- **Primary actor:** BO
- **Module:** Plan catalogue
- **Preconditions:** The plan version exists.
- **Trigger:** A plan is opened for sale or withdrawn.
- **Main success scenario:**
  1. The Operator makes a plan version visible for new purchase, or withdraws the plan, naming the successor plan its subscribers move to at renewal.
- **Business rules:** Retiring a plan closes it to new subscriptions while leaving existing subscribers' service unbroken until they change or renew, so a withdrawn plan does not terminate anyone's service.
- **Amended 5 Oct 2026** (project owner, task 182, 182/60, 182/80): publication attaches to a plan version and retirement to the plan, closing every version; a retired plan returns to sale only through a new version. Retiring requires naming a successor plan, and at renewal a subscriber on the retired plan moves to it, disclosed in advance. BR-SUB-6 states the same.
- **Related FRs:** FR-88
- **Related UCs:** UC-92, UC-96

### UC-94 — Define a discount or promotional code

- **Primary actor:** BO
- **Module:** Plan catalogue
- **Preconditions:** Eligible plans exist.
- **Trigger:** A commercial incentive is required.
- **Main success scenario:**
  1. The Operator creates a discount — percentage or fixed amount, first-period or recurring — with validity dates, redemption limits and plan eligibility.
- **Business rules:** Early adoption of voluntary sustainability reporting will need commercial incentives, and issuing one should not require a release.
- **Related FRs:** FR-89
- **Related UCs:** UC-111

### UC-95 — Define trial terms for a plan

- **Primary actor:** BO
- **Module:** Plan catalogue
- **Preconditions:** The plan version exists.
- **Trigger:** A trial offer is created, changed or withdrawn.
- **Main success scenario:**
  1. The Operator sets whether the plan offers a trial, its length, whether a payment instrument is required up front, and what happens at expiry — lapse to Free or convert to paid.
- **Business rules:** Trial terms are per plan version, so a trial offer can be tested and withdrawn without affecting existing customers.
- **Related FRs:** FR-89
- **Related UCs:** UC-98

### UC-96 — Compare available plans

- **Primary actor:** OA
- **Module:** Subscription lifecycle
- **Preconditions:** Published plans exist (UC-93); usage counters are available (UC-66).
- **Trigger:** The Administrator considers changing plan.
- **Main success scenario:**
  1. The Administrator views the published plans side by side, with entitlements, quotas and price for each cycle.
  2. The Administrator sees which limits their current usage would exceed on each.
- **Business rules:** Showing the comparison against actual consumption is what turns a pricing page into a decision the Administrator can make without contacting sales.
- **Related FRs:** FR-91
- **Related UCs:** UC-65, UC-66, UC-97, UC-100

### UC-97 — Start a paid subscription

- **Primary actor:** OA
- **Module:** Subscription lifecycle
- **Preconditions:** The organization is on Free; a published paid plan version exists.
- **Trigger:** The Administrator elects to move from Free to Standard.
- **Main success scenario:**
  1. The Administrator selects a plan version and billing cycle.
  2. The system creates an order (UC-110) rather than activating the plan directly.
  3. Entitlements change on confirmed payment or, for approved bank transfer terms, on invoice issuance.
- **Business rules:** Entitlements never change on order creation. **Amended 5 Oct 2026** (project owner, task 182, 182/81): approved bank transfer terms are an Enterprise property recorded on the contract (UC-155, UC-158); on the self-serve transfer rail entitlements follow reconciliation (UC-138).
- **Related FRs:** FR-92
- **Related UCs:** UC-96, UC-110, UC-116, UC-121, UC-126, UC-127

### UC-98 — Start a free trial

- **Primary actor:** OA
- **Module:** Subscription lifecycle
- **Preconditions:** The plan version offers a trial (UC-95). The organization is on Free and has never started a trial, of any plan (**amended 5 Oct 2026**, project owner, task 182, 182/71; narrowed 6 Oct 2026).
- **Trigger:** The Administrator activates a trial.
- **Main success scenario:**
  1. The Administrator activates a trial of a paid plan.
  2. The subscription enters a trialling state with full paid entitlements and a known expiry.
  3. The Administrator is notified before it ends.
- **Business rules:** The Administrator is notified before expiry rather than discovering the change when a feature stops working. Trial-expiry notice runs on the common notification mechanism.
- **Related FRs:** FR-93
- **Related UCs:** UC-95, UC-106, UC-172, UC-173

### UC-99 — Change the billing cycle

- **Primary actor:** OA
- **Module:** Subscription lifecycle
- **Preconditions:** An active paid subscription.
- **Trigger:** The Administrator switches between monthly and annual billing.
- **Main success scenario:**
  1. The Administrator selects the new cycle.
  2. Moving to annual takes effect at the next renewal with the annual price applied.
- **Business rules:** The choice of rail may change with the cycle, since an annual total commonly exceeds the MIA per-transaction ceiling described in D-8.
- **Related FRs:** FR-95
- **Related UCs:** UC-112, UC-120, UC-121

### UC-100 — Upgrade the plan

- **Primary actor:** OA
- **Module:** Subscription lifecycle
- **Preconditions:** An active subscription on a lower plan.
- **Trigger:** The Administrator moves to a higher plan — usually because they are blocked.
- **Main success scenario:**
  1. The Administrator selects the higher plan.
  2. The upgrade takes effect immediately and the new entitlements apply at once.
  3. The unused remainder of the current period is credited against the new plan's charge on a prorated basis.
- **Business rules:** Upgrades are immediate because the Administrator is usually upgrading precisely because they are blocked.
- **Amended 5 Oct 2026** (project owner, task 182, 182/69, 182/72): *immediately* means at the confirmed payment of the upgrade order, with the credit already netted in its total; the credit is prorated daily, as the remaining whole days over the period's days, rounded half-up to minor units, and offsets the new charge only.
- **Related FRs:** FR-94
- **Related UCs:** UC-96, UC-101, UC-150

### UC-101 — Downgrade the plan

- **Primary actor:** OA
- **Module:** Subscription lifecycle
- **Stakeholders and interests:** Administrator — wants to know the consequences in advance; the organization's reports — must not be deleted.
- **Preconditions:** An active paid subscription.
- **Trigger:** The Administrator moves to a lower plan or to Free.
- **Main success scenario:**
  1. The Administrator selects the lower plan or Free.
  2. The system shows in advance exactly which entities, seats and features will move to read-only under D-13.
  3. The change takes effect at the end of the paid period.
- **Business rules:** No refund arises. Nothing is deleted (D-13); the selection of read-only content follows the deterministic rule in UC-151.
- **Amended 5 Oct 2026** (project owner, task 182, 182/64): after a downgrade, out-of-entitlement reports stay exportable within Free's export entitlement; a new export from a read-only report is blocked only on suspension (UC-142).
- **Related FRs:** FR-94
- **Related UCs:** UC-100, UC-142, UC-151

### UC-102 — Add or remove billable units mid-cycle

- **Primary actor:** OA
- **Module:** Subscription lifecycle
- **Preconditions:** The plan prices seats or reporting entities per unit. No MVP plan does (**amended 5 Oct 2026**, project owner, task 182, 182/73), so this use case is specified and dormant until one does.
- **Trigger:** The Administrator adds or removes seats or entities within the current period.
- **Main success scenario:**
  1. The Administrator changes the unit count.
  2. Additions are prorated to the period end and charged on the next invoice.
  3. Removals reduce the following period.
- **Business rules:** Removals do not generate a mid-cycle refund.
- **Related FRs:** FR-96
- **Related UCs:** UC-60, UC-127

### UC-103 — Enable or disable auto-renewal

- **Primary actor:** OA
- **Module:** Subscription lifecycle
- **Preconditions:** An active subscription.
- **Trigger:** The Administrator changes the auto-renewal setting.
- **Main success scenario:**
  1. The Administrator enables or disables automatic renewal at period end.
  2. Disabling schedules a lapse to Free rather than a service cut-off.
  3. The Administrator is reminded before the date arrives.
- **Related FRs:** FR-97
- **Related UCs:** UC-104, UC-119, UC-123

### UC-104 — Cancel a subscription

- **Primary actor:** OA
- **Module:** Subscription lifecycle
- **Preconditions:** An active subscription.
- **Trigger:** The Administrator cancels.
- **Main success scenario:**
  1. The Administrator cancels.
  2. The subscription ends at the close of the paid period; service continues unchanged until that date.
- **Business rules:** Cancellation is not immediate termination, because the customer has already paid for the period and their report deadline may fall inside it.
- **Related FRs:** FR-97
- **Related UCs:** UC-103, UC-105, UC-106

### UC-105 — Reactivate a cancelled or lapsed subscription

- **Primary actor:** OA
- **Module:** Subscription lifecycle
- **Preconditions:** The subscription was cancelled, lapsed or suspended. There is no retention window: reactivation is possible while the organization exists, and organization life ends only with deletion of the organization record (project owner, task 182, 182/74, 5 Oct 2026). Withdrawing a cancellation before the period ends needs no payment; a lapsed subscription is bought again through an order on a published plan; a suspended one is restored by paying the overdue amount (182/75).
- **Trigger:** The Administrator restores the subscription.
- **Main success scenario:**
  1. The Administrator reactivates the subscription.
  2. Previously read-only entities and reports return to editable at the moment entitlement is restored.
- **Related FRs:** FR-97
- **Related UCs:** UC-104, UC-142, UC-143, UC-151

### UC-106 — View subscription status and renewal date

- **Primary actor:** OA
- **Module:** Subscription lifecycle
- **Preconditions:** A subscription exists.
- **Trigger:** The Administrator opens the subscription view.
- **Main success scenario:**
  1. The Administrator sees the subscription's current state — trialling, active, past due, suspended, cancelled, lapsed — the plan version in force, the renewal or expiry date, and the next amount due.
- **Business rules:** The state machine is exposed plainly, because "past due" and "suspended" have different consequences and a customer must be able to tell which they are in.
- **Related FRs:** FR-90
- **Related UCs:** UC-65, UC-104, UC-141, UC-142

### UC-107 — View subscription change history

- **Primary actor:** OA
- **Module:** Subscription lifecycle
- **Preconditions:** Changes have been made to the subscription.
- **Trigger:** A billing question or dispute.
- **Main success scenario:**
  1. The Administrator reviews every change to the subscription: upgrades, downgrades, cycle changes, plan version migrations, cancellations and reactivations, each with date, acting user and resulting entitlements. **Amended 5 Oct 2026** (project owner, task 182, 182/76): these are the first classes, not the limit. Every state-changing transition is recorded, the system being the acting user for what it does (renewal, lapse, suspension, restoration).
- **Business rules:** This is the record that settles a billing dispute without recourse to support.
- **Related FRs:** FR-98
- **Related UCs:** UC-92, UC-163

### UC-108 — Maintain billing account details

- **Primary actor:** OA
- **Module:** Billing account
- **Stakeholders and interests:** Administrator — supplies the data; e-Factura platform — rejects an invoice whose fiscal data is wrong.
- **Preconditions:** The organization exists.
- **Trigger:** The Administrator enters or updates billing data.
- **Main success scenario:**
  1. The Administrator maintains the data every Moldovan fiscal document requires: registered legal name, IDNO, VAT registration code where the company is registered, legal address and billing contact.
- **Business rules:** These are distinct from the organization profile (UC-50) because the invoiced legal person is not always the reporting entity, particularly in a group structure.
- **Related FRs:** FR-106
- **Related UCs:** UC-50, UC-109, UC-127

### UC-109 — Validate fiscal identifiers

- **Primary actor:** SYS
- **Module:** Billing account
- **Preconditions:** An IDNO and, where applicable, a VAT code have been supplied (UC-108).
- **Trigger:** Submission or change of a fiscal identifier.
- **Main success scenario:**
  1. The system checks the format of the supplied IDNO and VAT code.
  2. Where a lookup is available, the system checks existence and VAT status.
- **Business rules:** An invoice carrying an invalid fiscal code will be rejected by the national e-Factura platform and cannot be corrected by editing (D-10).
- **Related FRs:** FR-107
- **Related UCs:** UC-108, UC-129, UC-130

### UC-110 — Place an order

- **Primary actor:** OA
- **Module:** Order & checkout
- **Preconditions:** A published plan version and cycle are selectable, and a currency among those the plan version is priced in (**amended 5 Oct 2026**, project owner, task 182, 182/66).
- **Trigger:** The Administrator commits to a purchase intent.
- **Main success scenario:**
  1. The Administrator creates an order for a plan version, cycle and quantity.
  2. The order carries its own lifecycle — draft, awaiting payment, paid, provisioned, expired, cancelled, failed.
- **Business rules:** The order is the unit of commercial intent, deliberately separate from both the subscription and the invoice, so an unpaid attempt leaves no orphaned subscription and no issued fiscal document.
- **Related FRs:** FR-108
- **Related UCs:** UC-97, UC-111, UC-112, UC-113, UC-114, UC-115

### UC-111 — Apply a discount code to an order

- **Primary actor:** OA
- **Module:** Order & checkout
- **Preconditions:** An order in draft; a defined discount code (UC-94). **Amended 5 Oct 2026** (project owner, task 182, 182/77): validation at entry consumes no redemption; the order reserves one at confirmation, consumes it when paid and releases it when cancelled, expired or failed; one code per order.
- **Trigger:** The Administrator enters a promotional code.
- **Main success scenario:**
  1. The Administrator enters the code.
  2. The system validates it against plan eligibility, validity window and remaining redemptions.
  3. The system recalculates the order total.
- **Exception flows:** An invalid or exhausted code is rejected at entry with the reason, not silently ignored.
- **Related FRs:** FR-109
- **Related UCs:** UC-94, UC-110, UC-112

### UC-112 — Review the order summary with VAT before confirming

- **Primary actor:** OA
- **Module:** Order & checkout
- **Preconditions:** An order with a computed total; VAT rules in force (UC-160).
- **Trigger:** The Administrator reaches the order summary.
- **Main success scenario:**
  1. The Administrator sees the net amount, the VAT applied with its rate and basis, and the gross total in the order currency.
  2. The Administrator sees the payment rails available for that total.
- **Alternate flows:** Where a rail is excluded for exceeding the MIA ceiling, the reason is shown rather than the option simply being absent.
- **Business rules:** Rail availability is a function of order total (D-8).
- **Related FRs:** FR-110
- **Related UCs:** UC-99, UC-113, UC-120, UC-121, UC-128, UC-160

### UC-113 — Confirm the order and accept terms

- **Primary actor:** OA
- **Module:** Order & checkout
- **Stakeholders and interests:** Administrator — enters a contract; the platform — must be able to evidence what was agreed, including in a chargeback (UC-146).
- **Preconditions:** An order summary reviewed (UC-112).
- **Trigger:** The Administrator confirms the order.
- **Main success scenario:**
  1. The Administrator confirms, accepting the subscription terms and the plan's specific conditions.
  2. The system records the accepted terms version, timestamp and acting user against the order.
- **Business rules:** A subscription agreement is a contract and the platform must be able to evidence what was agreed.
- **Related FRs:** FR-111
- **Related UCs:** UC-110, UC-146

### UC-114 — Track order status

- **Primary actor:** OA
- **Module:** Order & checkout
- **Preconditions:** A confirmed order.
- **Trigger:** The Administrator checks on an outstanding order — most often on the bank transfer rail.
- **Main success scenario:**
  1. The Administrator follows the order through its lifecycle.
  2. The order shows what is outstanding, what reference the payer must quote, and what will happen if payment does not arrive.
- **Business rules:** This matters most on the bank transfer rail where settlement is asynchronous and can take days.
- **Related FRs:** FR-112
- **Related UCs:** UC-110, UC-121, UC-126, UC-138

### UC-115 — Cancel an unpaid order

- **Primary actor:** OA
- **Module:** Order & checkout
- **Preconditions:** The order has not been paid, that is, it is in draft or awaiting payment, whether or not a payment is in flight (**amended 5 Oct 2026**, project owner, task 182, 182/62). A payment arriving later for the cancelled order goes to reconciliation as an unmatched payment (UC-139).
- **Trigger:** Wrong plan, wrong cycle, or changed mind.
- **Main success scenario:**
  1. The Administrator cancels the order.
  2. Cancellation voids any associated proforma invoice.
- **Business rules:** Voiding is possible precisely because a proforma is not a fiscal document; a fiscal invoice, once issued, can only be reversed by credit note (UC-133, D-10).
- **Related FRs:** FR-113
- **Related UCs:** UC-110, UC-126, UC-133

### UC-116 — Pay by domestic card

- **Primary actor:** OA
- **Module:** Payment (external provider)
- **Stakeholders and interests:** Administrator — pays; acquiring bank (maib, Victoriabank or MICB) — performs the money movement and holds the card data.
- **Preconditions:** A confirmed order; the card rail is available for the order total.
- **Trigger:** The Administrator elects card payment.
- **Main success scenario:**
  1. The platform redirects to the acquiring bank's own hosted payment page or SDK.
  2. The Administrator pays at the acquirer.
  3. The platform receives the result and stores only the acquirer's transaction reference and a masked descriptor.
- **Business rules:** The platform builds no card processing (D-7). This is the only MVP rail supporting genuinely unattended recurring billing (D-8).
- **Related FRs:** FR-114, FR-115, FR-116
- **Related UCs:** UC-112, UC-117, UC-118, UC-123, UC-127

### UC-117 — Complete a 3-D Secure challenge

- **Primary actor:** OA
- **Module:** Payment (external provider)
- **Preconditions:** The acquirer requires the issuer's strong-authentication step.
- **Trigger:** The acquirer initiates the challenge during UC-116.
- **Main success scenario:**
  1. The Administrator completes the issuer's strong-authentication step.
  2. The Administrator returns to the platform with the authentication result carried on the transaction.
- **Exception flows:** The order must survive the round trip and the user's possible abandonment mid-challenge without duplicating either the charge or the order.
- **Related FRs:** FR-116
- **Related UCs:** UC-110, UC-116

### UC-118 — Save a card for recurring billing

- **Primary actor:** OA
- **Module:** Payment (external provider)
- **Preconditions:** A card payment through the acquirer (UC-116).
- **Trigger:** The Administrator consents to storing a card token for automatic renewal.
- **Main success scenario:**
  1. The Administrator gives explicit consent.
  2. The system records the consent separately from the payment itself and stores the acquirer's card token.
- **Business rules:** An authorisation to charge once and an authorisation to charge every month are different permissions.
- **Related FRs:** FR-117
- **Related UCs:** UC-116, UC-119, UC-123

### UC-119 — Manage saved payment instruments

- **Primary actor:** OA
- **Module:** Payment (external provider)
- **Preconditions:** At least one stored instrument (UC-118).
- **Trigger:** The Administrator reviews or changes stored cards.
- **Main success scenario:**
  1. The Administrator views, replaces or removes stored cards.
  2. The Administrator sees which is the default for renewal.
- **Exception flows:** Removing the last instrument on an auto-renewing subscription warns that renewal will fail rather than allowing the organization to discover it at suspension.
- **Related FRs:** FR-117
- **Related UCs:** UC-103, UC-118, UC-123, UC-125

### UC-120 — Pay by MIA instant payment

- **Primary actor:** OA
- **Module:** Payment (external provider)
- **Stakeholders and interests:** Administrator — pays from their own bank; participating banks — execute the instant transfer.
- **Preconditions:** The order total is within the per-transaction ceiling.
- **Trigger:** The Administrator elects MIA payment.
- **Main success scenario:**
  1. The Administrator pays through the national instant rail by QR code, payment link or request-to-pay against their own bank.
  2. Settlement is confirmed within seconds.
  3. The order is provisioned immediately.
- **Business rules:** Offered only where the order total is within the per-transaction ceiling; the platform reads the applicable limit from configuration rather than hard-coding it, since the National Bank adjusts it (D-8).
- **Related FRs:** FR-114, FR-118
- **Related UCs:** UC-99, UC-112, UC-127

### UC-121 — Pay by bank transfer against a proforma invoice

- **Primary actor:** OA
- **Module:** Payment (external provider)
- **Stakeholders and interests:** Administrator and their finance department — insist on this rail; Billing Operator — must reconcile the inbound payment.
- **Preconditions:** A proforma invoice has been issued (UC-126).
- **Trigger:** The Administrator elects bank transfer.
- **Main success scenario:**
  1. The Administrator downloads a proforma invoice carrying a unique payment reference.
  2. The Administrator settles it through their own bank.
  3. Provisioning waits on reconciliation (UC-138).
- **Business rules:** This is the default path for annual and Enterprise billing because it carries no amount ceiling, and it is the rail most Moldovan finance departments will insist on regardless of what else is offered (D-8).
- **Related FRs:** FR-114, FR-119
- **Related UCs:** UC-114, UC-126, UC-137, UC-138

### UC-122 — Pay through the merchant-of-record checkout

- **Primary actor:** OA
- **Module:** Payment (external provider)
- **Stakeholders and interests:** Non-resident customer — cannot be served by domestic rails; merchant of record — acts as legal seller and assumes the cross-border tax and chargeback burden.
- **Preconditions:** The adapter is activated by configuration. **Registered but inactive at MVP (D-8).**
- **Trigger:** A non-resident customer reaches checkout.
- **Main success scenario:**
  1. The customer pays through the merchant-of-record adapter.
  2. The merchant of record acts as legal seller and assumes the cross-border tax and chargeback burden.
- **Business rules:** Built as a registered adapter and inactive at MVP; it becomes the rail for Phase 2 Advisor, Corporate Buyer and Licensee customers, who cannot be served by domestic-only acquiring.
- **Related FRs:** FR-114
- **Related UCs:** UC-112, UC-128

### UC-123 — Execute a scheduled recurring charge

- **Primary actor:** SYS
- **Module:** Payment (external provider)
- **Preconditions:** An auto-renewing subscription with a stored card token (UC-118).
- **Trigger:** The renewal date.
- **Main success scenario:**
  1. The system charges the stored card token for the renewal amount.
  2. The system creates the order and, on confirmed payment, the invoice (UC-127).
- **Business rules:** Each attempt is idempotent against the renewal period, so a retried or duplicated job never bills a customer twice for one period. **Amended 5 Oct 2026** (project owner, task 182, 182/91): the fiscal invoice is issued only on confirmed payment, so an unpaid card renewal has an order and no invoice, and dunning attaches to that order (UC-141). A subscription with no stored card is renewed by an order created at a configured lead time before the period ends, with a proforma or a request-to-pay (182/83).
- **Related FRs:** FR-120
- **Related UCs:** UC-103, UC-118, UC-124, UC-127

### UC-124 — Retry a failed recurring charge

- **Primary actor:** SYS
- **Module:** Payment (external provider)
- **Preconditions:** A recurring charge has failed (UC-123).
- **Trigger:** A decline result from the acquirer.
- **Main success scenario:**
  1. On a soft decline the system retries on a defined schedule.
  2. If retries are exhausted the system escalates to dunning (UC-141).
- **Alternate flows:** Hard declines — closed account, stolen card — are not retried at all, since repeating them achieves nothing and can trigger acquirer penalties.
- **Related FRs:** FR-120
- **Related UCs:** UC-123, UC-125, UC-141

### UC-125 — Notify the customer of a payment failure

- **Primary actor:** SYS
- **Module:** Payment (external provider)
- **Stakeholders and interests:** Organization Administrator — needs to know the card failed while it can still be fixed.
- **Preconditions:** A charge has failed (UC-123, UC-124).
- **Trigger:** A failed charge.
- **Main success scenario:**
  1. The system notifies the Organization Administrator, stating what failed, what the consequence will be, by when, and what action fixes it.
- **Business rules:** Almost all involuntary churn is an expired card nobody was told about, so this notification is a retention mechanism, not a courtesy. Classified transactional, so it is never suppressed by a notification preference (UC-168).
- **Related FRs:** FR-120
- **Related UCs:** UC-119, UC-124, UC-141, UC-168, UC-172, UC-173

### UC-126 — Issue a proforma invoice

- **Primary actor:** SYS
- **Module:** Invoicing
- **Preconditions:** An order electing bank transfer (UC-121).
- **Trigger:** Election of the bank transfer rail on an order.
- **Main success scenario:**
  1. The system issues a proforma carrying the payment reference, bank details, amount and validity date.
- **Business rules:** A proforma is a payment request, not a fiscal document — it creates no VAT liability and consumes no invoice number, which is what allows UC-115 to void it cleanly.
- **Related FRs:** FR-121
- **Related UCs:** UC-115, UC-121, UC-127, UC-134

### UC-127 — Issue a fiscal invoice on payment

- **Primary actor:** SYS
- **Module:** Invoicing
- **Preconditions:** Payment is confirmed on a rail, or approved bank transfer terms apply. **Amended 5 Oct 2026** (project owner, task 182, 182/81): approved terms are an Enterprise property recorded on the contract; on the self-serve transfer rail the invoice is issued when reconciliation confirms the payment. The document is printed in Romanian only and rendered once at issuance (182/86).
- **Trigger:** Confirmed payment.
- **Main success scenario:**
  1. The system issues the fiscal invoice.
  2. The system draws the next number from the statutory series (UC-134).
  3. The system records supplier and buyer fiscal identifiers, service description, net amount, VAT rate and amount, and total.
- **Business rules:** The invoice is generated from the order, not typed, so the document and the ledger cannot diverge. Once issued it is immutable (D-10).
- **Related FRs:** FR-122
- **Related UCs:** UC-108, UC-128, UC-129, UC-131, UC-133, UC-134, UC-136, UC-157

### UC-128 — Calculate VAT on an invoice

- **Primary actor:** SYS
- **Module:** Invoicing
- **Preconditions:** Customer residency and VAT status are known (UC-108, UC-109); VAT rules are in force (UC-160).
- **Trigger:** Invoice or order-total calculation.
- **Main success scenario:**
  1. The system applies the correct treatment from the customer's residency and VAT status: standard-rate Moldovan VAT for domestic supply, and the applicable export or reverse-charge treatment for non-resident customers.
  2. The basis is stated on the document.
- **Business rules:** The rule set is maintained data (UC-160), because rates and digital-services rules move independently of the platform's release cycle. **Amended 5 Oct 2026** (project owner, task 182, 182/85): three treatments are defined now: domestic supply at the standard rate, export, and reverse charge, each with its selection rule and basis wording. Residency is derived from the country of the billing account's legal address, and the VAT registration code separates export from reverse charge.
- **Related FRs:** FR-124
- **Related UCs:** UC-112, UC-122, UC-127, UC-160

### UC-129 — Transmit the invoice to the national e-Factura platform

- **Primary actor:** SYS
- **Module:** Invoicing
- **Stakeholders and interests:** Platform — carries the compliance obligation; customer — is the B2B counterparty the mandate covers.
- **Preconditions:** A fiscal invoice has been issued (UC-127) with valid fiscal identifiers (UC-109).
- **Trigger:** Issuance of a fiscal invoice or a corrective document.
- **Main success scenario:**
  1. The system renders the invoice into the required national XML format.
  2. The system transmits it.
  3. The system stores the platform's acknowledgement and identifier against the invoice record.
- **Exception flows:** On rejection, UC-130 applies.
- **Business rules:** Mandatory for B2B from October 2026 (D-9), and since every paying customer is a Moldovan business, this runs on essentially every invoice issued.
- **Related FRs:** FR-126
- **Related UCs:** UC-109, UC-127, UC-130, UC-133, UC-135

### UC-130 — Resolve an e-Factura transmission failure

- **Primary actor:** BO
- **Module:** Invoicing
- **Preconditions:** A transmission was rejected — schema failure, unknown or mismatched fiscal code, platform outage.
- **Trigger:** A rejected transmission.
- **Main success scenario:**
  1. The Operator sees the rejection reason.
  2. The Operator corrects the underlying data.
  3. The Operator reissues.
- **Business rules:** The invoice is not silently marked delivered on a failed transmission, because an untransmitted B2B invoice is a compliance exposure, not a delivery inconvenience.
- **Related FRs:** FR-127
- **Related UCs:** UC-108, UC-109, UC-129

### UC-131 — Deliver the invoice to the customer

- **Primary actor:** SYS
- **Module:** Invoicing
- **Preconditions:** A fiscal invoice has been issued; a billing contact exists (UC-108).
- **Trigger:** Invoice issuance.
- **Main success scenario:**
  1. The system delivers the invoice to the billing contact.
  2. The system makes it available in the billing area.
  3. Delivery is recorded with timestamp and channel.
- **Business rules:** Recorded delivery is what answers the recurring dispute over whether an invoice was ever received. Runs on the common notification mechanism (UC-172, UC-173) as a transactional category.
- **Related FRs:** FR-128
- **Related UCs:** UC-127, UC-132, UC-172, UC-173, UC-174

### UC-132 — View and download invoices

- **Primary actor:** OA
- **Module:** Invoicing
- **Preconditions:** Invoices exist for the organization.
- **Trigger:** The Administrator opens the billing area.
- **Main success scenario:**
  1. The Administrator sees the organization's full invoice history — number, date, period, amount, VAT, status, payment date.
  2. The Administrator downloads any document.
- **Business rules:** This remains available after downgrade, cancellation and lapse, because the customer's obligation to retain the document outlives their subscription.
- **Related FRs:** FR-128
- **Related UCs:** UC-131, UC-142

### UC-133 — Issue a credit note or corrective invoice

- **Primary actor:** BO
- **Module:** Invoicing
- **Stakeholders and interests:** Operator — corrects the record; customer — receives the corrective document; e-Factura platform — receives the correction.
- **Preconditions:** An issued invoice to correct — a refund, a cancelled service, or a genuine error.
- **Trigger:** A correction is required.
- **Main success scenario:**
  1. The Operator issues a corrective document referencing the original invoice.
  2. The correction is itself transmitted to e-Factura.
- **Business rules:** Under D-10 this is the only mechanism by which an issued invoice's effect can be changed. Refund authority is separated from invoice issuance (UC-145).
- **Related FRs:** FR-125
- **Related UCs:** UC-115, UC-127, UC-129, UC-145, UC-163

### UC-134 — Maintain invoice numbering series

- **Primary actor:** BO
- **Module:** Invoicing
- **Preconditions:** None.
- **Trigger:** Configuration of a series, monitoring, or the annual roll.
- **Main success scenario:**
  1. The Operator configures and monitors the sequential numbering series per document type and fiscal year, including the annual roll.
- **Business rules:** The series must be gapless and monotonic, which constrains implementation: numbers are allocated at issuance under a lock, never reserved optimistically at order creation where an abandoned order would leave a hole.
- **Related FRs:** FR-123
- **Related UCs:** UC-126, UC-127, UC-133

### UC-135 — Archive fiscal documents for the statutory retention period

- **Primary actor:** BO
- **Module:** Invoicing
- **Stakeholders and interests:** Operator — carries the obligation; a data subject requesting erasure — must defer to fiscal law.
- **Preconditions:** Issued documents and transmission receipts exist.
- **Trigger:** Issuance; and ongoing over the retention term.
- **Main success scenario:**
  1. The Operator ensures issued documents and their transmission receipts are retained in immutable storage for the statutory period, which for Moldovan VAT records runs to at least six years.
- **Business rules:** Retention is a system guarantee rather than a backup policy, and it survives customer deletion requests, which is the point at which the GDPR erasure workflow must defer to fiscal law.
- **Related FRs:** FR-130, FR-207
- **Related UCs:** UC-127, UC-129, UC-163

### UC-136 — Record the exchange rate on a foreign-currency invoice

- **Primary actor:** SYS
- **Module:** Invoicing
- **Preconditions:** The invoice is denominated in EUR or USD.
- **Trigger:** Issuance of a foreign-currency invoice.
- **Main success scenario:**
  1. The system records the National Bank of Moldova official rate for the invoice date on the invoice record.
  2. The system reproduces the rate on the document.
- **Business rules:** The MDL equivalent, not the foreign amount, is what the fiscal return and the accounting ledger are built from (D-14).
- **Related FRs:** FR-129
- **Related UCs:** UC-91, UC-127, UC-162

### UC-137 — Import a bank statement

- **Primary actor:** BO
- **Module:** Reconciliation & collections
- **Preconditions:** Access to the account statement by file or bank API. **Amended 5 Oct 2026** (project owner, task 182, 182/100): at the MVP the statement is imported by file, in the format of the bank that holds the operating account; the bank-API pull follows.
- **Trigger:** A statement becomes available.
- **Main success scenario:**
  1. The Operator imports the account statement into the reconciliation workspace.
- **Business rules:** This exists because the bank transfer rail settles asynchronously with no callback: without an inbound statement the platform has no way to know a customer has paid.
- **Related FRs:** FR-131
- **Related UCs:** UC-121, UC-138, UC-139

### UC-138 — Reconcile an incoming payment automatically

- **Primary actor:** SYS
- **Module:** Reconciliation & collections
- **Preconditions:** Statement lines imported (UC-137); open orders and invoices exist.
- **Trigger:** Import of statement lines.
- **Main success scenario:**
  1. The system matches statement lines to open orders and invoices on payment reference, amount and payer fiscal code.
  2. On a confident match the system marks the invoice paid.
  3. The system provisions the subscription.
- **Alternate flows:** Where no confident match is possible, UC-139 applies.
- **Business rules:** Automatic matching is what keeps the bank transfer rail from becoming a manual back office.
- **Related FRs:** FR-132
- **Related UCs:** UC-114, UC-121, UC-137, UC-139, UC-143

### UC-139 — Resolve an unmatched or partial payment

- **Primary actor:** BO
- **Module:** Reconciliation & collections
- **Preconditions:** An exception from automatic matching (UC-138).
- **Trigger:** A missing or mistyped reference, a partial payment, an overpayment, a payment from a third party on the customer's behalf, or a duplicate.
- **Main success scenario:**
  1. The Operator works the exception.
  2. Every resolution is recorded with its rationale.
- **Business rules:** A manual match is a financial assertion.
- **Related FRs:** FR-133
- **Related UCs:** UC-138, UC-140, UC-163

### UC-140 — Manually mark an invoice paid

- **Primary actor:** BO
- **Module:** Reconciliation & collections
- **Preconditions:** An open invoice settled outside the automated flow — an offline arrangement, an offset, or a payment received through an unsupported channel.
- **Trigger:** The Operator settles the invoice manually.
- **Main success scenario:**
  1. The Operator marks the invoice paid and states a reason.
  2. The action is written to the billing audit ledger (UC-163).
- **Business rules:** It is the single most abusable capability in the billing domain, so a reason is mandatory and the entry is immutable.
- **Related FRs:** FR-134
- **Related UCs:** UC-139, UC-163

### UC-141 — Run the dunning sequence for an overdue invoice

- **Primary actor:** SYS
- **Module:** Reconciliation & collections
- **Stakeholders and interests:** Organization Administrator — receives each reminder; platform — wants collection without abrupt cut-off.
- **Preconditions:** An unpaid amount past its due date. Dunning attaches to the unpaid renewal order when no fiscal invoice exists, and to the fiscal invoice where one was issued before payment under an Enterprise contract's approved terms (project owner, 5 Oct 2026, task 182, 182/91).
- **Trigger:** Passage of the due date, or exhaustion of charge retries (UC-124).
- **Main success scenario:**
  1. The system escalates the unpaid invoice through a configured sequence of reminders at defined intervals.
  2. Each reminder states the amount, the due date passed, and the date service will be restricted.
- **Alternate flows:** The sequence stops immediately on payment.
- **Exception flows:** When dunning is exhausted, UC-142 applies.
- **Business rules:** The schedule is configuration rather than code.
- **Related FRs:** FR-135
- **Related UCs:** UC-124, UC-142, UC-143, UC-172, UC-173

### UC-142 — Restrict service after the grace period expires

- **Primary actor:** SYS
- **Module:** Reconciliation & collections
- **Stakeholders and interests:** Customer — retains their own regulatory records regardless; platform — needs a consequence for non-payment.
- **Preconditions:** Dunning is exhausted (UC-141).
- **Trigger:** Exhaustion of the dunning sequence.
- **Main success scenario:**
  1. The system moves the subscription to suspended.
  2. Reports and entities beyond the Free entitlement become read-only and new exports are blocked.
  3. Previously generated documents remain downloadable.
  4. The Administrator is told exactly what has changed and how to restore it.
- **Business rules:** Under D-13 nothing is deleted. Selection of read-only content follows UC-151.
- **Related FRs:** FR-104, FR-136
- **Related UCs:** UC-44, UC-101, UC-132, UC-141, UC-143, UC-151

### UC-143 — Restore service on payment

- **Primary actor:** SYS
- **Module:** Reconciliation & collections
- **Preconditions:** A suspended subscription with an overdue amount.
- **Trigger:** Settlement of the overdue amount.
- **Main success scenario:**
  1. The system restores full entitlements.
  2. Read-only entities and reports return to editable.
- **Business rules:** Restoration is automatic because the failure that caused suspension is usually an expired card, not a decision; the customer is not required to contact support.
- **Related FRs:** FR-137
- **Related UCs:** UC-105, UC-138, UC-142

### UC-144 — Write off an uncollectible invoice

- **Primary actor:** BO
- **Module:** Reconciliation & collections
- **Preconditions:** A debt judged uncollectible.
- **Trigger:** The Operator writes the debt off.
- **Main success scenario:**
  1. The Operator records the reason and the accounting treatment.
- **Business rules:** The invoice is not deleted — it remains in the ledger with a write-off entry against it, since the fiscal document exists whether or not it was ever paid.
- **Related FRs:** FR-138
- **Related UCs:** UC-141, UC-163

### UC-145 — Issue a full or partial refund

- **Primary actor:** BO
- **Module:** Refunds & disputes
- **Stakeholders and interests:** Customer — receives the funds and the credit note; platform — separates the authority to charge from the authority to reverse.
- **Preconditions:** A recorded payment to refund.
- **Trigger:** A refund decision.
- **Main success scenario:**
  1. The Operator refunds the payment through the original rail where possible and by transfer where not.
  2. The system generates the corresponding credit note (UC-133).
- **Business rules:** Refund authority is separated from invoice issuance so that no single account can both raise a charge and reverse it. **Amended 5 Oct 2026** (project owner, task 182, 182/93): the two authorities are two permissions on Billing Operator accounts, issue corrections and refund, which no account holds together. A refund by transfer is made from the company's own bank and recorded with its bank reference (182/94), and the Operator chooses the subscription's treatment at refund time (182/105).
- **Related FRs:** FR-139
- **Related UCs:** UC-133, UC-147, UC-163

### UC-146 — Process a card chargeback

- **Primary actor:** BO
- **Module:** Refunds & disputes
- **Stakeholders and interests:** Acquirer — runs the dispute process; platform — must produce evidence from data it already holds.
- **Preconditions:** A disputed card transaction.
- **Trigger:** Notification of a dispute.
- **Main success scenario:**
  1. The Operator records the case.
  2. The Operator assembles evidence from the order, terms acceptance and usage records.
  3. The Operator records the outcome.
- **Business rules:** The evidence pack is assembled from data the platform already holds, which is the reason UC-113 records the terms version and timestamp.
- **Related FRs:** FR-140
- **Related UCs:** UC-113, UC-147, UC-152, UC-164

### UC-147 — Reverse entitlements following a refund or chargeback

- **Primary actor:** SYS
- **Module:** Refunds & disputes
- **Preconditions:** A financial reversal has occurred (UC-145, UC-146).
- **Trigger:** A refund or chargeback outcome.
- **Main success scenario:**
  1. The system adjusts the subscription to reflect the reversed payment.
  2. The system applies the same read-only treatment as suspension rather than deletion.
- **Business rules:** Entitlement reversal is a distinct step from the financial reversal, because a refund may be partial, goodwill, or for a period already consumed.
- **Related FRs:** FR-141
- **Related UCs:** UC-142, UC-145, UC-146, UC-151

### UC-148 — Evaluate an entitlement check

- **Primary actor:** SYS
- **Module:** Entitlement enforcement
- **Preconditions:** The organization has a plan with declared entitlements (UC-90).
- **Trigger:** Any gated action.
- **Main success scenario:**
  1. The system asks the entitlement service whether the organization's current plan permits the action.
  2. The service returns allow, deny or allow-with-warning.
- **Business rules:** The check is centralised so that a new plan or a changed quota never requires a change to the feature that is being gated. The source register cites this obligation as `FR-23`; under the current FR register it is FR-99 and FR-100 (see section 6, conflict resolution).
- **Related FRs:** FR-99, FR-100
- **Related UCs:** UC-60, UC-90, UC-149, UC-150

### UC-149 — Notify a customer approaching a quota limit

- **Primary actor:** SYS
- **Module:** Entitlement enforcement
- **Stakeholders and interests:** Organization Administrator — needs warning before a reporting deadline turns a limit into a crisis.
- **Preconditions:** Consumption is measured against an entitlement ceiling (UC-66, UC-152).
- **Trigger:** Consumption nearing an entitlement ceiling — seats, entities, exports, API calls.
- **Main success scenario:**
  1. The system notifies the Organization Administrator before the limit is reached.
- **Business rules:** Warning ahead of the wall is what makes an upgrade a considered decision rather than a hostage situation at a reporting deadline.
- **Related FRs:** FR-101
- **Related UCs:** UC-66, UC-150, UC-152, UC-172, UC-173

### UC-150 — Handle a quota-exceeded action

- **Primary actor:** SYS
- **Module:** Entitlement enforcement
- **Preconditions:** An action would exceed entitlement (UC-148).
- **Trigger:** A deny result on a gated action.
- **Main success scenario:**
  1. The system blocks the action.
  2. The system states which limit was reached and what the current plan allows.
  3. The system offers the upgrade path.
- **Business rules:** Reporting work already in progress is never lost to a quota block, and a report already started can always be finished and exported.
- **Related FRs:** FR-102
- **Note (13 Sep 2026, task 142):** the interim seat ceiling's block offers no upgrade path while no plan exists to upgrade to — step 3 deferred for that ceiling, recorded on FR-102.
- **Note (30 Nov 2026, task 54.2):** the interim ceiling is deleted; every quota block — the seat gate included — is answered by the entitlement service, and step 3 stays deferred until a plan exists to upgrade to (task 63.1; `architecture.md` §12.5.6's task-54.2 row (4)).
- **Related UCs:** UC-60, UC-100, UC-148

### UC-151 — Apply the downgrade data-retention rule

- **Primary actor:** SYS
- **Module:** Entitlement enforcement
- **Stakeholders and interests:** Customer — must see the outcome before it happens and must not lose disclosure content.
- **Preconditions:** A lapse, downgrade, suspension or entitlement reversal.
- **Trigger:** A reduction in entitlement.
- **Main success scenario:**
  1. The system selects which entities and reports fall outside the new entitlement under a deterministic, published rule — most recently active retained.
  2. The system moves them to read-only.
- **Business rules:** The rule is deterministic and published rather than arbitrary. The customer is shown the outcome before the downgrade takes effect (UC-101). Nothing is deleted (D-13).
- **Amended 5 Oct 2026** (project owner, task 182, 182/65): *active* is the latest field change on a report, which the change trail holds; an entity's activity is the latest over its reports; ties go to the earlier-created; the number retained is the reduced entitlement's ceiling; the rule is published as a help-centre article and restated in the consequence dialogue.
- **Related FRs:** FR-103, FR-104
- **Related UCs:** UC-101, UC-105, UC-142, UC-147

### UC-152 — Emit and store a metering event

- **Primary actor:** SYS
- **Module:** Entitlement enforcement
- **Preconditions:** None.
- **Trigger:** Every billable-shaped action.
- **Main success scenario:**
  1. The action emits a metering event carrying organization, action type, quantity and timestamp.
  2. The event is stored in an append-only stream.
- **Business rules:** The stream is the single source for usage counters (UC-66), quota evaluation, adoption metrics (UC-83) and any future usage-based pricing, so it is emitted for actions that are not currently billed.
- **Related FRs:** FR-105
- **Related UCs:** UC-42, UC-66, UC-83, UC-148, UC-149

### UC-153 — Request an Enterprise quote

- **Primary actor:** OA
- **Module:** Enterprise contracting
- **Stakeholders and interests:** Administrator — needs Enterprise terms; Billing Operator — receives the opportunity.
- **Preconditions:** None.
- **Trigger:** The Administrator requests Enterprise terms.
- **Main success scenario:**
  1. The Administrator describes entity count, user count and required capabilities.
  2. The request creates a tracked opportunity.
- **Business rules:** Enterprise never passes through self-serve checkout (D-12), so this request is the entry point to the contract path and creates a tracked opportunity rather than an email.
- **Related FRs:** FR-142
- **Related UCs:** UC-154

### UC-154 — Prepare and issue a quote

- **Primary actor:** BO
- **Module:** Enterprise contracting
- **Preconditions:** A tracked opportunity (UC-153).
- **Trigger:** The Operator responds to a quote request.
- **Main success scenario:**
  1. The Operator builds a quote against a negotiated entitlement set, price, currency and billing schedule.
  2. The Operator issues it with a validity date.
- **Business rules:** The quote is structured data rather than a document, so an accepted quote provisions directly and the sold terms and the configured terms cannot drift apart. **Amended 5 Oct 2026** (project owner, task 182, 182/95): acceptance is the Operator recording the executed contract (UC-155) against the quote; the quote then becomes read-only and the subscription is provisioned from the contract, pre-filled from the quote.
- **Related FRs:** FR-143
- **Related UCs:** UC-153, UC-155, UC-156

### UC-155 — Record a signed contract and its negotiated terms

- **Primary actor:** BO
- **Module:** Enterprise contracting
- **Preconditions:** An executed agreement exists.
- **Trigger:** Contract execution.
- **Main success scenario:**
  1. The Operator records term length, notice period, negotiated entitlements, SLA, price protection, and any non-standard clause with billing consequences.
- **Business rules:** This is the authoritative record the Enterprise subscription is provisioned from.
- **Related FRs:** FR-144
- **Related UCs:** UC-154, UC-156, UC-158, UC-159

### UC-156 — Provision an Enterprise subscription from a contract

- **Primary actor:** BO
- **Module:** Enterprise contracting
- **Preconditions:** A recorded contract (UC-155).
- **Trigger:** The Operator activates the subscription.
- **Main success scenario:**
  1. The Operator activates the subscription with the contract's negotiated entitlements, which override the standard plan's quotas per organization.
- **Business rules:** Overrides are additive data on the subscription rather than a bespoke plan per customer, which is what stops the plan catalogue from degenerating into one plan per client.
- **Related FRs:** FR-145
- **Related UCs:** UC-90, UC-155, UC-163

### UC-157 — Record a purchase order reference

- **Primary actor:** OA
- **Module:** Enterprise contracting
- **Preconditions:** A subscription exists.
- **Trigger:** The Administrator records their own PO or contract reference.
- **Main success scenario:**
  1. The Administrator records the reference against the subscription.
  2. The reference is reproduced on every invoice issued under it.
- **Business rules:** Institutional and public-sector buyers — the Licensee model's eventual customers — will not process an invoice that omits it.
- **Related FRs:** FR-146
- **Related UCs:** UC-127, UC-155

### UC-158 — Bill an Enterprise contract on a custom schedule

- **Primary actor:** BO
- **Module:** Enterprise contracting
- **Preconditions:** A recorded contract with a billing schedule (UC-155).
- **Trigger:** Contract provisioning, and each scheduled billing point.
- **Main success scenario:**
  1. The Operator schedules invoicing to match the contract: annual in advance, semi-annual, milestone-based, or multi-year with an annual instalment.
- **Business rules:** The scheduler is data-driven, since the alternative is a manual diary entry that will eventually be missed.
- **Related FRs:** FR-147
- **Related UCs:** UC-127, UC-155

### UC-159 — Manage contract renewal and expiry

- **Primary actor:** BO
- **Module:** Enterprise contracting
- **Preconditions:** A contract approaching expiry.
- **Trigger:** Approach of the notice period or expiry date.
- **Main success scenario:**
  1. The Operator tracks approaching expiry.
  2. The Operator initiates renewal within the notice period.
  3. The Operator records renewal, renegotiation or expiry.
- **Alternate flows:** Where a contract expires without renewal, the subscription follows the standard lapse path (D-13) rather than terminating abruptly.
- **Related FRs:** FR-147
- **Related UCs:** UC-142, UC-151, UC-155

### UC-160 — Maintain VAT rates and tax rules

- **Primary actor:** BO
- **Module:** Financial reporting & audit
- **Preconditions:** None.
- **Trigger:** A legislative change to rates or digital-services rules.
- **Main success scenario:**
  1. The Operator maintains the applicable VAT rates and the rules selecting treatment by customer residency and VAT status, each with an effective date.
- **Business rules:** Rates and digital-services rules change by legislation on their own timetable, and a rate change must never require a deployment.
- **Related FRs:** FR-148
- **Related UCs:** UC-112, UC-128, UC-162

### UC-161 — View the billing revenue dashboard

- **Primary actor:** BO
- **Module:** Financial reporting & audit
- **Preconditions:** Billing activity exists.
- **Trigger:** The Operator opens the dashboard.
- **Main success scenario:**
  1. The Operator views recognised and deferred revenue, active subscriptions by plan, monthly recurring revenue, churn, collection rate and days sales outstanding.
- **Business rules:** Read alongside the adoption metrics (UC-83), this is what makes the Phase 2 monetization decision evidence-based rather than assumed.
- **Related FRs:** FR-149
- **Related UCs:** UC-83, UC-84

### UC-162 — Export the revenue and VAT report for accounting

- **Primary actor:** BO
- **Module:** Financial reporting & audit
- **Stakeholders and interests:** Operator — produces the extract; the company's accountant — consumes it for the fiscal return.
- **Preconditions:** A closed period with invoices, credit notes and payments.
- **Trigger:** Period end, or preparation of the quarterly VAT return.
- **Main success scenario:**
  1. The Operator extracts the period's invoices, credit notes, payments and VAT summary in the form the company's accountant and fiscal return require, including the MDL equivalents of foreign-currency documents.
- **Business rules:** This is the handover point between the platform and the company's own accounting obligations; the platform does not replace the accounting system.
- **Related FRs:** FR-150
- **Related UCs:** UC-136, UC-160, UC-163

### UC-163 — Review the immutable billing audit ledger

- **Primary actor:** BO
- **Module:** Financial reporting & audit
- **Preconditions:** Financial events have been recorded.
- **Trigger:** An audit, dispute or review.
- **Main success scenario:**
  1. The Operator reviews the append-only record of every financial event: order, invoice, payment, credit note, refund, manual match, write-off, entitlement override and price change, each attributed and timestamped.
- **Business rules:** Entries are never edited or deleted, only superseded, which is what makes the ledger evidence.
- **Related FRs:** FR-151
- **Related UCs:** UC-107, UC-133, UC-140, UC-144, UC-145, UC-156

### UC-164 — Reconcile provider settlement against recorded payments

- **Primary actor:** BO
- **Module:** Financial reporting & audit
- **Stakeholders and interests:** Operator — must know what was actually received; acquirer and instant rail — produce the settlement reports.
- **Preconditions:** Settlement reports are available from the acquirer and the instant rail.
- **Trigger:** Receipt of a settlement report.
- **Main success scenario:**
  1. The Operator reconciles the settlement reports against payments recorded in the platform.
  2. The Operator identifies missing settlements, fee discrepancies and timing differences.
- **Business rules:** Without this the platform knows what it charged but not what it actually received, and the two differ routinely.
- **Related FRs:** FR-152
- **Related UCs:** UC-116, UC-120, UC-146, UC-163

### UC-165 — View the in-app notification centre

- **Primary actor:** CA
- **Module:** Notifications
- **Preconditions:** The user is authenticated with an active organization selected.
- **Trigger:** The user opens the notification centre, or sees the unread count.
- **Main success scenario:**
  1. The user opens a persistent list of the notifications addressed to them in the active organization.
  2. An unread count is visible from anywhere in the application.
- **Business rules:** The centre is storage, not a transient toast: a notice raised while the user was logged out is waiting when they return, which is what makes in-app a real channel rather than a decoration.
- **Related FRs:** FR-160, FR-161
- **Related UCs:** UC-166, UC-167, UC-172

### UC-166 — Open a notification and act on its subject

- **Primary actor:** CA
- **Module:** Notifications
- **Preconditions:** A notification exists for the user.
- **Trigger:** The user selects a notification.
- **Main success scenario:**
  1. Selecting the notification takes the user straight to what raised it — the incomplete module, the reporting period, the invoice.
- **Business rules:** A notice saying something is missing but not where converts far worse than one that lands the user on the screen that fixes it.
- **Related FRs:** FR-162
- **Related UCs:** UC-39, UC-165, UC-169

### UC-167 — Mark a notification read or dismiss it

- **Primary actor:** CA
- **Module:** Notifications
- **Preconditions:** A notification exists for the user.
- **Trigger:** The user has handled or read the item.
- **Main success scenario:**
  1. The user marks the item read, or dismisses one they have already handled.
- **Business rules:** Read state is held per user, so one recipient of an organization-wide notice reading it does not clear it for their colleagues.
- **Related FRs:** FR-161
- **Related UCs:** UC-165, UC-174

### UC-168 — Set own notification preferences

- **Primary actor:** CA
- **Module:** Notifications
- **Preconditions:** The user is authenticated; a category catalogue exists (UC-176).
- **Trigger:** The user opens notification preferences.
- **Main success scenario:**
  1. The user chooses, per notification category, whether it reaches them in-app, by email, by both, or not at all.
- **Business rules:** Preferences sit on the user profile (UC-13) and follow the user across organizations. Transactional categories — security, account, invoice delivery, payment failure, service restriction, and the advisor access notices — are shown as mandatory, because a user should not be able to opt out of being told their card was declined. FR-163 names five and is the authority for the list (project owner, 5 Oct 2026, task 182, 182/130).
- **Related FRs:** FR-9, FR-163
- **Related UCs:** UC-13, UC-125, UC-131, UC-176

### UC-169 — Notify that a report still requires updating

- **Primary actor:** SYS
- **Module:** Notifications
- **Stakeholders and interests:** Users with edit access — receive the notice; Organization Administrator — sees the same picture through UC-67.
- **Preconditions:** A reporting period is open and mandatory disclosures remain unanswered or validation findings unresolved.
- **Trigger:** Evaluation of the validation rollup while the condition holds; repeats at a configured interval.
- **Main success scenario:**
  1. The system notifies the users with edit access.
  2. The notice names the specific modules and fields outstanding rather than saying only that the report is incomplete.
- **Business rules:** The named list comes from the validation rollup (UC-38), which already computes it. The notice repeats at a configured interval and stops when the report is complete; there is no escalation chain and no per-notification assignment.
- **Related FRs:** FR-164, FR-167
- **Related UCs:** UC-38, UC-67, UC-166, UC-172, UC-173, UC-175, UC-176

### UC-170 — Notify that a reporting deadline is approaching

- **Primary actor:** SYS
- **Module:** Notifications
- **Preconditions:** The period carries a due date (UC-56).
- **Trigger:** Each configured lead time before the due date.
- **Main success scenario:**
  1. The system notifies at configured lead times, stating the date, the days remaining and the current completion state.
- **Alternate flows:** Nothing is sent where the report is already complete and validated.
- **Business rules:** A reminder that fires regardless of state trains users to ignore the channel. **Amended 5 Oct 2026** (project owner, task 182, 182/132, 182/133): each lead time is its own notice, and days remaining is whole calendar days from today's date, read in the due date's own timezone, to the due date, negative when overdue; UC-206 counts the same way.
- **Related FRs:** FR-165, FR-167
- **Related UCs:** UC-38, UC-56, UC-176

### UC-171 — Notify that a regulatory or template change requires a report update

- **Primary actor:** SYS
- **Module:** Notifications
- **Stakeholders and interests:** Affected organizations — must know what the change obliges.
- **Preconditions:** A taxonomy or template version change (UC-75, UC-78), an applicability threshold change (UC-81), or an emission factor update (UC-80) means an existing report must be reviewed or re-exported.
- **Trigger:** Any of those platform-side changes.
- **Main success scenario:**
  1. The system notifies the affected organizations, naming the change and what it obliges.
- **Business rules:** This is the mechanised form of UC-79. **Amended 5 Oct 2026** (project owner, task 182, 182/135, 182/136, 182/137): the notice reaches the members of an affected organization with edit access; the three kinds of change share one optional category; and an applicability threshold change obliges the organizations whose reports' applicability outcome it changes, found by evaluating the old and the new rule over their stored B1 answers.
- **Related FRs:** FR-70, FR-166
- **Related UCs:** UC-75, UC-78, UC-79, UC-80, UC-81

### UC-172 — Deliver a notification in-app

- **Primary actor:** SYS
- **Module:** Notifications
- **Preconditions:** A notification has been raised for one or more recipients.
- **Trigger:** Dispatch of a notification on the in-app channel.
- **Main success scenario:**
  1. The system writes the notification to each recipient's notification centre.
  2. The system updates their unread count.
- **Business rules:** In-app delivery depends on no external provider, so it is the channel that still works when the email provider is down.
- **Related FRs:** FR-160, FR-168
- **Related UCs:** UC-165, UC-174

### UC-173 — Deliver a notification by email

- **Primary actor:** SYS
- **Module:** Notifications
- **Preconditions:** A notification has been raised; the recipient's contact address and **email language** are known (amended 23 Sep 2026, task 52.3: the email language is a setting of its own, `architecture.md` §12.5.6's task-52.3 row (3)).
- **Trigger:** Dispatch of a notification on the email channel.
- **Main success scenario:**
  1. The system sends the notification to the recipient's contact address.
  2. The message is rendered in that recipient's own email language — chosen on S-27 apart from the interface's, and starting as it.
  3. Delivery runs through an email provider reached behind the standard provider adapter.
- **Business rules:** Email exists because the target user is an SME owner who does not log in between reporting sessions and would otherwise never see an in-app notice at all. Optional-category emails carry a working unsubscribe link.
- **Related FRs:** FR-169
- **Related UCs:** UC-14, UC-168, UC-174

### UC-174 — Record delivery outcome and handle a failed send

- **Primary actor:** SYS
- **Module:** Notifications
- **Stakeholders and interests:** Organization Administrator — is surfaced a suppressed recipient.
- **Preconditions:** A dispatch has been attempted (UC-172, UC-173).
- **Trigger:** Completion or failure of a dispatch.
- **Main success scenario:**
  1. The system records, per notification and recipient, the channel used, the dispatch timestamp, the outcome, and — for in-app — whether it was read.
- **Exception flows:** A transient failure is retried on a bounded schedule; an address that hard-bounces is suppressed and surfaced to the Organization Administrator.
- **Business rules:** A silently undeliverable address is otherwise indistinguishable from a person ignoring their notices.
- **Related FRs:** FR-160, FR-170, FR-171
- **Related UCs:** UC-131, UC-167, UC-172, UC-173

### UC-175 — Send a manual reminder to a user

- **Primary actor:** OA
- **Module:** Notifications
- **Preconditions:** A specific user has an outstanding report. An outstanding report is one of the organization's reports still open — not locked, ready to file or filed — until task 41.3's completion rollup can say what is outstanding in it. The user is any active member but the Administrator sending the reminder, whatever their role (project owner, 22 Sep 2026, task 50.3).
- **Trigger:** The Administrator prompts the user without waiting for the next scheduled notice.
- **Main success scenario:**
  1. The Administrator selects the user and the report and optionally adds a note. Nothing assigns a report to a person, so the report is chosen.
  2. The reminder goes out through the same mechanism and is recorded the same way.
- **Business rules:** Using the common mechanism keeps the delivery history from fragmenting. **Each reminder is a notice of its own**, so a second one carries its own note rather than folding into the first.
- **Related FRs:** FR-173
- **Related UCs:** UC-67, UC-169, UC-172, UC-173, UC-174

### UC-176 — Maintain notification categories and templates

- **Primary actor:** PA
- **Module:** Notifications
- **Preconditions:** An elevated session.
- **Trigger:** A notice must be added, reclassified, retimed or reworded.
- **Main success scenario:**
  1. The Administrator maintains the category catalogue — default channels, transactional-or-optional classification, deadline lead times, and the interval at which an outstanding-report notice repeats.
  2. The Administrator authors the in-app and email templates per locale.
  3. Changes are published on the same publication mechanism as the rest of the platform's content (UC-71, UC-72).
- **Business rules:** Adding a notice or changing its wording is configuration, not a release.
- **Related FRs:** FR-173
- **Related UCs:** UC-71, UC-72, UC-168, UC-169, UC-170

### UC-177 — Evaluate the platform before registering

- **Primary actor:** VI (Visitor)
- **Module:** Public tier
- **Stakeholders and interests:** Prospective customer — wants to know whether the platform produces the report they are obliged or asked to produce, before spending an email address on it; platform — wants the free tier's on-ramp to be reachable without a sign-up wall.
- **Preconditions:** None. No account and no session exist.
- **Trigger:** A person arrives at the platform's public address.
- **Main success scenario:**
  1. The visitor reads what the platform produces, what it costs, and what is asked of them.
  2. The visitor proceeds to registration (UC-01, UC-02), or leaves.
- **Postconditions:** None on the platform. Nothing is stored against the visitor, and NFR-30 keeps personal data out of the analytics that would otherwise record the visit.
- **Business rules:** This is the only screen `architecture.md` §14.2 permits to be cached by the framework, because it is the only tenant-independent one; the same section prohibits `"use cache"` everywhere a tenant is in scope.
- **Related FRs:** FR-204
- **Related UCs:** UC-01, UC-02, UC-178, UC-180

### UC-178 — Read a published legal document

- **Primary actor:** VI (Visitor); available to every authenticated actor through the footer
- **Module:** Public tier
- **Stakeholders and interests:** Reader — wants to know what is being agreed to and how personal data is handled; platform — is obliged to say so before collecting anything.
- **Preconditions:** None.
- **Trigger:** The reader follows a legal link, from the public site or from the footer of any screen.
- **Main success scenario:**
  1. The reader opens the terms of service, the privacy notice or the cookie policy.
  2. The reader reads a plain-language summary and, beneath it, the formal text.
- **Postconditions:** None on the platform.
- **Business rules:** The information duty is discharged **where personal data is collected**, which is registration (UC-01) — so this use case is a precondition of a lawful registration path rather than a companion to it. GDPR Article 13 and Law No. 195/2024 (applicable 23 August 2026) are the obligation; NFR-5 is where the platform holds it. The three documents are one set with one navigation, so a reader who arrives at the cookie policy can see the other two.
- **Related FRs:** FR-205
- **Related UCs:** UC-01, UC-179, UC-177

### UC-179 — Set the cookie choice

- **Primary actor:** VI (Visitor)
- **Module:** Public tier
- **Stakeholders and interests:** Reader — wants to know what is set before it is set, and to change their mind later; platform — must not set non-essential storage it has not disclosed, and must be able to show that the reader was told.
- **Preconditions:** None.
- **Trigger:** The reader's first visit to the tenant site, or the first after the cookie policy changes; or the reader opens *Cookie settings* from a footer or from the cookie policy (project owner, 23 Oct 2026, task 223, `design_spec.md` OQ-27).
- **Main success scenario:**
  1. The visitor is shown, in a banner that blocks nothing, that the site sets only the cookies it needs.
  2. There are no non-essential categories to accept or decline: the settings show one, *Necessary*, always on (OQ-23, OQ-27).
  3. The visitor answers — *I understand*, or *Save* in the settings — or opens the cookie policy for the detail.
  4. The answer is recorded, and the banner is not shown again until the cookie policy changes.
- **Postconditions:** The answer is recorded in a cookie and in a server row holding the cookie policy version and the moment, naming the account when the reader is signed in, and kept 12 months (project owner, 23 Oct 2026, task 223, `design_spec.md` OQ-27). Nothing optional is set, so the answer records that the reader was told; it is not a consent. The finding of `design_spec.md` OQ-23 (10 Sep 2026) still stands: the platform sets no non-essential storage. Every one of its ten cookies is strictly necessary (seven on 10 Sep 2026; task 155 added `easyesg_setup_grant` on 14 Sep 2026, task 223 `easyesg_cookie_choice` on 23 Oct 2026 and task 308 `easyesg_registration_grant` on 28 Dec 2026), and so is the browser storage that is not a cookie — three session-storage stores, the autosave queue in IndexedDB and the console's sidebar choice in `localStorage` (`design_spec.md` OQ-27, amended 26 Oct 2026) — and strictly necessary storage requires information rather than consent. The inventory's single source is FR-206 (behaviour 5), so the count is cited rather than re-derived. This re-opens as a new question the moment any non-essential storage is added, and the consent mechanism must ship in the same change as the storage.
- **Business rules:** What the application actually sets is a factual claim the screen makes about shipped code, not a template sentence; the prototype's "What we do not set" section has to be true of the build.
- **Related FRs:** FR-206
- **Related UCs:** UC-178

### UC-180 — Browse the help centre

- **Primary actor:** VI (Visitor); the same screen serves CA signed in
- **Module:** Public tier
- **Stakeholders and interests:** Reader — wants guidance for the task in hand; platform — wants a support question answered before it is asked.
- **Preconditions:** Published help content exists (UC-71, UC-72).
- **Trigger:** The reader opens help, from the public site or from any screen's help affordance.
- **Main success scenario:**
  1. The reader browses articles grouped by what they are doing.
  2. The reader opens one (UC-181), or contacts support (UC-182).
- **Postconditions:** A search the reader made is recorded with nothing naming them, and so is what they say nothing answered — kept twelve months, then purged — for UC-236 (task 232). **Amended 3 Dec 2026** (Stage 4's close review), which found *None on the platform* standing after tasks 230 … 232.
- **Business rules:** **UX-109** (WCAG 2.2, Consistent Help) puts help in the same place on every screen, so this screen has one entry affordance and it does not move. Articles are the FR-61 configuration store's published entries, so a wording correction reaches the reader without a release; an unpublished version has no address.
- **Related FRs:** FR-61
- **Related UCs:** UC-71, UC-72, UC-181, UC-182, UC-236, UC-237

### UC-181 — Read a published help article

- **Primary actor:** VI (Visitor); the same screen serves CA signed in
- **Module:** Public tier
- **Stakeholders and interests:** Reader — wants one question answered in terms they use; platform — wants the article to name the module it belongs to, so the answer lands somewhere.
- **Preconditions:** The article is published in the reader's locale, or a fallback locale is available (FR-64).
- **Trigger:** The reader selects an article, or arrives on a deep link.
- **Main success scenario:**
  1. The reader reads the article in the active locale.
  2. The reader returns to the help centre, follows the article into the product, or contacts support.
- **Postconditions:** A reading of the article is counted, naming no reader (task 230), and a reader's answer to *Did this answer your question?* adds to the month's counts (task 231); both are kept with no limit. **Amended 3 Dec 2026** (Stage 4's close review), which found *None on the platform* standing. A locale fallback is reported (FR-64), which applies to FR-61 content because catalogue gaps fail the build instead.
- **Business rules:** Articles are written for people who run a business, not for people who read standards. No article may carry an internal identifier — `FR-`, an enum member, a taxonomy element key — under the user-facing-text rule.
- **Related FRs:** FR-61
- **Related UCs:** UC-180, UC-182, UC-71

### UC-182 — Contact support

- **Primary actor:** VI (Visitor); the same screen serves CA signed in
- **Module:** Public tier
- **Stakeholders and interests:** Reader — has a question the published guidance does not answer; platform — needs the request to arrive somewhere with a reference, since UC-85 presupposes exactly that.
- **Preconditions:** None.
- **Trigger:** The reader cannot resolve their question from the help centre.
- **Main success scenario:**
  1. The reader states their question.
  2. The request reaches support.
- **Postconditions:** A support request exists with a ticket reference, which UC-85 depends on; this use case has provided it since 30 Oct 2026 (task 77; FR-212).
- **Business rules:** **The channel is a form posting to the API** (decided 30 Oct 2026, project owner, task 77.1; `architecture.md` §12.5.6's task-77 row): the request is recorded, given a reference the reader quotes, and delivered to the support address through the outbox; support replies from its own mailbox. Five requests in fifteen minutes per sender. **Amended 5 Oct 2026** (project owner, task 182, 182/123): a data-subject request (FR-207) reaches the platform through this use case, and its ticket reference starts the request's 30 days. **Amended 14 Dec 2026** (project owner, task 196): once carried out, support records it on A-22 from its ticket — what was disclosed, corrected or erased, what was kept, and when. **And the same day** (project owner, task 197): support carries an erasure out from the same row, for whoever sent the request, and it records itself. **And an export** (project owner, task 198): from the same row support downloads the sender's own data as a file, which records the request, and sends it with its reply.
- **Related FRs:** FR-212
- **Related UCs:** UC-85, UC-180, UC-181

### UC-196 — Create an advisor organization

- **Primary actor:** AD
- **Module:** Advisor organization
- **Preconditions:** The user holds a verified account.
- **Trigger:** An accounting or consulting firm sets itself up on the platform.
- **Main success scenario:**
  1. The verified user creates an organization of the advisor type.
  2. The system grants the creating user the Advisor Administrator role over it.
- **Business rules:** Mirrors D-1 — the founding user administers what they create. The organization is created against the same generic relationship model as a direct SME organization (FR-14, UC-49); what differs is the relationship type it may hold, not its schema. **Amended 5 Oct 2026** (project owner, task 182, 182/2, 182/8): the Advisor Administrator is the Organization Administrator of an organization of the advisor type, not a role of its own, and the organization records its own type in a column. An advisor organization produces no reports of its own and therefore holds no reporting entities and no reporting periods.
- **Related FRs:** FR-190
- **Related UCs:** UC-49, UC-197, UC-198

### UC-197 — Manage advisor staff and their client scope

- **Primary actor:** AD
- **Module:** Advisor organization
- **Preconditions:** An advisor organization exists.
- **Trigger:** The firm adds a colleague, or changes which clients an existing colleague handles.
- **Main success scenario:**
  1. The Advisor Administrator invites a colleague into the advisor organization.
  2. The Administrator sets, per staff member, which clients on the roster that person may enter.
  3. The scope is enforced when the staff member attempts to switch into a client.
- **Business rules:** A firm with fifteen accountants does not give each of them access to all twenty-five clients, and confidentiality between engagements is frequently a contractual obligation rather than a preference. Scope is enforced at the point of switching (UC-205), not by hiding entries in the interface.
- **Related FRs:** FR-191
- **Related UCs:** UC-15, UC-60, UC-199, UC-205

### UC-198 — Request access to a client organization

- **Primary actor:** AD
- **Module:** Client relationship
- **Preconditions:** An advisor organization exists.
- **Trigger:** The firm begins an engagement with a client company.
- **Main success scenario:**
  1. The Advisor Administrator identifies the client by registered email or by a code the client supplied.
  2. The system creates a relationship in `pending` state.
  3. The system notifies the client's Organization Administrator (UC-211).
- **Business rules:** A pending relationship confers no access of any kind; nothing of the client's is readable until the request is granted. Per D-15 the advisor requests and the client grants — there is no path by which a firm attaches itself to an organization. **Amended 5 Oct 2026** (project owner, task 182, 182/145, 182/146): the client is identified by an Organization Administrator's account email or by a single-use, expiring code that Organization Administrator generated on S-16; the answer is the same whether or not anything matched, and only a match creates the pending relationship. A firm with a relationship to that client pending or active is refused; after a decline, a revocation, an expiry or an ending it may ask again, and the earlier outcomes stay as records.
- **Related FRs:** FR-192
- **Related UCs:** UC-201, UC-202, UC-211

### UC-199 — View the client roster and relationship status

- **Primary actor:** AD
- **Module:** Client relationship
- **Preconditions:** An advisor organization exists.
- **Trigger:** The firm reviews its portfolio.
- **Main success scenario:**
  1. The Advisor Administrator sees every client organization the firm has requested or been granted access to.
  2. Each entry shows relationship state — `pending`, `active`, `revoked`, `expired`, `declined`, `ended` (amended 5 Oct 2026, 182/140) — the granted entity scope, the expiry date where one was set, and, for an `active` entry only, the client's own plan (182/151).
- **Business rules:** This roster is what the Advisor plan's client quota is counted against (UC-209).
- **Related FRs:** FR-193
- **Related UCs:** UC-197, UC-205, UC-209

### UC-200 — End an engagement from the advisor side

- **Primary actor:** AD
- **Module:** Client relationship
- **Preconditions:** An active or pending relationship exists with the client.
- **Trigger:** The engagement ends.
- **Main success scenario:**
  1. The Advisor Administrator removes the client from the roster.
  2. The system terminates the relationship without requiring an action from the client.
- **Business rules:** The advisor's historical contributions inside that client remain attributed in the client's change history (UC-47). Ending an engagement must not erase who entered which figure, for the same reason removing a member does not (UC-63). **Amended 5 Oct 2026** (project owner, task 182, 182/140, 182/143): the relationship takes the state `ended`, a pending request withdrawn takes it too, the client's Organization Administrators are told of it (UC-211), and an advisor session inside ends at its next action as for UC-203.
- **Related FRs:** FR-194
- **Related UCs:** UC-47, UC-63, UC-203

### UC-201 — Review and grant an advisor access request

- **Primary actor:** OA
- **Module:** Advisor access
- **Preconditions:** A pending advisor relationship exists against the organization.
- **Trigger:** The Organization Administrator is notified that a firm has requested access.
- **Main success scenario:**
  1. The Administrator reviews the request — which firm, requested by whom, when.
  2. The Administrator selects which reporting entities the grant covers.
  3. The Administrator optionally sets a date on which the grant expires automatically. The date is a calendar date in the organization's timezone, its last day included, and a date before today is refused (amended 5 Oct 2026, 182/142).
  4. The system activates the relationship within that scope.
- **Business rules:** **The default scope is no entities.** The Administrator selects what to open rather than deselecting what to withhold, so a grant made carelessly is an empty grant rather than a total one. D-15 governs. **Amended 5 Oct 2026** (project owner, task 182, 182/141): the Administrator may change the scope and the expiry of an active grant at any time, and the firm is told.
- **Related FRs:** FR-195
- **Related UCs:** UC-198, UC-204, UC-210

### UC-202 — Decline an advisor access request

- **Primary actor:** OA
- **Module:** Advisor access
- **Preconditions:** A pending advisor relationship exists against the organization.
- **Trigger:** The Administrator does not want the requesting firm to have access.
- **Main success scenario:**
  1. The Administrator declines the request, optionally stating a reason.
  2. The system records the decline and returns the outcome to the requesting firm (UC-211).
- **Business rules:** A declined request is recorded rather than deleted, so repeated unsolicited requests from the same firm are visible as a pattern rather than as a series of isolated events.
- **Related FRs:** FR-196
- **Related UCs:** UC-198, UC-211

### UC-203 — Revoke advisor access

- **Primary actor:** OA
- **Module:** Advisor access
- **Preconditions:** An active advisor relationship exists.
- **Trigger:** The organization ends the engagement, or withdraws access mid-engagement.
- **Main success scenario:**
  1. The Administrator revokes the relationship.
  2. The system withdraws access at the advisor's next request.
  3. Any advisor session currently inside the organization is terminated at its next action, with the reason shown. Terminated means that the session acts for no organization — every request that would act for one is refused with the reason until the user chooses another — and the user, still signed in, lands on the choose-organization screen S-37 (amended 5 Oct 2026, 182/143; amended 4 Dec 2026, `architecture.md` §12.5.6's task-267 row (5)).
- **Business rules:** Revocation takes effect on the next request rather than at the next login, matching the immediacy rule already applied to a role downgrade (UC-62). A firm removed mid-engagement loses access at once.
- **Related FRs:** FR-197
- **Related UCs:** UC-62, UC-63, UC-200, UC-204

### UC-204 — View advisor access alongside direct members

- **Primary actor:** OA
- **Module:** Advisor access
- **Preconditions:** The user administers the organization.
- **Trigger:** The Administrator asks who can reach the organization's data.
- **Main success scenario:**
  1. The Administrator sees direct members as in UC-59.
  2. The Administrator sees, in the same place, any advisor organizations holding access, with granted scope, expiry, and the individual advisor users currently able to enter.
- **Business rules:** "Who can see our ESG data" must have a single, complete answer; an access path that does not appear on this screen is an access path the client cannot govern. Advisor access is presented distinctly from direct membership rather than merged into UC-59's list, because a firm and a person are revoked by different actions.
- **Related FRs:** FR-198
- **Related UCs:** UC-59, UC-201, UC-203

### UC-205 — Switch into a client organization

- **Primary actor:** AD
- **Module:** Advisor workspace
- **Preconditions:** An active, unexpired relationship exists with the client, and the acting staff member is within its scope (UC-197).
- **Trigger:** An advisor user opens a client's report.
- **Main success scenario:**
  1. The advisor user selects a client from the roster.
  2. The system verifies the relationship is active, unexpired, and within the staff member's own scope.
  3. The system sets the tenant context to that single client organization.
  4. The user works in that client's context with Reporting Contributor rights over the entities the grant covers.
- **Business rules:** Mechanically this is UC-16 with membership resolved through the relationship rather than through a direct membership record — the single extension point on which the whole advisor group rests. The tenant context resolves to **exactly one** organization, so no isolation exception arises (D-15). Actions taken here are attributed to the advisor user in the client's change history (UC-47), not to the client. **Amended 5 Oct 2026** (project owner, task 182, 182/144, 182/139): the Advisor Administrator is bound by no staff scope and may enter every active client, a staff member's scope defaulting to no client; the entity scope is enforced by an entity dimension of the row-security policy, bound per request. **Amended 3 Dec 2026** (project owner, task 117; `architecture.md` §12.5.6's task-117 row (3), (5)): step 4's rights are the person's role in the firm carried into the client — the Advisor Administrator and an editor hold edit rights, a viewer view-only rights, and no one the client's Organization Administrator rights; a person reaching the client through two firms holds the higher role over the union of the grants, and a direct membership of the client wins over any relationship. The check of step 2 is made again on every request, so a relationship that closes ends a session inside the client at its next action.
- **Related FRs:** FR-199
- **Related UCs:** UC-16, UC-18, UC-47, UC-197

### UC-206 — View the consolidated client status board

- **Primary actor:** AD
- **Module:** Advisor workspace
- **Preconditions:** At least one active client relationship exists.
- **Trigger:** The firm plans its work across the filing season.
- **Main success scenario:**
  1. The Advisor Administrator opens the board.
  2. The system presents, for every active client, each reporting entity and open period with its due date, days remaining, completion percentage and validation state.
- **Business rules:** This is the capability the Advisor plan is sold on: a firm carrying twenty-five clients through a filing season needs one screen answering which of them is behind, and reaching that answer by entering twenty-five organizations in turn is precisely the work the plan removes. **Assembled by iterating the roster and running an ordinary scoped query per client, aggregated in the application** — never by a query spanning tenants and never through a privilege that bypasses the isolation predicate (D-15). Completion and validation figures are the same rollup UC-38 already computes.
- **Related FRs:** FR-200
- **Related UCs:** UC-38, UC-56, UC-67, UC-170, UC-199

### UC-207 — Export the consolidated client status board

- **Primary actor:** AD
- **Module:** Advisor workspace
- **Preconditions:** The board is available to the acting user.
- **Trigger:** The firm wants the portfolio status outside the platform.
- **Main success scenario:**
  1. The Advisor Administrator exports the board as a spreadsheet.
- **Business rules:** The export carries **status and deadline metadata only — never disclosure content**, so a single file cannot become an unintended aggregation of several clients' report data. Exporting a client's report itself remains UC-42 and UC-43, performed inside that client's context.
- **Related FRs:** FR-201
- **Related UCs:** UC-42, UC-43, UC-206

### UC-208 — Define the Advisor plan and its entitlement keys

- **Primary actor:** BO
- **Module:** Plan catalogue
- **Preconditions:** The plan catalogue is available.
- **Trigger:** The advisor capability is made sellable.
- **Main success scenario:**
  1. The Billing Operator defines the Advisor plan as a plan version (UC-89, UC-92).
  2. The Operator sets its advisor-scoped entitlement keys: maximum clients on the roster, advisor staff seats, access to the consolidated board and its export.
  3. The Operator sets its price per currency and cycle (UC-91).
- **Business rules:** Per **D-16**, every key in this plan is evaluated on the advisor organization. **No key in this plan raises the entitlements of any client organization**: a client on Free remains on Free, including while the advisor is working inside it. Sponsorship — an advisor plan lifting its clients' entitlements — would require the entitlement resolver to accept a relationship as a further override source, and is deferred (section 7.1).
- **Related FRs:** FR-202
- **Related UCs:** UC-89, UC-90, UC-91, UC-92, UC-148

### UC-209 — View the advisor plan, client quota and invoices

- **Primary actor:** AD
- **Module:** Advisor billing
- **Preconditions:** The advisor organization holds a subscription.
- **Trigger:** The firm checks what it holds, has used, and owes.
- **Main success scenario:**
  1. The Advisor Administrator sees the plan version in force, the roster count against the client quota, and staff seats used.
  2. The Administrator sees the firm's own invoice history.
- **Business rules:** The firm receives **one invoice for its own subscription** rather than being drawn into its clients' billing, which is the practical reason an accounting firm holds an account at all. Subscription lifecycle actions themselves reuse UC-96 onward unchanged; nothing in the advisor domain duplicates them.
- **Related FRs:** FR-202
- **Related UCs:** UC-65, UC-66, UC-96, UC-132, UC-199

### UC-210 — Expire an advisor relationship at its end date

- **Primary actor:** SYS
- **Module:** Advisor access
- **Preconditions:** The relationship carries an expiry date set under UC-201.
- **Trigger:** The expiry date is reached.
- **Main success scenario:**
  1. The system ends the relationship on that date without any human action.
  2. The system notifies both the client and the firm in advance and on expiry.
- **Business rules:** An engagement that quietly outlives its contract is the most likely way advisor access becomes stale access, and an expiry that has to be remembered by a person is an expiry that will not happen. Runs on the common notification mechanism (UC-172, UC-173) like every other producer. **Amended 5 Oct 2026** (project owner, task 182, 182/142, 182/154): the expiry date is a calendar date in the organization's timezone with its last day included, and the advance notices come at lead times held in configuration, initially 14 days and 1 day.
- **Related FRs:** FR-203
- **Related UCs:** UC-201, UC-172, UC-173

### UC-211 — Notify the client administrator of an advisor request and its outcome

- **Primary actor:** SYS
- **Module:** Advisor access
- **Preconditions:** An advisor relationship changes state.
- **Trigger:** A firm requests access, or a request is granted, changed, declined or revoked, or an engagement is ended by the firm (amended 5 Oct 2026, 182/141, 182/140).
- **Main success scenario:**
  1. The system notifies the client's Organization Administrator that a firm has requested access.
  2. The system notifies the requesting firm of the grant, change, decline or revocation, and the client's Organization Administrators of an ending by the firm (amended 5 Oct 2026, 182/154).
- **Business rules:** Classified **transactional**, so it is never suppressed by a notification preference (UC-168): a person cannot opt out of being told that an outside firm asked to read their company's data. Runs on the common notification mechanism (UC-172, UC-173).
- **Related FRs:** FR-203
- **Related UCs:** UC-168, UC-172, UC-173, UC-198, UC-201, UC-202, UC-203

### UC-216 — Create a monitoring organization

- **Primary actor:** MO
- **Module:** Monitoring organization
- **Preconditions:** The user holds a verified account.
- **Trigger:** A bank, or a buyer, sets itself up on the platform to follow its client companies.
- **Main success scenario:**
  1. The verified user creates an organization of the monitoring type.
  2. The system grants the creating user the Monitoring Organization Administrator role over it.
- **Business rules:** Mirrors D-1 and UC-196 — the founding user administers what they create. The organization is created against the same generic relationship model as a direct SME organization (FR-14, UC-49); what differs is the relationship type it may hold, not its schema. As for the Advisor Administrator (182/2, 182/8), the Monitoring Organization Administrator is the Organization Administrator of an organization of its own type, not a role of its own, and the organization records that type. **It holds no reporting entities and no periods of its own**, as an advisor firm does not (`functional_requirements.md` OQ-16, closed 7 Dec 2026).
- **Related FRs:** FR-213
- **Related UCs:** UC-49, UC-196, UC-217, UC-218

### UC-217 — Manage officers and their assigned clients

- **Primary actor:** MO
- **Module:** Monitoring organization
- **Preconditions:** A monitoring organization exists.
- **Trigger:** The monitor adds a colleague, or changes which clients an existing officer follows.
- **Main success scenario:**
  1. The Monitoring Organization Administrator invites a colleague into the monitoring organization, or removes one, or changes their role.
  2. The Administrator may limit the officer to **assigned clients**, choosing which clients on the roster they follow.
  3. The limit is enforced wherever the officer reads: the officer's board and combined numbers cover only their assigned clients, and the officer cannot open any other client's report (UC-230).
- **Business rules:** Mirrors UC-197, with one difference the owner chose: **by default an officer sees all clients**, and the Administrator limits rather than opens (UC-197's default is none). The Administrator is bound by no officer scope and sees every client, as the Advisor Administrator does (182/144). The limit is enforced at the point of reading, by the server, and not by hiding entries in the interface. **An officer works the clients assigned to them** — reads, downloads, exports, asks for and changes report requests, reminds — while adding and ending clients and managing officers are the Administrator's (`functional_requirements.md` OQ-17, closed 7 Dec 2026).
- **Related FRs:** FR-214
- **Related UCs:** UC-15, UC-60, UC-197, UC-219, UC-228, UC-229, UC-230

### UC-218 — Add a client and request access

- **Primary actor:** MO
- **Module:** Monitored-client relationship
- **Preconditions:** A monitoring organization exists.
- **Trigger:** The monitor begins to follow a client company.
- **Main success scenario:**
  1. The Monitoring Organization Administrator gives the company's easyESG organization name and an Organization Administrator's email *(amended 7 Dec 2026: the IDNO no longer identifies)*.
  2. The system creates a relationship in `pending` state.
  3. If the company is on the platform, its Organization Administrator receives the request (UC-235).
  4. If it is not, the email invites the company to register, and the request is waiting once the organization exists.
- **Business rules:** A pending relationship confers no access of any kind; **nothing is shared until the client's Organization Administrator grants** (UC-221). Per D-17 the monitor requests and the client grants — there is no path by which a monitor attaches itself to an organization. **The name and the address must both match**, the name compared folded; a request matching nothing waits and binds when an organization of that name has the address as an active Organization Administrator; the advisor's one-open-relationship rule and 24-hour throttle carry over, invitations are capped per day, and the answer says whether the request reached a company or invited one (`functional_requirements.md` OQ-15, closed 7 Dec 2026).
- **Related FRs:** FR-215
- **Related UCs:** UC-198, UC-219, UC-221, UC-222, UC-235

### UC-219 — View the client roster and relationship status

- **Primary actor:** MO
- **Module:** Monitored-client relationship
- **Preconditions:** A monitoring organization exists.
- **Trigger:** The monitor reviews the companies it follows.
- **Main success scenario:**
  1. The Administrator sees every client company the monitor has added or been granted access to; an officer sees the clients assigned to them (UC-217).
  2. Each entry shows its relationship state — `pending`, `active`, `revoked`, `expired`, `declined`, `ended` — the date on which the grant ends where one was set, and, for a pending request to a company not yet registered, that the company has not registered.
- **Business rules:** The states are the advisor roster's (UC-199), carried over whole. The roster names a client the monitor has no access to by its organization name only. It shows no plan, because no monitoring plan exists yet (`use_cases.md` §7.1).
- **Related FRs:** FR-216
- **Related UCs:** UC-199, UC-217, UC-218, UC-225

### UC-220 — End a relationship from the monitor's side

- **Primary actor:** MO
- **Module:** Monitored-client relationship
- **Preconditions:** An active or pending relationship exists with the client.
- **Trigger:** The monitor stops following the client, or withdraws a request the client has not answered.
- **Main success scenario:**
  1. The Administrator removes the client from the roster.
  2. The system terminates the relationship without requiring an action from the client.
  3. The system removes the monitor's shared figures for that client (UC-234).
- **Business rules:** The relationship takes the state `ended`, as a withdrawn pending request does (UC-200). An officer's session inside ends at its next action, as for UC-203. The client's Organization Administrators are told (UC-235). What the monitor has already taken out of the platform — a downloaded export, an Excel export of its own — is outside the platform and is not recalled.
- **Related FRs:** FR-217
- **Related UCs:** UC-200, UC-203, UC-234, UC-235

### UC-221 — Review and grant a monitoring access request

- **Primary actor:** OA
- **Module:** Monitoring access
- **Preconditions:** A pending monitoring relationship exists against the organization.
- **Trigger:** The Organization Administrator is notified that a monitoring organization has asked to follow the company's reporting.
- **Main success scenario:**
  1. The Administrator reviews the request — which monitoring organization, requested by whom, when.
  2. The Administrator optionally sets a date on which the access expires automatically.
  3. The system activates the relationship as **read-only**.
- **Business rules:** The grant is **read-only access to the whole report the client names** (UC-227) and nothing else: the monitor can never edit, file or export on the client's behalf (D-17). **Granting opens the relationship, not a report** — no report is readable until the client names one in answer to a request. A client may grant several monitoring organizations, each separately. The access lasts until revoked, with the optional end date as UC-201's expiry (a calendar date, the last day included). Unlike UC-201's grant it carries **no entity scope**: the bound is the one named report, and not a set of entities.
- **Related FRs:** FR-218
- **Related UCs:** UC-201, UC-218, UC-223, UC-224, UC-227

### UC-222 — Decline a monitoring access request

- **Primary actor:** OA
- **Module:** Monitoring access
- **Preconditions:** A pending monitoring relationship exists against the organization.
- **Trigger:** The Administrator does not want the requesting organization to follow the company's reporting.
- **Main success scenario:**
  1. The Administrator declines the request, optionally stating a reason.
  2. The system records the decline and returns the outcome to the monitoring organization (UC-235).
- **Business rules:** A declined request is recorded rather than deleted, so repeated unsolicited requests are visible as a pattern (UC-202).
- **Related FRs:** FR-218
- **Related UCs:** UC-202, UC-218, UC-235

### UC-223 — Revoke monitoring access

- **Primary actor:** OA
- **Module:** Monitoring access
- **Preconditions:** An active monitoring relationship exists.
- **Trigger:** The organization withdraws access at any time, or **the end date the client set arrives**.
- **Main success scenario:**
  1. The Administrator revokes the relationship.
  2. The system withdraws access at the monitor's next request.
  3. Any officer session currently inside the organization is terminated at its next action, with the reason shown.
  4. The system removes the monitor's shared figures for this client (UC-234).
- **Alternate path — expiry:** On the end date the system ends the relationship with no human action, at the start of the following day in the organization's timezone, and both sides are told in advance and on expiry (UC-235). Steps 2 to 4 follow.
- **Business rules:** Revocation takes effect **immediately**, on the next request and not at the next login, as UC-203 does. The relationship takes the state `revoked`, or `expired` where the date ended it. After it the monitor reads nothing of the client's, and its figures for that client are gone from its own board, table and totals.
- **Related FRs:** FR-219
- **Related UCs:** UC-203, UC-210, UC-221, UC-224, UC-234, UC-235

### UC-224 — View monitoring access beside members and advisors, and which officer opened a report

- **Primary actor:** OA
- **Module:** Monitoring access
- **Preconditions:** The user administers the organization.
- **Trigger:** The Administrator asks who can reach the organization's data, or who has looked at it.
- **Main success scenario:**
  1. The Administrator sees direct members (UC-59) and advisor organizations (UC-204) as before.
  2. In the same place, the Administrator sees each monitoring organization holding access — the report it may read, the end date where set, and the individual officers currently able to open it.
  3. The Administrator sees the record of openings: which officer of which monitoring organization opened which report, and when.
- **Business rules:** "Who can see our ESG data" must have a single, complete answer (UC-204), and **who has looked** is part of it. Each opening of a client's report by an officer is recorded by UC-230 and is visible to the client's Administrator. Monitoring access is presented distinctly from direct membership and from advisor access, because an organization and a person are revoked by different acts.
- **Related FRs:** FR-220
- **Related UCs:** UC-59, UC-204, UC-221, UC-223, UC-230

### UC-225 — Ask one or many clients for a report

- **Primary actor:** MO
- **Module:** Report requests
- **Preconditions:** At least one active relationship exists with a client.
- **Trigger:** The monitor needs a client's report for a year.
- **Main success scenario:**
  1. The Administrator selects one client, or many.
  2. The Administrator states the **year**, the **scope** (Basic or Comprehensive) and the **due date**.
  3. The system records a request for each client and tells each client's Organization Administrator (UC-235).
- **Business rules:** A request is what progress is measured against (UC-228): not started, in progress, filed, overdue. Asking many clients records one request per client, each answered separately. The scope is the report-level scope flag D-A names, whose values are Basic and Comprehensive.
- **Related FRs:** FR-221
- **Related UCs:** UC-192, UC-226, UC-227, UC-228, UC-235

### UC-226 — Change or withdraw a report request

- **Primary actor:** MO
- **Module:** Report requests
- **Preconditions:** A report request exists.
- **Trigger:** The monitor corrects what it asked for, or no longer needs it.
- **Main success scenario:**
  1. The Administrator changes the request's year, scope or due date, or withdraws it.
  2. The system tells the client's Organization Administrator (UC-235).
  3. On withdrawal the system removes the monitor's shared figures for that request (UC-234).
- **Business rules:** A change of the year or the scope that the named report no longer answers un-names it, ending its sharing; a change of the due date never does. The due date is a date in Chișinău (`functional_requirements.md` OQ-12, closed 7 Dec 2026).
- **Related FRs:** FR-221
- **Related UCs:** UC-225, UC-227, UC-234, UC-235

### UC-227 — Answer a report request by naming a report

- **Primary actor:** OA
- **Module:** Report requests
- **Preconditions:** An active monitoring relationship and a report request exist against the organization.
- **Trigger:** The Administrator is notified of the request.
- **Main success scenario:**
  1. The Administrator sees the request — the monitoring organization, the year, the scope and the due date.
  2. The Administrator **names one report** of the organization as the answer.
  3. The system starts sharing that report: its figures reach the monitor's copy (UC-234), and the monitor may open it read-only (UC-230).
  4. While the monitor has access, the client's report screen says that the named organization can see the report as it is filled in.
- **Business rules:** **One named report per request.** The monitor sees that report and no other, so a request for 2026 exposes no earlier year (D-17). The client may un-name the report, which ends the sharing for it and removes the monitor's figures (UC-234). The notice on the report screen is shown for as long as the access lasts, so no report is shared without its author knowing. The named report answers the request: its fiscal year is the request's and its scope the requested one or wider (`functional_requirements.md` OQ-12, closed 7 Dec 2026). The Administrator names it on S-16 (`design_spec.md` OQ-28, closed for it 7 Dec 2026).
- **Related FRs:** FR-222
- **Related UCs:** UC-221, UC-225, UC-230, UC-234

### UC-228 — View the portfolio progress board

- **Primary actor:** MO
- **Module:** Monitoring workspace
- **Preconditions:** At least one active relationship exists with a client and a request has been made of it.
- **Trigger:** The monitor reviews how its clients stand against what it asked.
- **Main success scenario:**
  1. The Administrator, or an officer, opens the board.
  2. The system presents, for each request: **awaiting answer**, **not started**, **in progress** with its completion percentage, **filed**, or **overdue**.
  3. The system presents the portfolio's counts of each, and every figure on it says whether it comes from a draft or from a filed report.
- **Business rules:** Progress is measured **against the request** — its year, scope and due date — and is **live**: a draft in progress is already an answer. The board of an officer limited to assigned clients (UC-217) covers only those. The board's completion percentage and filed mark come from the progress row the shared copy holds for each named report (`architecture.md` OQ-63, closed 17 Nov 2026); a request no report is named for reads *awaiting answer*, and one not filed past its due date in Chișinău *overdue* (`functional_requirements.md` OQ-12, closed 7 Dec 2026).
- **Related FRs:** FR-223
- **Related UCs:** UC-38, UC-206, UC-225, UC-233

### UC-229 — View the combined figures

- **Primary actor:** MO
- **Module:** Monitoring workspace
- **Preconditions:** At least one named report is shared with the monitor (UC-227).
- **Trigger:** The monitor wants the clients' numbers side by side and added up.
- **Main success scenario:**
  1. The Administrator, or an officer, opens the combined figures.
  2. The system shows a table with a row per client and a column per figure. **Every numeric figure in the standard is available**; the default columns are Scope 1 emissions, Scope 2 emissions, energy, water, waste, headcount and accidents.
  3. Each figure carries its state — **from a draft**, or **from a filed report**.
  4. The table's totals say **how many clients they cover and how much of the total comes from drafts**.
  5. The monitor sorts and filters.
- **Business rules:** The figures are **live**, drafts included (owner decision). They are read from rows that belong to the monitor's own tenant, never by a query that spans tenants (D-18). An officer's table and totals cover only their assigned clients. The default columns are a **recorded assumption** from conversations with prospective banks, to be revisited when a bank confirms (closed 17 Nov 2026, `functional_requirements.md` OQ-11); every other numeric figure can be added by the officer.
- **Related FRs:** FR-224
- **Related UCs:** UC-33, UC-228, UC-232, UC-234

### UC-230 — Open a client's report read-only

- **Primary actor:** MO
- **Module:** Monitoring workspace
- **Preconditions:** An active, unexpired relationship exists, a report is named for the monitor (UC-227), and the officer is within their assigned clients (UC-217).
- **Trigger:** An officer opens one client's report.
- **Main success scenario:**
  1. The officer selects a client from the roster, the board or the figures.
  2. The system verifies that the relationship is active and unexpired, that a report is named, and that the officer is within their scope.
  3. The system sets the tenant context to that single client organization, in a read-only role.
  4. The officer reads the named report as the client keeps it, drafts included.
  5. The system records the opening: which officer, of which monitor, which report, when.
- **Business rules:** Mechanically this is UC-205 — the same resolver, membership resolved through a relationship — in a role that can read and nothing else. **Access derives from two facts, membership of the monitor and the monitor's grant, and is stored nowhere else.** The session resolves to exactly one tenant, so no isolation exception arises (D-17, D-18). The officer sees the named report and no other, a bound the database holds (`architecture.md` OQ-62, closed 8 Dec 2026; §12.5.6's task-248 row (1)), and reads the whole of it, its change trail included (`functional_requirements.md` OQ-10, closed the same day). The monitor can never edit, file or export on the client's behalf. Each opening is visible to the client's Administrator (UC-224).
- **Related FRs:** FR-225
- **Related UCs:** UC-16, UC-205, UC-217, UC-224, UC-231

### UC-231 — Download a client's export

- **Primary actor:** MO
- **Module:** Monitoring workspace
- **Preconditions:** The conditions of UC-230 hold, and the client has made an export of the named report.
- **Trigger:** The officer wants the client's PDF or EFRAG Excel file.
- **Main success scenario:**
  1. The officer sees the exports that exist for the named report.
  2. The officer downloads one.
- **Business rules:** The monitor **downloads what exists**; it never creates an export on the client's behalf (UC-42, UC-43 stay the client's). The file is the one the client distributed, byte for byte (UC-44).
- **Related FRs:** FR-226
- **Related UCs:** UC-42, UC-43, UC-44, UC-230

### UC-232 — Export the board and the figures

- **Primary actor:** MO
- **Module:** Monitoring workspace
- **Preconditions:** The board or the combined figures are available to the acting user.
- **Trigger:** The monitor wants its portfolio outside the platform.
- **Main success scenario:**
  1. The Administrator, or an officer, exports the board and the figures to Excel.
- **Business rules:** Unlike UC-207's export, **this one carries figures**, because the figures are the monitor's own consented rows (D-18); each figure carries its state, and the totals their coverage. An officer's export covers only their assigned clients. The export is the monitor's own and is not an export of a client's report (UC-231).
- **Related FRs:** FR-227
- **Related UCs:** UC-207, UC-228, UC-229

### UC-233 — Send a reminder to late clients

- **Primary actor:** MO
- **Module:** Monitoring workspace
- **Preconditions:** At least one client is late against a request (UC-228).
- **Trigger:** The monitor wants to prompt the clients that are behind.
- **Main success scenario:**
  1. The Administrator, or an officer among their assigned clients, selects the late clients.
  2. They send a reminder.
  3. Each selected client is told (UC-235).
- **Business rules:** A reminder is manual and sits beside the schedule; the deadline notices (UC-170) also serve a monitor's due date (UC-235). It reaches the client's Organization Administrators and, where a report is named, the editors of its entity, at most once per request in 24 hours, with an optional note (`functional_requirements.md` OQ-13, closed 8 Dec 2026). An officer reminds only their assigned clients (OQ-17).
- **Related FRs:** FR-228
- **Related UCs:** UC-175, UC-228, UC-235

### UC-234 — Keep the shared figures in step

- **Primary actor:** SYS
- **Module:** Shared figures
- **Preconditions:** A monitoring relationship is active and a report is named against a request.
- **Trigger:** The client saves a numeric figure; access is granted or a report named; the client files or withdraws the filed mark; access is revoked, the request withdrawn or the report un-named; or the nightly check runs.
- **Main success scenario:**
  1. The client saves a numeric figure of the named report.
  2. The existing outbox and worker write the figure, within seconds, to a table that belongs to the monitor's tenant — client, request, taxonomy element, value, and whether it is from a draft or a filed report.
  3. When access is granted and a report named, the report's current figures are written.
  4. When access is revoked, the request withdrawn or the report un-named, the figures are removed.
  5. A nightly job compares the monitor's copy with the clients' own figures and reports any disagreement as an operational metric.
- **Business rules:** **D-18.** No query spans tenants and the row-level predicate is unchanged: the monitor's board, table and totals are ordinary tenant-scoped queries on its own rows, and the copy is the consent boundary. The nightly check reports and does not repair, on task 64's pattern. Only numeric figures are copied, beside one progress row per named report — its state, completion percentage and filed date (`architecture.md` OQ-63, closed 17 Nov 2026). "Within seconds" is p95 ≤ 10 s of the save's commit, NFR-111 (`non_functional_requirements.md` OQ-18, closed 8 Dec 2026).
- **Related FRs:** FR-229
- **Related UCs:** UC-35, UC-220, UC-223, UC-226, UC-227, UC-229

### UC-235 — Notify both sides of requests, outcomes, due dates and filing

- **Primary actor:** SYS
- **Module:** Monitoring access
- **Preconditions:** A monitoring relationship or a report request changes state, a due date approaches, or a named report is filed.
- **Trigger:** A monitor requests access, or access is granted, declined, revoked, ended or expires; a report is requested, changed or withdrawn, or named; a request's due date approaches; the client files.
- **Main success scenario:**
  1. The system notifies the client's Organization Administrator of an access request, of a report request, and of any change or withdrawal of one.
  2. The system notifies the monitoring organization of an outcome — granted, declined, revoked, ended, expired — of the naming of a report, and of its filing.
  3. As a request's due date approaches, the existing deadline notices (UC-170) serve the monitor's due date.
- **Business rules:** Runs on the common notification mechanism (UC-172, UC-173), like every producer. That a person may not opt out of being told that an outside organization asked to read their company's drafts is the reasoning UC-211 records, and is carried over here: the notices are one mandatory category, the monitor told through its Administrators and the officers assigned the client, and the daily deadline sweep reads a request's due date (`functional_requirements.md` OQ-13, closed 8 Dec 2026).
- **Related FRs:** FR-228
- **Related UCs:** UC-168, UC-170, UC-172, UC-173, UC-211

### UC-236 — Curate what the help centre's readers searched for

**Added 3 Dec 2026** (project owner, at Stage 4's close) for A-23, built by task 232.

- **Primary actor:** PA
- **Module:** Content & localization
- **Stakeholders and interests:** Content team — wants to see where the library fails its readers; member — wants the searches others found worth making offered to them; reader — wants nothing they typed to name them.
- **Preconditions:** An elevated session holding the content permissions. Readers have searched the help centre (UC-180).
- **Trigger:** A routine review of the library, or a run of questions to support that the library should have answered.
- **Main success scenario:**
  1. The Administrator reads, for one language and the last thirty days, the searches made most often and the searches nothing answered, each with how often and when last.
  2. The Administrator chooses a search to offer members beneath S-32's search, under a label of their own, up to five a language, or removes one chosen earlier.
  3. Each choice and each removal is recorded in the system audit log.
- **Business rules:** A search is recorded with nothing naming its reader, its words folded so that one question asked two ways counts once, and purged after twelve months (`architecture.md` §12.5.6's task-232 row). The words a reader types are content, not analytics about a person: no row links them to a reader, the purge bounds how long they stay, and the privacy notice 1.1 covers them — so NFR-30 is met as the row is written (project owner, 3 Dec 2026, at Stage 4's close; the task-232 row's addendum). Reading the lists is the content team's; choosing what members are offered needs the permission to publish.
- **Related FRs:** FR-61, FR-81
- **Related UCs:** UC-71, UC-72, UC-180

### UC-237 — Publish the platform's status

**Added 3 Dec 2026** (project owner, at Stage 4's close) for A-24, built by task 233.

- **Primary actor:** PA
- **Module:** Support & audit
- **Stakeholders and interests:** Member — wants to know a slow export is the platform's fault and when it will pass, before writing to support; support — wants fewer requests about a known incident.
- **Preconditions:** An elevated session holding the permission to publish the platform's status.
- **Trigger:** An incident begins or ends, or maintenance is planned.
- **Main success scenario:**
  1. The Administrator reads the status in force: its state, its message in each language and any planned window.
  2. The Administrator chooses a state — working normally, slower than usual, or unavailable — adds a message if one helps, Romanian first, and at most one maintenance window in Chișinău time.
  3. The Administrator publishes it against the revision they read; it reaches S-32 within the store's poll, and the publication is recorded in the system audit log.
- **Alternate flows:** 3a. Another publication has landed since the read: the publication is refused and the Administrator reads again. 3b. The publication changes nothing: it is refused.
- **Business rules:** The status is configuration, published without a release (FR-74), read whole or not at all, and shown to a signed-in member alone (`architecture.md` §12.5.6's task-233 row). A message in English or Russian with no Romanian one is refused; a window already over is refused.
- **Related FRs:** FR-74, FR-81
- **Related UCs:** UC-180, UC-182

---

## 6. Use case design decisions and constraints

Every `D-n` reference in section 5 resolves here. Decision identifiers are preserved verbatim from "ESG Platform Use Case Design Decisions and Constraints (MVP)".

### 6.1 Design decisions

**D-1 — Registration creates an Organization Administrator, not a Reporting Contributor.** The founding user of a new organization is auto-granted the Organization Administrator role at registration (UC-01/UC-02 → UC-49). Registering creates an organization, so the founder must be able to administer it. A person becomes a pure Reporting Contributor only by being invited into an existing org (UC-60 → UC-15). In a true micro-business the same person holds both roles, which the permission model allows.

**D-2 — Entity master data is Org Admin-owned; disclosure content is Contributor-owned.** The Organization Administrator maintains the legal entity record (legal form, NACE, identifiers, consolidation scope) and the reporting-period lifecycle. The Reporting Contributor fills the report itself, including the B1 disclosure fields — which pre-populate from the entity record but remain editable in-report, since B1 is a disclosure, not master data. The Organization Administrator may also fill the report, beside the Contributor, because D-1 makes every founder an Organization Administrator and a one-person SME would otherwise have no one able to file (project owner, 5 Oct 2026, task 182; `architecture.md` §12.5.6's task-182 row (1)). What stays the Organization Administrator's alone is the entity record. That Administrator also runs validation, previews and exports, re-downloads exports and reads the change trail; a view-only member reads validation findings and nothing else of those (project owner, 5 Oct 2026, task 182, 182/22).

**D-3 — Comparatives are MVP for storage and inline display; the standalone year-over-year dashboard is P2.** UC-45 and UC-46 ship at MVP because the multi-period data model is already an MVP requirement (FR-45) and comparative data becomes mandatory in a company's second reporting year. The legacy requirement `FR-15` was the year-over-year view; under the current FR register the MVP half of that split is FR-45, FR-46 and FR-47 (see 6.3).

**D-4 — "Not available, with reason" is a first-class field state.** Every reference report reviewed in this project explicitly discloses gaps rather than hiding them, so a declared, explained gap is a valid terminal state (UC-31), distinct from an unaddressed `MISSING VALUE`.

**D-5 — Platform Administrator has no standing access to tenant report data.** Access to a specific organization's report content is obtained only through a time-boxed, logged support-access grant that an Organization Administrator of that organization gives (UC-85; the consent amended 14 Sep 2026, project owner, task 67.9), itself auditable (UC-86).

**D-6 — Social sign-in is in MVP scope; enterprise SSO is not.** Sign-up and sign-in through consumer/business identity providers — Google and Microsoft at MVP — sit alongside email and password as separate authentication paths over a single account record. The target user is a small-business owner or bookkeeper who already holds a Google or Microsoft work account and for whom another password is a real barrier at first use. Enterprise SSO in the federated sense (SAML/OIDC against a customer's own directory, with domain claiming and provisioning) stays out of MVP, but the identity model is provider-agnostic so adding it is a provider registration rather than a rework. The paths meet in one account record, and an account registered through a provider also sets a password before it is active (FR-2, task 155; project owner, 14 Sep 2026, task 67.11), because an account holding nothing but a provider identity is stranded the day that provider is disabled (UC-70).

**D-7 — "Built from the ground up" means owning the billing domain, not the card rails.** The platform builds and owns the plan catalogue, subscription state machine, order flow, invoice and credit-note documents, billing ledger, dunning, and entitlement enforcement — the parts a third-party billing vendor would otherwise have supplied and the parts that carry Moldovan fiscal law. It does not build card processing itself: accepting raw card data would place the platform in PCI DSS SAQ-D scope, which is disproportionate and avoidable. Card capture stays with a licensed acquirer's hosted page or SDK, reached through a provider adapter. This is the pattern NFR-11 already mandates for third-party components, applied to payments.

**D-8 — Four payment rails, all provider-executed, behind one adapter interface.** Nothing in the `Payment (external provider)` module is built in-house, since executing payments without a licence is not something a software vendor may do in Moldova or anywhere else. Money movement is performed entirely by licensed third parties — maib, Victoriabank or MICB for card acquiring, the participating banks' APIs for MIA, the customer's own bank for transfers, and a merchant-of-record for non-residents. What the platform builds is the integration: the adapter interface, the order-to-rail routing, the callback and reconciliation handling, and the state machine that decides what a payment result means for a subscription. No single Moldovan rail covers every case, so the order flow is rail-agnostic and the customer chooses at checkout.

| Rail | Use case | MVP status | Constraint that shapes it |
|---|---|---|---|
| (a) Bank transfer against a proforma invoice | UC-121 | MVP, default for annual and Enterprise | Dominant B2B settlement method in Moldova; the only rail with no amount ceiling; settles asynchronously and unattributed by default, so it requires reconciliation (UC-137 … UC-140) |
| (b) MIA instant payments | UC-120 | MVP, monthly billing and small orders | National Bank instant rail by QR, payment link or request-to-pay; settles in under ten seconds; commission-free below 10,000 MDL per month; capped near 5,000 MDL per transaction, which sits below an annual Standard or Enterprise price |
| (c) Domestic card acquiring | UC-116 … UC-119 | MVP | maib, Victoriabank or MICB; supports tokenisation and is the only rail giving true unattended recurring billing; domestic-only and will not accept a foreign card |
| (d) Merchant-of-record adapter | UC-122 | Registered but inactive at MVP | Paddle/Lemon Squeezy class, 5–8% of gross; reserved for non-resident customers arriving with the Phase 2 Advisor, Corporate Buyer and Licensee models; activation is configuration |

**D-9 — e-Factura integration is an MVP requirement, not a Phase 2 nicety.** Moldova's national e-Factura platform is mandatory for B2B invoicing from 1 October 2026 (§6.2). Since every paying customer of this platform is a Moldovan business, essentially every invoice the platform issues falls in scope from the first paid transaction. The internal invoice is therefore modelled as a platform-owned record that an adapter *renders* into the national XML format and transmits (UC-129), rather than as a PDF that happens to be emailed — with a Peppol path anticipated for cross-border exchange. Building this later would mean rebuilding the invoice document itself.

**D-10 — Issued invoices are immutable; corrections are credit notes.** Invoice numbering runs as a gapless sequential series per document type per fiscal year (UC-134), and an issued invoice is never edited. Any correction — price error, cancelled service, refund — is a separate corrective document referencing the original (UC-133). This is a statutory constraint, and it is also what makes the billing ledger auditable.

**D-11 — Billing is a separate bounded context from the compliance core.** NFR-1 already requires that the report data model, validation and export generation carry no dependency on plan, price or tenant type. Billing therefore owns its own data and publishes only entitlement changes into the core, which reads them through the entitlement service. The practical test: disabling billing entirely must leave every reporting use case (UC-17 … UC-48) functioning.

**D-12 — Three plans at MVP: Free, Standard, Enterprise.** Free is self-serve, covering a single reporting entity, the Basic Module, PDF and Excel export, and a capped number of users — deliberately enough to complete a real VSME report, because a first report that cannot be finished produces no adoption and no referral. Standard is self-serve and paid, adding multiple reporting entities, higher user and export quotas, comparative-period features, and support response commitments. Enterprise is contract-based, never passes through self-serve checkout, and is provisioned from a signed agreement with negotiated entitlements, custom billing schedule, purchase-order reference and an SLA (UC-153 … UC-159). The Corporate Buyer and Licensee models arriving in Phase 2/3 will be Enterprise-shaped, which is why the contract path exists at MVP even at low volume. The Advisor plan is not: it is a catalogue plan (UC-208) bought at self-serve checkout (project owner, 5 Oct 2026, task 182, 182/150; in MVP since 11 Sep 2026).

**D-13 — A downgrade or non-payment never destroys report data.** Lapsing to Free, or suspension for non-payment, moves out-of-entitlement entities and reports to read-only and blocks new exports (UC-142, UC-151); it does not delete disclosure content. The customer retains export of already-generated documents throughout (UC-44, UC-132). Sustainability records are the customer's own regulatory records, and holding them hostage against an unpaid invoice is both commercially self-defeating and legally exposed. An Organization Administrator's own deletion of a report that never left the platform (UC-213) is a separate matter: a soft delete that removes nothing from storage (project owner, 5 Oct 2026, task 182, 182/23).

**D-14 — MDL is the ledger currency; foreign-currency invoices record the BNM rate.** Prices are set per plan per currency rather than converted at display time (UC-91). Where an invoice is issued in EUR or USD, the National Bank of Moldova official rate for the invoice date is stored on the invoice record itself and reproduced on the document (UC-136), because the MDL equivalent is what the fiscal return and the accounting ledger are built from.

**D-15 — Advisor access is granted by the client and resolves to exactly one tenant.** Added 11 Sep 2026 with UC-196 … UC-211.  *Granted, never self-asserted:* the advisor requests (UC-198) and the client's Organization Administrator grants (UC-201), with an explicit entity scope defaulting to none and an optional expiry; the client revokes at any time with immediate effect (UC-203) and sees the access alongside direct members (UC-204). A self-service attach path is precisely the vector that per-organization isolation exists to prevent. *Exactly one tenant:* entering a client (UC-205) sets the tenant context to that single organization, so the isolation predicate applies unmodified and the cross-tenant probe in the delivery pipeline keeps its meaning. The consolidated board (UC-206) is therefore assembled by iterating the roster with one scoped query per client, never by a query spanning tenants and never through a privilege that bypasses the predicate. **Amended 17 Nov 2026:** the monitoring domain (D-18) reads across clients without that exception, by never reading a client's rows; the board of UC-206 stays as written, an iteration of the roster.

**D-16 — Advisor entitlements are evaluated on the advisor organization only.** Added 11 Sep 2026 with UC-208. The Advisor plan grants capability that exists in the firm's own context — the client roster, the consolidated board, its export, consolidated invoicing. It does **not** raise the entitlements of the client organizations the firm works in: a client on Free remains on Free, and an advisor working inside that client is bound by the client's plan, not the firm's. Sponsorship — an advisor plan lifting its clients' entitlements — is not taken at MVP, because it is the one change that would require the entitlement resolver (UC-148) to accept a relationship as a further override source alongside plan version and per-subscription override. It is recorded in section 7.1 and gated on roster data showing that firms actually accumulate clients.

**D-17 — Monitoring access is granted by the client, read-only, and bounded by one named report per request.** Added 17 Nov 2026 with UC-216 … UC-235. *Granted, never self-asserted:* the monitor asks (UC-218) and the client's Organization Administrator grants (UC-221); a client may grant several monitoring organizations, each separately, and revokes any at any time with immediate effect (UC-223); the access also ends on an end date the client may set. *Read-only:* the monitor can never edit, file or export on the client's behalf, and **there is no path by which a monitor attaches itself to an organization**. *Bounded:* the monitor asks for a report (UC-225) and the client answers by **naming one report** (UC-227); the monitor sees that report and no other, so a request for 2026 exposes no earlier year. Every opening of a report by an officer is recorded and visible to the client's Administrator (UC-224), and the client's report screen says that a named organization can see the report as it is filled in.

**D-18 — No query spans tenants; the client's save writes the monitor's copy; the copy is the consent boundary.** Added 17 Nov 2026 with UC-234. The monitor's combined numbers (UC-228, UC-229) are ordinary tenant-scoped queries over rows that belong to the monitor's own tenant, which the client's own saves write while a grant is active and a report is named. The row-level predicate every core table depends on is unchanged (AD-2, DR-5). The copy is filled when access is granted and a report named, and removed when access is revoked, the request withdrawn or the report un-named, so **what exists in the monitor's tenant is exactly what the client currently consents to share**. A nightly job reports any disagreement between copy and source as an operational metric. The alternatives rejected — iterating the roster with a scoped query per client, and widening the policy to admit a grant holder — are `architecture.md` §12.5.6's monitoring row.

### 6.2 Moldova payment and fiscal constraints driving the billing design

These are the external facts the billing use cases are shaped around. They are recorded because they are the reason the design departs from a conventional third-party-hosted SaaS billing stack, and because several of them carry dates.

**Stripe does not support Moldova-resident businesses.** The commonly used workarounds are incorporating a foreign entity — Stripe Atlas produces a Delaware C-Corp, which imports US filing obligations and can erode the 7% Moldova IT Park regime — or a merchant-of-record such as Paddle or Lemon Squeezy at roughly 5–8% of gross. PayPal availability for Moldovan businesses has fluctuated and is sector-sensitive, so it is not designed for as a primary rail.

**Domestic acquiring is domestic-only.** maib, Victoriabank and MICB provide e-commerce card acquiring for Moldovan merchants, but it does not serve international customers. This is why UC-122 exists as a registered-but-inactive adapter rather than being deferred entirely: the Phase 2 Advisor, Corporate Buyer and Licensee models bring non-resident customers that domestic acquiring structurally cannot bill.

**MIA instant payments carry a per-transaction ceiling.** The National Bank's instant rail settles in under ten seconds, operates 24/7 across fifteen-plus participating banks, and is commission-free below 10,000 MDL per month — but is capped near 5,000 MDL per transaction with a recommended daily cumulative limit around 25,000 MDL. An annual Standard or Enterprise price will sit above the per-transaction cap. UC-112 therefore presents rail availability as a function of order total, and UC-120 reads the limit from configuration rather than code.

**e-Factura has been mandatory for B2B since 1 October 2026.** The national platform has been mandatory for B2G since 2023; a B2B pilot ran from January 2026 and the B2B mandate took effect on 1 October 2026, using a national XML format with local archiving rules and a Peppol path for cross-border exchange. Every paying customer of this platform is a Moldovan business, so the mandate applies from the first paid invoice. Hence D-9.

**VAT and retention.** The standard Moldovan VAT rate is 20%, with no reduced rate applicable to digital services. Invoices require sequential numbering and full supplier and buyer identification, with reverse-charge notation where applicable; VAT returns are quarterly, due by the 25th of the following month, and records must be retained for at least six years. UC-134, UC-135 and UC-160 exist to satisfy these directly.

**Sources:** MIA Instant Payments, National Bank of Moldova (`mia.bnm.md/en`) · maib — MIA in e-commerce solutions · Payment processing for Moldovan SRLs (Incorpore) · Moldova e-invoicing requirements and timeline (VATupdate) · Moldova mandatory e-Factura from 1 October 2026 (Global Indirect Tax Management) · SaaS VAT in Moldova (PayPro Global).

### 6.3 Conflicts between sources and how they are resolved here

| # | Conflict | Resolution in this document |
|---|---|---|
| 1 | Actor set. The System Actors document defines three actors; the Use Case Register uses six codes, adding **CA**, **BO** and **SYS**. | The register's codes are used, since the use case register and the FR register depend on them; RC, OA and PA carry the System Actors names. The open item is closed: `actors.md` supersedes the System Actors document (section 9, OQ-1, closed 18 Aug 2026). |
| 2 | No `ACT-*` identifier scheme exists. Neither source assigns numeric actor IDs. | Actor identifiers are the two- and three-letter codes CA, RC, OA, PA, BO, SYS, VI, AD, MO. No `ACT-*` IDs are invented. |
| 3 | Use case count. The Design Decisions companion refers to 164 use cases, while the Use Case Register states 176. | The register's count governs: the companion's figure predates the notifications module (UC-165 … UC-176). The register has since grown to 235 (section 3's count line; section 8.1's total). |
| 4 | Legacy `FR-23` cited in UC-148. The register cites `FR-23` for the centralised entitlement check. The current FR register renumbered from FR-1 and its FR-23 is the organization-wide report status overview. | The obligation is now carried by **FR-99** and **FR-100**. The original citation is preserved in the UC-148 business rule with a note; no identifier is rewritten silently. |
| 5 | Legacy `FR-15` cited in D-3. D-3 says "FR-15 should be split accordingly", meaning the legacy year-over-year requirement. The current FR-15 is organization profile maintenance. | The MVP half of the split is FR-45, FR-46 and FR-47, as D-3 states. |
| 6 | Sixteen coarse use cases UC-1 … UC-16 in "ESG Platform Actors, Use Cases, FR and NFR (MVP)" collide numerically with UC-01 … UC-16 of this register but mean different things. **Convention set 18 Aug 2026 (`actors.md` OQ-3): the current register is `UC-01` … `UC-235`, zero-padded through UC-09; the superseded set is always written `UC-n (legacy)` and never bare, so a bare `UC-n` always means this register.** | The earlier set is superseded and is retained only as the legacy mapping in section 8.3. Within this document, `UC-nn` always means the consolidated register. |
| 7 | Forward-looking use cases UC-17 … UC-24 in the earlier combined document describe Phase 2/3 capabilities and again collide numerically with this register. | Those are not use cases in this baseline. They appear in section 7 as deferred scope, by description rather than by their legacy IDs, to avoid two live meanings for one identifier. |
| 8 | Actor naming. The earlier combined document uses "SME Report Preparer", "SME Org Admin", "Platform Admin / Support". | The System Actors names — Reporting Contributor, Organization Administrator, Platform Administrator — are authoritative. |
| 9 | Module placement of UC-48 (export language) under the "Traceability" module in the register, though it is an export concern. | Left where it is, since modules carry no system meaning (section 9, OQ-6, closed). |

---

## 7. Use cases deferred beyond the MVP

These are out of MVP scope by prior decision, recorded so the register reads as complete. No use case IDs are assigned to them; assigning IDs now would fix a decomposition that has not been made. Where a capability listed here is later promoted, it leaves this section and is decomposed in section 3 — as **Advisor portfolio management** was on 11 Sep 2026, becoming UC-196 … UC-211.

### 7.1 Platform and reporting scope

| Deferred capability | Phase | Rationale |
|---|---|---|
| Advisor entitlement sponsorship — an Advisor plan raising the entitlements of the client organizations on its roster | P2 | The advisor domain itself was promoted into MVP on 11 Sep 2026 as UC-196 … UC-211; **this** remains deferred because it is the one part requiring the entitlement resolver (UC-148) to accept a relationship as a further override source. D-16 states the boundary. Gated on roster data showing that firms accumulate clients. |
| Corporate buyer — **benchmarked dashboards across a cohort** and the buyer's own commercial packaging (per-managed-supplier pricing, a buyer-branded supplier portal) | P2/P3 | **Narrowed 17 Nov 2026.** Inviting and monitoring client organizations, per-client and combined figures and consented data requests were promoted into MVP as UC-216 … UC-235 (D-17, D-18). What remains is anonymised cohort benchmarking (Model 7, NFR-101) and the buyer's own selling. |
| **Monitoring plan and client quota** — selling the monitoring capability as a plan with a quota of clients on the roster | With billing | Recorded 17 Nov 2026, **with no use case and no requirement written**: assigning IDs now would fix a decomposition that has not been made. It would follow the Advisor plan's shape (UC-208, D-16) and wait for the plan catalogue and entitlement service. Until then monitoring is not entitlement-gated. |
| Licensee white-label administration — branding an instance (logo, domain, language pack) and managing sub-orgs under it | P2/P3 | This is where the original Moldova/MDED scenario now sits; it arrives with the licensing model, not with the MVP. |
| Enterprise SSO — federated SAML or OIDC against a customer's own directory, with domain claiming, just-in-time provisioning and directory-driven deprovisioning | Deferred | Distinct from the social sign-in that is in scope (D-6). Becomes relevant when Corporate Buyer organizations arrive; the provider-agnostic identity model keeps it additive. |
| Multi-factor authentication for ordinary tenant users | Deferred (enforcement only) | Opt-in enrolment is MVP (UC-193 … UC-195, NFR-95); what is deferred is enforcing it for tenant users. It is mandatory only for the Platform Administrator (UC-68). |
| XBRL export — Inline XBRL, XBRL-JSON, XBRL-CSV via EFRAG's self-hosted open-source converter | P2 | The MVP export target is the Excel Digital Template (UC-43); the converter sits behind the third-party interface so adding it is additive. |
| Comprehensive Module (C1–C9) as an additive extension of Basic | Promoted to MVP 25 Aug 2026 | Now UC-183 … UC-192 (§4.5; `problem_overview.md` OQ-12); the row is kept so the table's rows stay put. The internal schema mirrors VSME element names, so the extension forced no remodel. |
| Completion dashboards with deadline reminders as a standalone surface | P2 | The MVP equivalents are the report status overview (UC-67) and the deadline notice (UC-170). |
| Standalone year-over-year analytics view | P2 | Comparatives ship at MVP for storage and inline display only (D-3, UC-45, UC-46). |
| Automated data ingestion from energy providers and accounting software | P3 | Manual entry (UC-32) is the MVP path. |
| AI-assisted narrative drafting for qualitative fields | P3 | Requires the human-review and authorship guarantees stated in the NFR set before it can be scoped. |
| External document-risk flagging of narrative disclosures | P3 | Advisory-only warnings from a third-party service; no MVP requirement depends on it. |
| Public opt-in disclosure portal | P3 | Structured to align with anticipated ESAP requirements, which are not settled. |
| ESAP submission bridge | Roadmap, uncommitted | No requirements are written against it; it needs a concrete problem statement before being scoped. |
| Blockchain traceability | Roadmap, uncommitted | Same — no problem statement, no requirements. |

### 7.2 Billing domain scope

| Deferred capability | Rationale |
|---|---|
| Usage-based and metered pricing | Not offered at MVP, though UC-152 emits the events that would support it and NFR-10 already requires the entitlement layer to carry multiple pricing units. |
| Reseller and partner commission handling | Belongs with Model 5 (reseller commissions). Model 3's plan is FR-202 (UC-208); commission handling remains outside it. |
| Multi-currency price-list automation | Prices are authored per currency by hand (D-14, UC-91), because automatic conversion produces commercially meaningless numbers. |
| Direct debit and standing-order mandates | The bank transfer plus reconciliation path (UC-121, UC-137 … UC-140) covers the same need without a mandate scheme. |
| Virtual cash register and eBon digital receipt integration | The platform sells B2B to registered companies rather than to consumers; this becomes relevant only if individual entrepreneurs are ever billed as natural persons. |
| Full double-entry accounting | The platform maintains a billing ledger and exports to the company's accounting system (UC-162) rather than replacing it. |
| In-product payment collection *on behalf of* customers, which the Licensee model might eventually imply | Not contemplated at all; it would raise payment-institution licensing questions well beyond this scope. |

### 7.3 Notification scope held down deliberately

There is no per-notification ownership or assignment model and no escalation chain. An outstanding-report notice (UC-169) addresses everyone with edit access, repeats at a configured interval, and stops when the condition clears. The Organization Administrator's view of what is outstanding remains the report status overview (UC-67). Both refinements can be added later if usage warrants; neither earns its complexity for an SME with two people on the report.

---

## 8. Traceability

### 8.1 Use case → actor

| Actor code | Actor | Use cases | Count |
|---|---|---|---|
| CA | Common Access | UC-01 … UC-16, UC-165 … UC-168, UC-193 … UC-195 | 23 |
| RC | Reporting Contributor | UC-17 … UC-48, UC-183 … UC-192, UC-215 | 43 |
| OA | Organization Administrator | UC-49 … UC-67, UC-96 … UC-108, UC-110 … UC-122, UC-132, UC-153, UC-157, UC-175, UC-201 … UC-204, UC-213, UC-221 … UC-224, UC-227 | 59 |
| PA | Platform Administrator | UC-68 … UC-88, UC-176, UC-212, UC-214, UC-236, UC-237 | 26 |
| BO | Billing Operator | UC-89 … UC-95, UC-130, UC-133 … UC-135, UC-137, UC-139, UC-140, UC-144 … UC-146, UC-154 … UC-156, UC-158 … UC-164, UC-208 | 28 |
| SYS | System (scheduled/event-driven) | UC-109, UC-123 … UC-129, UC-131, UC-136, UC-138, UC-141 … UC-143, UC-147 … UC-152, UC-169 … UC-174, UC-210, UC-211, UC-234, UC-235 | 30 |
| VI | Visitor | UC-177 … UC-182 | 6 |
| AD | Advisor Administrator | UC-196 … UC-200, UC-205 … UC-207, UC-209 | 9 |
| MO | Monitoring Organization Administrator | UC-216 … UC-220, UC-225, UC-226, UC-228 … UC-233 | 13 |
| | | **Total** | **237** |

The counts above are reconciled against section 3's count line, which is authoritative.

Note that OA is the primary actor of UC-108 while UC-109 in the same module is SYS-initiated, and that the Invoicing module mixes SYS (issuance, transmission, delivery, exchange rate), BO (correction, numbering, archiving) and OA (viewing) initiators. The module is not an actor boundary.

### 8.2 Use case → functional requirement

The per-use-case FR links are held in the register in section 3 and repeated in each specification in section 5. They are the inverse of the authoritative `Source UC` column of `functional_requirements.md` (§3) and are not derived independently here.

Coverage observations from that inversion:

- Every use case UC-01 … UC-237 maps to at least one MVP functional requirement. UC-236 and UC-237 map to the requirements their acts fall under — FR-61's published content and FR-74's change without a redeploy, and FR-81's system audit log, which records each — and their behaviour has no requirement block of its own: its decisions are `architecture.md` §12.5.6's task-232 and task-233 rows (Stage 4's close review, recorded rather than closed). In the public tier, UC-177, UC-178 and UC-179 map to FR-204, FR-205 and FR-206 (5 Oct 2026, project owner, task 182), UC-180 and UC-181 map to FR-61, and UC-182 maps to FR-212 (30 Oct 2026, task 77.1; `functional_requirements.md` G-9, closed).
- Seven functional requirements have no source use case because they are cross-cutting obligations no single use case owns: **FR-153** (documented API surface), **FR-154** (compliance core free of plan/price/tenant dependency, testable by disabling billing and re-running UC-17 … UC-48), **FR-155** (VSME-mirroring internal schema), **FR-156** (third-party components behind internal interfaces), **FR-157** (one channel-agnostic notification mechanism), **FR-158** (server-side RBAC on every request), **FR-159** (attribution of every state-changing action). **FR-172** (asynchronous notification dispatch) is likewise architectural.
- One-to-many and many-to-one relationships are normal and are not forced into alignment: FR-24 serves UC-18 and UC-19 … UC-29; UC-116 is served by FR-114, FR-115 and FR-116.

### 8.3 Legacy use case mapping

Maps the sixteen one-line use cases in "ESG Platform Actors, Use Cases, FR and NFR (MVP)" onto this register. The legacy IDs are shown as `UC-1` … `UC-16` exactly as written in that document and must not be read as `UC-01` … `UC-16` of this register.

| Legacy ID | Legacy title | Now covered by |
|---|---|---|
| UC-1 | Register & create org | UC-01, UC-03, UC-49 |
| UC-2 | Set up a reporting entity/period | UC-52, UC-54, UC-56, UC-19 |
| UC-3 | Complete the guided Basic Module form (B1–B11) | UC-19 … UC-31 |
| UC-4 | Run the carbon footprint calculator | UC-32, UC-33, UC-34 |
| UC-5 | Save and resume a draft | UC-35, UC-36 |
| UC-6 | Review validation status | UC-37, UC-38, UC-39, UC-40 |
| UC-7 | Export report as PDF | UC-41, UC-42, UC-44 |
| UC-8 | Export as EFRAG Excel Digital Template | UC-43, UC-44 |
| UC-9 | Switch UI/export language | UC-14, UC-48 |
| UC-10 | View prior-period data | UC-45, UC-46 |
| UC-11 | Manage org profile | UC-50, UC-51, UC-53 |
| UC-12 | Manage org users | UC-15, UC-59 … UC-64 |
| UC-13 | View plan/entitlement status | UC-65, UC-66 |
| UC-14 | Manage translated content | UC-71, UC-72, UC-73, UC-74 |
| UC-15 | Track and roll out taxonomy/template updates | UC-75 … UC-79 |
| UC-16 | Monitor MVP success metrics | UC-83, UC-84 |
| *(newly identified — platform)* | — | UC-02, UC-04 … UC-13, UC-16, UC-17, UC-18, UC-47, UC-55, UC-57, UC-58, UC-67, UC-68, UC-69, UC-70, UC-80, UC-81, UC-82, UC-85 … UC-88 |
| *(newly identified — billing domain)* | — | UC-89 … UC-164 |
| *(newly identified — notifications)* | — | UC-165 … UC-176 |

Legacy forward-looking entries UC-17 … UC-24 of that document are not carried into this register; they are recorded as deferred scope in section 7.

---

## 9. Open questions

| ID | Question | Origin | Status |
|---|---|---|---|
| OQ-1 | **Closed 18 Aug 2026 — `actors.md` supersedes the dedicated "System Actors (MVP)" doc and carries all six codes** (CA, RC, OA, PA, BO, SYS) as canonical. | Use Case Register, actor codes table | Resolved. The register's "recommended addition" is actioned by replacement rather than amendment — see `actors.md` OQ-1. Also closed in `functional_requirements.md` OQ-2. |
| OQ-2 | Which of the Advisor (Model 3), Corporate Buyer (Model 4) and Licensee (Model 6) models is activated first after MVP? Also logged in `functional_requirements.md` OQ-6, `actors.md` OQ-5, `problem_overview.md` OQ-11 and `architecture.md` OQ-24. | Earlier combined document, §5 | Open by design — explicitly demand-driven and gated by the MVP success metrics (UC-83, UC-84). **Narrowed 17 Nov 2026** (`actors.md` OQ-5): the Advisor (promoted 11 Sep 2026, UC-196 … UC-211) and the Corporate Buyer's monitoring half (17 Nov 2026, UC-216 … UC-235; `problem_overview.md` OQ-13) no longer wait on demand; what stays open is the Licensee, the Buyer's benchmarking, and which follows. This document intentionally does not sequence Phase 2/3 further than "the architecture must not block any of them". |
| OQ-3 | The Assurance / Referral Partner actor (Model 5 partner side) is named but has no use cases. Also logged in `functional_requirements.md` OQ-8 and `actors.md` OQ-4. | Earlier combined document, §5 | Open — needs its own pass once a referral-partner list exists. |
| OQ-4 | Blockchain traceability and the ESAP submission bridge have no concrete problem statement. Also logged in `functional_requirements.md` OQ-7. | Earlier combined document, §5 | Open — not committed; they need a problem statement before any use case is written. |
| OQ-5 | **Closed 18 Aug 2026.** UC-172 … UC-174 and FR-160 … FR-173 now have non-functional counterparts: **NFR-106 … NFR-109**, ratified into `non_functional_requirements.md` §4.16 — dispatch p95 ≤ 60 s; exponential retry bounded at 24 h with suppression on first hard bounce; ≥ 99% accepted transactional-mail delivery, SPF/DKIM/DMARC-aligned; delivery records retained for organization life + 1 year. | Note closing the functional register | Resolved. Also closed in `functional_requirements.md` OQ-3, `non_functional_requirements.md` OQ-13, `architecture.md` OQ-2 and `design_spec.md` OQ-11. |
| OQ-6 | **Closed 18 Aug 2026 — no change, deliberately.** UC-48 stays under Traceability and UC-108/UC-109 stay in one module. | This consolidation | Modules are a reading aid with no system, permission or build meaning, and regrouping would break every citation that locates a use case by module. |
| OQ-7 | The MIA per-transaction ceiling (~5,000 MDL) and the commission-free monthly threshold (10,000 MDL) are National Bank parameters that move. UC-120 reads the limit from configuration, but the source does not name who owns the value or on what cadence it is reviewed. | D-8, 6.2 | Open — an operational ownership question, not a design gap. |
| OQ-8 | Free plan seat cap and Standard plan quota values are described qualitatively ("a capped number of users", "higher user and export quotas") but no numbers are fixed anywhere in the source set. Also logged in `problem_overview.md` OQ-8. | D-12, UC-60, UC-90 | Open — a commercial decision to be recorded against UC-90 when taken. **Not closed by task 142 (13 Sep 2026):** its interim seat ceiling of 10 is an operational bound in the configuration store until the entitlement service exists (`architecture.md` §12.5.6), and it states no Free plan cap. |
| OQ-9 | **The monitoring domain's open points** — the read-only role's reach and officers' acts, the default-column assumption (closed as an assumption), a request's states before it is answered, the notice and reminder details, how adding a client identifies it, and whether a monitor may hold reports of its own — are registered in `functional_requirements.md` OQ-10 … OQ-17 (OQ-15, OQ-16 and OQ-17 closed 7 Dec 2026, task 245; OQ-10 closed 8 Dec 2026, task 248); the copy's lag in `non_functional_requirements.md` OQ-18; the named-report bound in `architecture.md` OQ-62, closed 8 Dec 2026 (the board's source, OQ-63, is closed too); the screens and the privacy-notice decision in `design_spec.md` OQ-28, OQ-29. | UC-216 … UC-235 | Open as each row says. |

---

*Consolidated from "ESG Platform Use Case Register (MVP)" and "ESG Platform Use Case Design Decisions and Constraints (MVP)", which are the authoritative sources for use cases and decisions respectively; actor names follow `actors.md`; FR links invert the `Source UC` column of `functional_requirements.md`. Supersedes the use-case sections of "ESG Platform Actors, Use Cases, FR and NFR (MVP)"; its forward-looking actors and external systems are carried into `actors.md`, and its legacy non-functional requirements into `non_functional_requirements.md`.*

