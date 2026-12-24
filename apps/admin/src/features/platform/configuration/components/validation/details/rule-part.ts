import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import type { VerificationRule } from '../../../tools/validation/verification-rules';

/** What each part of an opened rule is handed: the rule whole, since a part's change is a change of the rule. */
export interface RulePart {
  readonly id: string;
  readonly rule: VerificationRule;
  readonly names: VocabularyNames;
  /** Whether what is missing is being pointed out. */
  readonly asked: boolean;
  readonly onChange: (rule: VerificationRule) => void;
}
