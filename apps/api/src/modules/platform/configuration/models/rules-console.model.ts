/**
 * A-05's rule families (task 67.8; UC-80 … UC-82; FR-71 … FR-74) — the three configuration kinds a Platform
 * Administrator publishes from the console: emission factor sets (effective-dated, one per country), the conditional-
 * applicability thresholds (one per standard) and the validation rule set (one per standard). **The family is the wire's
 * word; the kind is the store's**, mapped once by the store's adapter.
 */
export const RULE_FAMILY = {
  FACTOR_SET: 'factor_set',
  APPLICABILITY: 'applicability',
  VALIDATION_RULES: 'validation_rules',
} as const;

export type RuleFamily = (typeof RULE_FAMILY)[keyof typeof RULE_FAMILY];

export const isRuleFamily = (value: unknown): value is RuleFamily =>
  typeof value === 'string' && (Object.values(RULE_FAMILY) as readonly string[]).includes(value);

/**
 * The families whose revisions apply from a day (task 295): the factor sets alone. A threshold or a validation rule is
 * in force with no end, so a window on either is refused rather than stored and ignored.
 */
export const isDatedFamily = (family: RuleFamily): boolean => family === RULE_FAMILY.FACTOR_SET;

/** The window a revision applies to — calendar days, the end exclusive; null where it is open on that side. */
export interface RuleWindow {
  readonly validFrom: string | null;
  readonly validTo: string | null;
}

/** A revision in force for its window. Read only: a published revision never changes. */
export interface RuleRevision extends RuleWindow {
  readonly revision: number;
  readonly publishedAt: Date;
  /** The revision a revert puts back — the one in force in this window before it; null where it opened the window. */
  readonly revertsTo: number | null;
  readonly payload: Record<string, unknown>;
}

/** The set's one draft, shared by the operators who may publish it. */
export interface RuleDraft extends RuleWindow {
  /** The version the draft is, which A-08's log names. */
  readonly id: string;
  readonly payload: Record<string, unknown>;
  readonly draftedAt: Date;
  /** The operator who saved it last, by address; null where their account is gone. */
  readonly draftedBy: string | null;
}

/** One set A-05 edits — a family for one scope: its revisions in force, earliest window first, and its draft. */
export interface RuleFamilySet {
  readonly family: RuleFamily;
  readonly scope: string;
  /** The number the next publication takes, the draft's included. */
  readonly nextRevision: number;
  readonly revisions: readonly RuleRevision[];
  readonly draft: RuleDraft | null;
}

/** What an operator read of a set, and what every change of theirs is made against. */
export interface RuleSetReading {
  readonly revisions: readonly number[];
  readonly draftedAt: number | null;
}

/** A revision as an operator wrote it — saved as the draft, or published. */
export interface RuleRevisionInput extends RuleWindow {
  readonly family: RuleFamily;
  readonly scope: string;
  readonly payload: Record<string, unknown>;
  readonly read: RuleSetReading;
  readonly operatorId: string;
}

/** A version written by a change: what the audit row names, and its number. */
export interface RuleVersion {
  readonly id: string;
  readonly revision: number;
}
