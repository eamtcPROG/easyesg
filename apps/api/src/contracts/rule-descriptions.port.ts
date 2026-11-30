/**
 * What a validation rule checks, for naming it where its findings are counted (task 69.4; `architecture.md` §12.5.6's
 * task-69 row (4)) — A-06's top rule firings name a rule by the field it sits on and its kind, since the rule set's
 * messages are shared by many rules.
 *
 * **In `contracts/` because the rules are `core/validation`'s and their reader is `platform/metering`**, which may not
 * import the core's vocabulary.
 */
export interface RuleDescription {
  /** The rule's kind, a member of `@easyesg/validation`'s `RULE_KIND`. */
  readonly kind: string;
  /** The field the rule sits on — a sum's total, any other rule's first field — or `null` for one naming none. */
  readonly elementKey: string | null;
}

export interface RuleDescriptions {
  /** The rules of the set in force today, by id. A rule since withdrawn is absent. */
  inForce(): ReadonlyMap<string, RuleDescription>;
}

/** DI token beside the interface, so a consumer imports one thing (CLAUDE.md, P-7). */
export const RULE_DESCRIPTIONS = Symbol('RULE_DESCRIPTIONS');
