import type {
  RuleDraft,
  RuleFamily,
  RuleFamilySet,
  RuleRevisionInput,
  RuleVersion,
} from '../models/rules-console.model';

/**
 * A-05's store (tasks 67.8, 295) — the three families' sets, read from `config.entry_*` directly as A-03's and A-04's
 * are, and each change of one against what its author read. **Its adapter maps the store's errors onto this module's
 * refusals**: a payload the family's reader would refuse (tasks 37.4, 41.1, 67.8), a set or a draft a colleague changed
 * since, a window that meets a published one.
 */
export interface RulesConsoleStore {
  sets(): Promise<readonly RuleFamilySet[]>;

  saveDraft(input: RuleRevisionInput): Promise<RuleDraft>;

  /** The draft given up; answers the version it was. */
  discardDraft(input: {
    readonly family: RuleFamily;
    readonly scope: string;
    readonly draftedAt: number;
  }): Promise<string>;

  publish(input: RuleRevisionInput): Promise<RuleVersion>;

  /** The version put back in the revision's window, or null where it was the window's first. */
  revert(input: { readonly family: RuleFamily; readonly scope: string; readonly revision: number }): Promise<RuleVersion | null>;
}

export const RULES_CONSOLE_STORE = Symbol('RULES_CONSOLE_STORE');
