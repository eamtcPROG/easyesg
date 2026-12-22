import type { LabelStanding, Locale } from '@easyesg/i18n';
import type { DisclosureKind } from '@easyesg/vsme';
import type { PeriodType } from '@api/contracts/taxonomy-registry.port';
import type { EpochMillis } from '@api/contracts/types/time';
import type { ApplicabilityCondition } from './applicability.model';
import type { InputAnswer, OperandSource } from './derivation.model';
import type { DisclosureOrigin, DisclosureState, OverridingPerson } from './disclosure-value.model';

/**
 * What the wizard is given (task 89; S-07, FR-24 … FR-32).
 *
 * **The server composes taxonomy, labels and stored values; the screen composes none of them.** S-07
 * describes step content as *"disclosure field labels, help text, values, units, state markers"* —
 * three sources that only this tier can join. `TAXONOMY_REGISTRY` and `DISCLOSURE_CATALOGUES` are
 * api-side (AD-3, and task 33.2's decision that label resolution is `apps/api`'s), and the values are
 * behind RLS. A browser given three of these and asked to join them would be a second implementation
 * of the pinning rule DR-4 exists to keep in one place.
 *
 * **Everything here is resolved against the report's OWN pinned version**, never the newest
 * registered one. That is the whole of DR-4 restated at the read boundary: a report authored under
 * `2026-02-01` must render that version's elements years after `2026-05-01` is adopted, and task
 * 33.3 registered a second version precisely so this is exercised rather than asserted.
 */

/**
 * One B1 element an applicability rule reads, with its wording (task 91.3).
 *
 * The key is identity and the label is what the announcement says: UX-27 requires the cause to be
 * *named*, and `NumberOfEmployees` is a taxonomy element key, which no reader may be shown.
 */
export interface ApplicabilityDriver {
  readonly elementKey: string;
  /** The element's wording in the request's locale; `null` where the catalogue names none. */
  readonly label: string | null;
  /**
   * The module whose step asks it — B1 for every driver until task 80.1, then B2 for C2's target and the step's own
   * module for a follow-on's question — so the note names where the answer is and links to it; `null` for an element
   * presented in none.
   */
  readonly module: string | null;
}

/**
 * Why a field or a module does or does not apply — UX-27's cause, as data the screen words
 * (task 91.3; FR-28).
 *
 * **No sentence is composed here.** The reader is an SME owner or a bookkeeper, the wording is a
 * catalogue key in the browser, and what crosses the wire is the condition, who it read and what
 * they answered.
 */
export interface DisclosureApplicabilityCause {
  readonly condition: ApplicabilityCondition;
  /** The B1 elements whose answers decide it — one for a threshold, five for the site rule. */
  readonly drivers: readonly ApplicabilityDriver[];
  /** A `numeric_at_least` threshold as decimal text (NFR-58); `null` for the other conditions. */
  readonly threshold: string | null;
  /**
   * What the reporter answered, as the store holds it. **`null` where the deciding field is
   * unanswered** — the state every conditional field is in before B1 is filled in — or where the
   * condition has no single answer to quote, which is the site rule.
   */
  readonly answer: string | null;
}

/**
 * One module as the persistent list shows it (UX-5).
 *
 * **Counts rather than a computed status**, because a *status* is a judgement and FR-40's validation
 * verdicts are task 40's. What a module can honestly report before a validation engine exists is how
 * many of its fields have been answered — and `answered` counts a stored row in any of the answered
 * states, including FR-30's nil return and FR-32's not-available, because a considered non-answer is
 * an answer. That distinction is why this is not `SELECT count(*) WHERE value IS NOT NULL`.
 */
export interface DisclosureModuleSummary {
  /** `B1` … `B11`, `C1` … `C9` — the standard's own module, from the taxonomy's presentation roles. */
  readonly module: string;
  readonly answered: number;
  readonly total: number;
  /**
   * How many of `answered` are elements only the Comprehensive scope asks (task 79.1; §12.5.6's task-79.1 row) — the
   * answers a lowered scope hides (task 78.3). Zero on every Basic module, and on C3 short of `answered` by the elements
   * it shares with B3 (task 36.4), which a Basic report asks too.
   */
  readonly comprehensiveAnswered: number;
  /**
   * When this module's most recent answer was stored — epoch milliseconds — or `null` where nothing
   * in it has been answered (task 35.3; UC-36, FR-39). **Position is where work last happened**:
   * the module with the latest value is where a returning reporter is put, on any device, and
   * nothing records anyone's position separately — the values already carry it. `updated_at` is
   * the store's own column, so this is derived rather than written.
   */
  readonly lastAnsweredAt: EpochMillis | null;
  /**
   * Whether the module has anything to answer at all (task 91.3; FR-28, UX-9).
   *
   * **True while any one of its elements applies** — so B8 stays applicable at 40 employees, where
   * only its turnover rate has gone, and B6 goes whole because one rule governs all four of its
   * elements. `answered` and `total` above count applicable elements only: a services company that
   * can never fill B6 must not be shown a denominator it cannot reach.
   */
  readonly applicable: boolean;
  /**
   * The cause, where the module is inapplicable and its elements agree on one; `null` otherwise.
   *
   * Agreement is the condition rather than a formality: naming one of two reasons a module vanished
   * would be a wrong announcement, and UX-27 asks for the cause, not for a cause.
   */
  readonly applicabilityCause: DisclosureApplicabilityCause | null;
  /**
   * The reporter has declared this module omitted as classified or sensitive information — UX-29's
   * *distinct third value, neither complete nor incomplete* (task 36.13; FR-31, UC-30).
   *
   * **Derived, never stored as a module fact**: the declaration is B1's
   * `ListOfOmittedDisclosuresDeemedToBeClassifiedOrSensitiveInformation`, and this is true when that
   * field carries the module's own member or every one of its sections (VSME ¶19, ¶24(b)).
   *
   * **Beside `answered`/`total` rather than replacing them.** FR-31 requires the declaration to
   * *satisfy* validation rather than suppress it, so the counts stay honest and the rail decides
   * what to show — a module that is omitted and half-answered is a real state, and one a reporter
   * who changes their mind needs to see.
   */
  readonly omitted: boolean;
}

/**
 * One answer a choice field offers (task 91.1).
 *
 * `value` is the member's **taxonomy-qualified** name — `vsme:IndividualMember`, `nace:NACE_A0111`,
 * `country:MD` — for identity: two taxonomies can declare the same local name, and a stored
 * `IndividualMember` alone names nothing once it has left the domain it was offered in. It is also
 * XBRL's own serialisation of an enumeration fact (a Phase 2 export, FR-176); the Excel Digital
 * Template's dropdowns take the template's own values, and mapping to them is task 46's. An
 * `enumeration_set` stores its chosen values space-separated.
 */
export interface DisclosureOption {
  readonly value: string;
  readonly label: string | null;
  /** The classification's own code where it has one — `01.11` for a NACE class — for a picker. */
  readonly code: string | null;
  /**
   * Whether the classification marks this entry hazardous — `null` where it says nothing (task 36.8).
   *
   * **Carried because EFRAG's own instruction cannot be followed without it**: B7's waste table says
   * *"select a Type of waste (Hazardous or Non-Hazardous) rather than a category"*, and nothing else
   * a reader sees expresses the distinction. The published list marks it with an asterisk on the
   * code — `01 03 04*` — which this platform's extracted `code` does not carry, and the member key
   * that does may not reach a reader.
   *
   * `null` is not `false`: a NACE class and a pollutant are not *non-hazardous*, they are outside a
   * classification that makes the distinction at all — the port's own `TaxonomyMember.hazardous`
   * draws the same three-way line.
   */
  readonly hazardous: boolean | null;
}

/**
 * What a field would hold if the reporter accepted what the platform already knows (task 91.2;
 * FR-27, UX-109). The value columns and nothing else — the field already carries the key, so
 * committing a default is one write of `{ ...key, ...defaultValue, state: ok }`, which is how the
 * client makes it an answer on blur or step change (UX-34; §12.5.6, task 91.2's row).
 */
export interface DisclosureDefault {
  readonly valueNumeric: string | null;
  readonly valueText: string | null;
  readonly valueBoolean: boolean | null;
  readonly valueDate: string | null;
}

/** One answerable field: its shape from the taxonomy, its wording from the catalogue, its value from the store. */
export interface DisclosureField {
  readonly elementKey: string;
  /** An axis member, or `''` where the element is undimensioned — §7.3's convention. */
  readonly dimensionKey: string;
  /**
   * What to call this row — one question, answered from two places (tasks 36.4, 36.5, 36.6).
   *
   * - A **member-keyed** row is named by its member: *Renewable energy* on a breakdown, *Ammonia
   *   (NH3)* on a classification, resolved against the pinned version's catalogue.
   * - A **typed-axis** row is named by what the report *shows* for that ordinal — B1's address for
   *   the site B5 is asking about: the stored answer where there is one, the FR-18 snapshot's
   *   default otherwise, taking the first element on the axis that has either. §7.2's *"the
   *   default, never the authority"* settles the **direction** and not the source: a stored answer
   *   outranks the default offered for the same element, and clearing one suppresses that default
   *   rather than falling back to it.
   *
   * `null` where neither answers: an undimensioned row, a member the catalogue does not name, a
   * site nobody has described yet. **The key is never a fallback**: `RenewableEnergyMember` is an
   * internal identifier, and the root `CLAUDE.md` forbids one on any surface a person reads — so an
   * unnamed row renders as an unnamed row, which is a visible defect rather than a
   * plausible-looking wrong word. The screen keeps the ordinal in the legend either way, so a row
   * with no name is still *site 2*.
   */
  readonly dimensionLabel: string | null;
  /**
   * Where the stored value came from (task 36.4) — `reported` for an unanswered field and for whatever a
   * reporter typed, `calculated` for a figure the platform computed: a derivation since task 36.10, and the
   * carbon calculator's Scope 1 and 2 since task 38.4.
   *
   * On the field rather than left to the screen because UC-21's alternate flow makes it a fact
   * about the *value*: B3's figures are *"normally produced by the carbon calculator rather than
   * typed directly"*, and the reporter cannot tell which by looking.
   */
  readonly origin: DisclosureOrigin;
  /**
   * Whether the platform derives this figure rather than asking for it (FR-29; tasks 36.10, 38.4) — so the screen
   * renders it read-only and the write path refuses it. **From the derivation artefact, the same one the refusal
   * reads**, so the two cannot disagree. Off the field since task 38.4, because a derivation whose operands are all
   * disclosures — B3's total and intensity — lists no derivation input a screen could infer it from.
   */
  readonly derived: boolean;
  /** Whether that figure is what `derivedFrom` names, added up (task 290; `isSum`) — `false` wherever `derived` is. */
  readonly summed: boolean;
  /**
   * What a computed figure is worked out from, for the screen to name while it cannot yet be (task 254; FR-29, UC-27) —
   * each operand the reporter answers, a disclosure by its label and module, an input by its key. Empty for a figure the
   * platform does not compute, and for an offered operand, which the figure never waits on (`derivationSources`).
   */
  readonly derivedFrom: readonly DerivationSource[];
  /**
   * UC-34's words on a computed figure (task 38.4): the note on a `calculated` one, or the reason an `overridden` one
   * replaced it — UX-43's *"the superseded computed value alongside the substituted one"* needs the reason beside them.
   * `null` on everything a reporter typed.
   */
  readonly explanation: string | null;
  /** Who replaced the computed figure, on an `overridden` field (task 39.4; FR-36); `null` everywhere else. */
  readonly overriddenBy: OverridingPerson | null;
  readonly ordinal: number;
  readonly kind: DisclosureKind;
  readonly periodType: PeriodType;
  /** The axes this element is dimensioned along; empty for the 109 that are not. */
  readonly axes: readonly string[];
  /**
   * Whether this field is one **row of a repeating group** — an element on a *typed* axis, whose
   * rows are sites, subsidiaries or materials the reporter adds (task 36.2; §7.3).
   *
   * **The screen cannot derive it, and a plausible guess is wrong.** `axes` alone does not say
   * whether a dimension takes an arbitrary identifier or a member of a fixed domain, and "several
   * elements share an axis" — the only other signal on the wire — holds for four *explicit* axes at
   * `2026-05-01` (energy breakdown, reporting scopes, pollutants, waste types), which would offer to
   * add a pollutant row to a fixed classification. Whether an axis is typed is the registry's
   * answer, and this is it, resolved once per axis rather than once per field.
   */
  readonly repeating: boolean;
  /** The presentation order EFRAG gives it, so a step renders as the standard reads. */
  readonly order: number;
  /** `null` where the pinned version's catalogue names no label — logged, and rendered as absent. */
  readonly label: string | null;
  /**
   * Whether that wording is EFRAG's own or this platform's (NFR-24, task 33.2). Carried per field
   * rather than per step because it travels with the text: a screen that renders a label without its
   * standing cannot make UX-47's statement, and of this product's three locales only English is
   * official.
   */
  readonly labelStanding: LabelStanding | null;
  /**
   * The element's help in the request's locale (UX-17): EFRAG's `documentation` label where the
   * package carries one (task 91.1), the platform's own sentence for every other element (task 94).
   * `null` only where the catalogue misses it, which the resolver logs.
   */
  readonly help: string | null;
  /**
   * Whose words the help is, carried beside it for `labelStanding`'s reason (task 94). It is **not**
   * the label's: the platform's help is authored in every locale, so an English field can carry
   * EFRAG's own label above a sentence the platform wrote. `null` where `help` is.
   */
  readonly helpStanding: LabelStanding | null;
  /**
   * The answers a choice field offers, for `enumeration` and `enumeration_set` kinds; `null` for
   * every other kind (task 91.1). Each `value` is the member's taxonomy-qualified name — what the
   * store holds and the export emits — and `label` its wording in the request's locale, `null`
   * where none is held (a country the shared catalogue does not word, task 260).
   */
  readonly options: readonly DisclosureOption[] | null;
  /**
   * The members this field's answer — stored, or the default it shows — names that `options` does not offer, each
   * shaped as an option is (task 260; §12.5.6's task-260 row (1)): a site's country the step pre-filled from the
   * entity, outside the countries the picker offers. `null` where `options` is, and empty where the answer names
   * nothing else. Beside the options rather than among them, so a control is still drawn from what is offered.
   */
  readonly held: readonly DisclosureOption[] | null;
  /**
   * The entity record's answer where the store holds none (task 91.2; FR-27, D-2). **`null` the
   * moment a row exists for this key, in any state** — a field the reporter cleared is a decision,
   * not an invitation to re-fill — and `null` on every field the platform cannot answer, which is
   * most of them. Distinguishable from a stored value by construction: it is a different property,
   * and the value columns beside it stay `null` until something is written.
   */
  readonly defaultValue: DisclosureDefault | null;
  readonly valueNumeric: string | null;
  readonly valueText: string | null;
  readonly valueBoolean: boolean | null;
  readonly valueDate: string | null;
  readonly unitCode: string | null;
  /**
   * The units the standard admits for this element (task 91.4; UX-14).
   *
   * **Empty is *EFRAG states none*, and the two branches UX-14 names are `length` rather than a
   * flag**: one code is a unit the field *shows*, several are a list it *asks* from. 38 of the 78
   * quantitative elements carry any — B4's three emissions take `kg` or `t`, B3's total energy is
   * fixed at `MWh`, and its two fuel breakdowns state nothing at all.
   *
   * Distinct from `unitCode` beside it, which is what a stored row *holds*: this is what it may.
   */
  readonly unitCodes: readonly string[];
  /**
   * The filing's currency, for a `monetary` element; `null` for every other kind (task 36.12).
   *
   * **Deliberately not folded into `unitCodes` above**, which task 91.4 measured as *the units the
   * standard admits* — `measurementGuidance` reaches 42 elements and no monetary one, so an empty
   * `unitCodes` on a monetary field is EFRAG saying nothing, and putting a currency there would make
   * that measurement false. A currency is the **filing's** answer, not the standard's, and the two
   * are different facts that happen to render in the same slot.
   */
  readonly currency: string | null;
  readonly state: DisclosureState;
  /** FR-32's reason, required exactly when the state is `not_available`. */
  readonly notAvailableReason: string | null;
  /** FR-47: this value was carried forward from the prior period and is marked for review. */
  readonly carriedForward: boolean;
  /**
   * Whether the value shown is what the company record gives — its default not yet stored, or a stored answer still
   * equal to it (task 180.3; FR-27, UX-109). Off once the reporter changes it, and for everything the record does not
   * answer: the report's own scope and the template's answers are not the company's.
   */
  readonly fromRecord: boolean;
  /**
   * Whether the answer is the report's scope rather than the reporter's — B1's basis for preparation (task 78.3; FR-27,
   * FR-177; §12.5.6's task-78 row (1)). Shown and never typed into: the write refuses any other option, and the scope
   * is changed on the report itself, which rewrites a stored answer with it.
   */
  readonly followsScope: boolean;
  /**
   * The module this row is answered on, where that is not the step's own — `null` for every row the step asks (task
   * 79.3; `architecture.md` §12.5.6's task-79.3 row). C3 shows each emission's reporting-year figure beside its base and
   * target years as B3 holds it, and answers it there: shown, never typed into on this step.
   */
  readonly answeredIn: string | null;
  /**
   * Whether this field applies to this reporter (task 91.3; FR-28, BR-APP-5).
   *
   * **`false` does not mean empty.** UX-28 requires a value entered before the condition turned to
   * be retained and **restored if the condition returns**, so the value columns above are served
   * exactly as stored —
   * a retained answer is `applicable: false` beside a `state` that is not `missing`, and that pair
   * is the whole of the retention signal.
   */
  readonly applicable: boolean;
  /** Why, for the fields a rule governs; `null` for the ones no rule names, which is most. */
  readonly applicabilityCause: DisclosureApplicabilityCause | null;
  /**
   * Whether a rule over another field on this step reads this one (task 80.1; §12.5.6's task-80.1 row) — a follow-on's
   * question. The browser reads the step again once this field's answer is stored, so the follow-on appears or goes as
   * the reporter answers; the verdict stays the api's.
   */
  readonly drivesApplicability: boolean;
}

/**
 * One value a computed figure is worked out from, as the field names it (task 254): a disclosure the report asks
 * elsewhere, or a derivation input beneath the figure.
 */
export interface DerivationSource {
  readonly source: OperandSource;
  /** The element's key, or the input's. */
  readonly key: string;
  /** A disclosure's label in the reader's locale; `null` for an input, which the browser words (task 36.10). */
  readonly label: string | null;
  /** The module whose step asks a disclosure; `null` for an input, which is on the figure's own step. */
  readonly module: string | null;
  /** The breakdown member a disclosure is read at (task 290); `null` where it is read at the figure's own row. */
  readonly dimensionKey: string | null;
}

/**
 * One value a derived figure is computed from, which is **not** a disclosure (task 36.10; §7.3).
 *
 * **A separate list rather than a `DisclosureField` with a flag.** These carry no state, no unit, no
 * dimension, no applicability and no carry-forward, and they are not exported as facts — so putting
 * them among the fields would make every consumer correct only by remembering to exclude them: the
 * progress count, the export. That is the same objection §7.3 records against storing them in the
 * value table, one layer up. **The validation run reads them since task 254**, but by opting them in
 * — as `input:<key>` fields placed beside their figure (`inputsInScope`) — not by finding them among
 * the fields.
 *
 * **No `label`, and that is not an omission.** EFRAG words these in the Digital Template and not in
 * the taxonomy, so there is no locale in which the package names them — the wording is authored in
 * the message catalogues and resolved in the browser, as `TypeOfWasteAxis`'s own name is (task 36.8).
 * A `label` here would be `null` in all three locales, forever.
 */
export interface DerivationInputField {
  /** The input's key, e.g. `HoursWorkedByOneFullTimeEmployee`. The browser names it from this. */
  readonly key: string;
  /** The element this feeds, so a screen can put the input beside the figure it produces (UC-27). */
  readonly derives: string;
  /**
   * How it is answered — a number, or a yes or a no, held as `1` or `0` (task 79.8): its formula's, so C8's
   * thresholds draw a yes/no and every other input a number field.
   */
  readonly answer: InputAnswer;
  /** What the reporter has stored, as a decimal string; `null` where they have answered nothing. */
  readonly value: string | null;
  /**
   * What the platform offers where they have not — EFRAG's published default, `null` where the
   * artefact registers none. **Distinguishable from `value` by construction**, being a different
   * property: an offer the reporter has accepted without editing is still an offer, and writing it
   * on their behalf would put a number they never chose into a filing.
   */
  readonly offered: string | null;
}

/** One wizard step: a module, and the fields the pinned taxonomy puts in it, in its order. */
export interface DisclosureStep {
  readonly module: string;
  readonly taxonomyVersion: string;
  readonly fields: readonly DisclosureField[];
  /**
   * The derivation inputs this step's own derived figures read (task 36.10). Empty for every module
   * the Digital Template computes no figure for, which is every one but B8, B9 and B10.
   */
  readonly derivationInputs: readonly DerivationInputField[];
  /**
   * The domains this step's **classifications** draw their rows from (task 36.5).
   *
   * **On the step and deliberately not on the field**, which is where `options` puts an
   * enumeration's answers. A classification's members are the same list for every element on the
   * axis — B4's three emissions share 94 pollutants, B7's waste elements share 973 — so a per-field
   * copy is 282 objects for one answer and 973 × N for the next module. The field names its axis;
   * the step carries the axis once.
   */
  readonly axes: readonly DisclosureAxis[];
  /**
   * The target axes this step asks (task 79.3) — which member of each is the base and which the target, so a reader
   * comparing the two years names neither member itself. Empty on a step that asks no target axis.
   */
  readonly targets: readonly DisclosureTarget[];
}

/**
 * One target axis as a step serves it (task 79.3): its key and its two members. The module is the step's own.
 */
export interface DisclosureTarget {
  readonly axis: string;
  readonly base: string;
  readonly target: string;
}

/**
 * A field as the wizard is served it (task 211): the field, and the places a computed or derived figure in it is shown to
 * — its unit's, else its element's, chosen by the rule the files choose by (`presentedPlaces`; §12.5.6's task-211 row
 * (1)). `null` keeps every digit: no places are configured for it, or it holds no figure.
 */
export interface PresentedDisclosureField extends DisclosureField {
  readonly places: number | null;
}

/**
 * A step as the wizard is served it (task 39.3): the step, and the places a computed or derived figure on it is shown to
 * — `presentation_precision`, by unit (§12.5.6's task-39 row (7)), and since task 211 each field's own. **Added by the
 * service, not the use case**: the places are presentation, the same for every step, and the use case answers what the
 * report holds.
 */
export interface PresentedDisclosureStep extends Omit<DisclosureStep, 'fields'> {
  readonly fields: readonly PresentedDisclosureField[];
  /** By unit — what S-09's figure on B3 rounds by (task 39.3), beside each field's own places. */
  readonly precision: Readonly<Record<string, number>>;
  /**
   * How many entries each stored field's change history holds, keyed by `fieldChangeKey` (task 84; §12.5.6's task-84
   * row (2)) — S-07's field footer. **Added by the service, as the places are**: the trail is `core/trace`'s, and the
   * worker's composition of a document has no footer to state it in.
   */
  readonly changeCounts: ReadonlyMap<string, number>;
}

/**
 * One classification axis and the rows a reporter may add from it (task 36.5).
 *
 * **Only classifications appear here.** A *breakdown* axis has no picker — its rows are fixed and
 * already served as fields — and a *typed* axis's rows are identifiers the reporter supplies, so
 * neither has a domain to offer. Which is which is `AxisShapes`' answer, not a property of the axis
 * (AD-4; `DISCLOSURE_AXIS_SHAPE_CONFIG_KIND` carries the reasoning).
 */
export interface DisclosureAxis {
  readonly key: string;
  /** What to call the axis on screen — its default member's label, which is the domain's own name. */
  readonly label: string | null;
  /**
   * Every member the reporter may report along, worded in the request's locale where anything words
   * it — **the domain's leaves only** (task 36.8).
   *
   * A member with children is a *category*, and EFRAG says in the workbook itself that a category
   * is not a valid answer: B7's waste table instructs *"select a Type of waste (Hazardous or
   * Non-Hazardous) rather than a category"*. Derived from parentage rather than registered, unlike
   * the axis's shape, because parentage is in the artefact where shape is nowhere in the package.
   */
  readonly members: readonly DisclosureOption[];
  /**
   * The language the member names are actually in, where that is **not** the reader's (task 36.8).
   *
   * `null` is the ordinary answer and means *in the reader's own language*. EFRAG publishes the EU
   * List of Waste in English alone, so B7's picker answers `en` for every locale but one, and the
   * screen says so — the on-screen counterpart of what UX-47 and UX-98 require of the export.
   *
   * **Not `LabelStanding`**, which these names would answer `official` to: that vocabulary is about
   * *authority* — whose words these are — and is silent about which language they are in. Both are
   * true of a waste entry at once.
   */
  readonly memberLanguage: Locale | null;
}
