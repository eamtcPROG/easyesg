import type { components } from './generated/v1';

/**
 * Disclosure vocabularies (FR-24 … FR-32, FR-40; tasks 34.1, 89, 35.2) — the consumer-side
 * declarations of values `apps/api` derives from its own `DISCLOSURE_STATE` and `REPORT_STATUS`
 * objects, and `@easyesg/vsme` from `DISCLOSURE_KIND`.
 *
 * Three copies for `membership.ts`'s stated reason: the api **produces** this package and must never
 * import it, so each is a mirror changed together with its source by hand. What these add over the
 * generated unions is the **runtime** value — the wizard writes `state: 'ok'` on every blur and
 * branches on `kind` to choose a control, and neither may be a literal at the site.
 *
 * **`DISCLOSURE_KIND` is mirrored rather than imported from `@easyesg/vsme`** (task 35.2). That
 * package dual-builds to `dist/` for its Node consumers (architecture.md OQ-47) and carries the
 * generated 143-descriptor facade; a browser bundle needs ten strings, and this package is already
 * the one both front ends read vocabularies from.
 *
 * **Each mirror is held against the generated enum at compile time**, below — one notch tighter
 * than the other mirrors, whose drift surfaces at `openapi:check`. A value added to the api's copy
 * and not here fails `pnpm typecheck` in this package, naming the mirror.
 */

/**
 * What a stored value *is*, beyond its contents — FR-40's five validation states plus the three that
 * are answers rather than verdicts (FR-30, FR-31, FR-32). §6.4 gives each a mark, a label and a
 * colour role; `missing` is the only one that is not an answer.
 */
export const DISCLOSURE_STATE = {
  OK: 'ok',
  MISSING: 'missing',
  INCONSISTENCY: 'inconsistency',
  ERROR: 'error',
  INVALID_URL: 'invalid_url',
  NOT_AVAILABLE: 'not_available',
  NOT_MATERIAL: 'not_material',
  NIL_RETURN: 'nil_return',
} as const;

export type DisclosureState = (typeof DISCLOSURE_STATE)[keyof typeof DISCLOSURE_STATE];

/**
 * What a disclosure *is*, as a form branches on it. The unit-bearing XBRL types collapse to
 * `numeric`: a mass and a volume are the same control, a number with a unit.
 */
export const DISCLOSURE_KIND = {
  TEXT: 'text',
  TEXT_BLOCK: 'text_block',
  BOOLEAN: 'boolean',
  DATE: 'date',
  YEAR: 'year',
  MONETARY: 'monetary',
  NUMERIC: 'numeric',
  PERCENT: 'percent',
  ENUMERATION: 'enumeration',
  ENUMERATION_SET: 'enumeration_set',
} as const;

export type DisclosureKind = (typeof DISCLOSURE_KIND)[keyof typeof DISCLOSURE_KIND];

/**
 * Which of §7.3's four typed value columns a kind is stored in — the operation over the vocabulary,
 * beside it (root `CLAUDE.md`: *"an operation over a vocabulary lives with the vocabulary, not with
 * each caller"*). A **mirror of `@easyesg/vsme`'s `COLUMN_OF_KIND`**, kept by hand like the objects
 * above; total over the kind, so a kind added here fails to compile until its column is decided.
 * **No workspace sees both copies**, so no compile-time hold joins them — the row in
 * `architecture.md` §12.5.6 records the limit. `year` is text on purpose: a calendar year is never
 * arithmetic, and stored as a number it renders as "2 026".
 */
export const VALUE_COLUMN = {
  NUMERIC: 'numeric',
  TEXT: 'text',
  BOOLEAN: 'boolean',
  DATE: 'date',
} as const;

export type ValueColumn = (typeof VALUE_COLUMN)[keyof typeof VALUE_COLUMN];

export const COLUMN_OF_KIND: Readonly<Record<DisclosureKind, ValueColumn>> = {
  [DISCLOSURE_KIND.TEXT]: VALUE_COLUMN.TEXT,
  [DISCLOSURE_KIND.TEXT_BLOCK]: VALUE_COLUMN.TEXT,
  [DISCLOSURE_KIND.BOOLEAN]: VALUE_COLUMN.BOOLEAN,
  [DISCLOSURE_KIND.DATE]: VALUE_COLUMN.DATE,
  [DISCLOSURE_KIND.YEAR]: VALUE_COLUMN.TEXT,
  [DISCLOSURE_KIND.MONETARY]: VALUE_COLUMN.NUMERIC,
  [DISCLOSURE_KIND.NUMERIC]: VALUE_COLUMN.NUMERIC,
  [DISCLOSURE_KIND.PERCENT]: VALUE_COLUMN.NUMERIC,
  [DISCLOSURE_KIND.ENUMERATION]: VALUE_COLUMN.TEXT,
  [DISCLOSURE_KIND.ENUMERATION_SET]: VALUE_COLUMN.TEXT,
};

/** Whether an answer of this kind is a number a rule can compare or add — a year is not, and is stored as text. */
export const isNumberKind = (kind: DisclosureKind): boolean => COLUMN_OF_KIND[kind] === VALUE_COLUMN.NUMERIC;

/**
 * Where a report stands. `open` and `locked` follow the reporting period's lock, which is their
 * only writer (FR-22); the other two are written by tasks 41.3 and 47 and not yet reachable.
 */
export const REPORT_STATUS = {
  OPEN: 'open',
  LOCKED: 'locked',
  READY_TO_FILE: 'ready_to_file',
  FILED: 'filed',
} as const;

export type ReportStatus = (typeof REPORT_STATUS)[keyof typeof REPORT_STATUS];

/**
 * D-A's report-level scope (FR-177, OQ-12) — the `report_scope_known` CHECK's vocabulary, mirrored here like the objects
 * above since task 179.3, when the wizard first branched on it: a Basic report's module list stops at B11.
 */
export const REPORT_SCOPE = {
  BASIC: 'basic',
  BASIC_AND_COMPREHENSIVE: 'basic_and_comprehensive',
} as const;

export type ReportScope = (typeof REPORT_SCOPE)[keyof typeof REPORT_SCOPE];

/**
 * The scope a report is created with unless its creator chooses otherwise — Basic, FR-177's default (task 78.4): S-39
 * opens on it. The api applies the same default to a request naming none, from its own copy beside its own vocabulary.
 */
export const DEFAULT_REPORT_SCOPE: ReportScope = REPORT_SCOPE.BASIC;

/** Is this unvalidated value one of the scopes? Beside the set, not retyped at each reader — a radio answers a string. */
export const isReportScope = (value: unknown): value is ReportScope =>
  (Object.values(REPORT_SCOPE) as readonly unknown[]).includes(value);

/**
 * Where a stored value came from (task 36.4) — the `report_disclosure_value_origin_known` CHECK's
 * vocabulary, mirrored here like the objects above.
 *
 * **Three members and one reachable**, which is `REPORT_STATUS`'s own arrangement and stated for
 * its reason: a `CHECK` is frozen history the day it ships, so the set is declared once rather than
 * migrated a member at a time. `CALCULATED` arrives with task 39.2's return from the carbon
 * calculator (UC-33) and `OVERRIDDEN` with task 38.5's UC-34; until then every row is `REPORTED`
 * and a client may render the other two without meeting them.
 */
export const DISCLOSURE_ORIGIN = {
  REPORTED: 'reported',
  CALCULATED: 'calculated',
  OVERRIDDEN: 'overridden',
} as const;

export type DisclosureOrigin = (typeof DISCLOSURE_ORIGIN)[keyof typeof DISCLOSURE_ORIGIN];

/**
 * The compile-time hold. `Same<A, B>` is `true` only when the two unions are identical in both
 * directions; assigning it to `true` fails to compile the moment either side gains or loses a
 * member, and the failing line names which mirror drifted.
 */
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

type GeneratedState = components['schemas']['DisclosureFieldDto']['state'];
type GeneratedKind = components['schemas']['DisclosureFieldDto']['kind'];
type GeneratedReportStatus = components['schemas']['ReportResponseDto']['status'];
type GeneratedReportScope = components['schemas']['ReportResponseDto']['scope'];
type GeneratedOrigin = components['schemas']['DisclosureFieldDto']['origin'];
type GeneratedComparability = components['schemas']['PriorPeriodValueDto']['comparability'];
type GeneratedCondition = components['schemas']['ApplicabilityCauseDto']['condition'];

const disclosureStateMirrorsTheApi: Same<DisclosureState, GeneratedState> = true;
const disclosureKindMirrorsTheApi: Same<DisclosureKind, GeneratedKind> = true;
const reportStatusMirrorsTheApi: Same<ReportStatus, GeneratedReportStatus> = true;
const reportScopeMirrorsTheApi: Same<ReportScope, GeneratedReportScope> = true;
const disclosureOriginMirrorsTheApi: Same<DisclosureOrigin, GeneratedOrigin> = true;
const comparabilityMirrorsTheApi: Same<Comparability, GeneratedComparability> = true;
const applicabilityConditionMirrorsTheApi: Same<ApplicabilityCondition, GeneratedCondition> = true;

// Read once so the holds are not "unused" to the compiler; they exist for their types alone.
void disclosureStateMirrorsTheApi;
void disclosureKindMirrorsTheApi;
void reportStatusMirrorsTheApi;
void reportScopeMirrorsTheApi;
void disclosureOriginMirrorsTheApi;
void comparabilityMirrorsTheApi;
void applicabilityConditionMirrorsTheApi;

/**
 * Whether last year's answer can stand beside this year's input (FR-46; task 34.3's vocabulary,
 * mirrored here at 36.14 when the wizard became its first browser reader).
 *
 * A comparison is only a comparison when both sides measure the same thing, and the two reports may
 * be pinned to different taxonomy versions (DR-4). This is the api's answer to that question, not
 * the browser's to re-derive.
 */
export const COMPARABILITY = {
  /** The element is in both pinned versions with the same kind and period type. */
  COMPARABLE: 'comparable',
  /** Not in *this* report's version — last year reported something this year's taxonomy drops. */
  ELEMENT_ABSENT: 'element_absent',
  /** In both, but its kind or period type moved. A duration that became an instant is not it. */
  SHAPE_CHANGED: 'shape_changed',
} as const;

export type Comparability = (typeof COMPARABILITY)[keyof typeof COMPARABILITY];

/**
 * How an applicability rule decides whether a field is asked (FR-28; task 91.3's vocabulary, mirrored
 * here at task 95 when S-07 became its first browser reader).
 *
 * The api words no sentence about a rule (*"the client words the announcement from this plus the
 * values below"*), so the browser branches on the kind to say why a field is asked or hidden — one
 * sentence per kind, which is a branch, which is why the value must exist at runtime here.
 */
export const APPLICABILITY_CONDITION = {
  /** A B1 number at or above a threshold — the headcount rules. */
  NUMERIC_AT_LEAST: 'numeric_at_least',
  /** Any row of B1's listed elements answered — the site rule. */
  ANY_ROW_ANSWERED: 'any_row_answered',
  /** A choice within listed members, or below one — the NACE rules, and a choice of *other* (task 80.1). */
  MEMBER_WITHIN: 'member_within',
  /** A yes/no answered yes — a follow-on's question (task 80.1). */
  IS_TRUE: 'is_true',
} as const;

export type ApplicabilityCondition = (typeof APPLICABILITY_CONDITION)[keyof typeof APPLICABILITY_CONDITION];

/** Whether a value read out of the thresholds' own content names one — A-05 reads that content as the store holds it. */
export const isApplicabilityCondition = (value: unknown): value is ApplicabilityCondition =>
  Object.values(APPLICABILITY_CONDITION).some((condition) => condition === value);

/**
 * How a derivation input is answered (task 79.8) — a number, or a yes or a no — the mirror of `apps/api`'s
 * `INPUT_ANSWER`, which its formula decides. S-07 branches on it to draw C8's thresholds as yes/no questions and
 * every other input as a number field, so the value must exist at runtime here.
 */
export const INPUT_ANSWER = { NUMBER: 'number', YES_NO: 'yes_no' } as const;

export type InputAnswer = (typeof INPUT_ANSWER)[keyof typeof INPUT_ANSWER];

const inputAnswerMirrorsTheApi: Same<InputAnswer, components['schemas']['DerivationInputDto']['answer']> = true;
void inputAnswerMirrorsTheApi;

/**
 * Where a computed figure's operand is answered (task 254) — a disclosure the report asks on its own step, or a
 * derivation input beneath the figure — the mirror of `apps/api`'s `OPERAND_SOURCE`. S-07 branches on it to name what a
 * figure waits on: a disclosure by its label and module, an input by the word its box carries.
 */
export const DERIVATION_OPERAND_SOURCE = { DISCLOSURE: 'disclosure', INPUT: 'input' } as const;

export type DerivationOperandSource = (typeof DERIVATION_OPERAND_SOURCE)[keyof typeof DERIVATION_OPERAND_SOURCE];

const operandSourceMirrorsTheApi: Same<DerivationOperandSource, components['schemas']['DerivationSourceDto']['source']> = true;
void operandSourceMirrorsTheApi;

/**
 * A yes/no input as it is written and read — `1` for yes, `0` for no (task 79.8): the column every input is held in is a
 * number, and the api refuses anything else for such an input. The mirror of `apps/api`'s `YES_NO_INPUT`.
 */
export const YES_NO_INPUT = { YES: '1', NO: '0' } as const;

/**
 * How an `enumeration_set` answer is written: the chosen members, space-separated.
 *
 * **A mirror of `@easyesg/vsme`'s, kept by hand like `COLUMN_OF_KIND` above and for its reason**:
 * that package dual-builds for its Node consumers and carries the generated 143-descriptor facade,
 * and a browser bundle needs one character. The api reads the original directly (task 36.13); this
 * copy is what the two front ends read.
 */
export const MEMBER_SEPARATOR = ' ';

/** The members a set-valued value holds, in the order they were chosen. Beside the separator. */
export const membersOf = (value: string): readonly string[] =>
  value.split(/\s+/u).filter((member) => member !== '');
