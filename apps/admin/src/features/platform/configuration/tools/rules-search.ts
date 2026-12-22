import { RULE_FAMILY, type RuleFamily } from '@easyesg/contracts';

/**
 * A-05's three views (task 294; `design_spec.md` §4.7), one per rule family: the emission factors, which are the
 * screen's own address, the applicability thresholds and the validation rules.
 *
 * **Named for the reader of an address and mapped to the family**, rather than written as the family's wire value: the
 * wire's `applicability` is an engineering word, and an address is a place a person may read or be sent.
 */
export const RULES_VIEW = {
  FACTORS: 'factors',
  THRESHOLDS: 'thresholds',
  VALIDATION: 'validation',
} as const;

export type RulesView = (typeof RULES_VIEW)[keyof typeof RULES_VIEW];

export const FAMILY_OF_VIEW: Readonly<Record<RulesView, RuleFamily>> = {
  [RULES_VIEW.FACTORS]: RULE_FAMILY.FACTOR_SET,
  [RULES_VIEW.THRESHOLDS]: RULE_FAMILY.APPLICABILITY,
  [RULES_VIEW.VALIDATION]: RULE_FAMILY.VALIDATION_RULES,
};

/** A-05's addressable state (UX-4). Absent is the factors — a default is never written. */
export interface RulesSearch {
  readonly view?: Exclude<RulesView, typeof RULES_VIEW.FACTORS>;
}

/** What the router hands `validateSearch`, narrowed: a view this screen does not know is no choice. */
export const readRulesSearch = (raw: Record<string, unknown>): RulesSearch =>
  raw.view === RULES_VIEW.THRESHOLDS || raw.view === RULES_VIEW.VALIDATION ? { view: raw.view } : {};

export const rulesViewOf = (search: RulesSearch): RulesView => search.view ?? RULES_VIEW.FACTORS;

export const withRulesView = (view: RulesView): RulesSearch => readRulesSearch({ view });
