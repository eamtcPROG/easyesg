import { RULE_KIND } from '@easyesg/validation';
import { useTranslations } from 'use-intl';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import type { VerificationRule } from '../../../tools/validation/verification-rules';
import { VERIFICATION_MESSAGES } from './verification-messages';

/**
 * What a rule is called: the first question it is about, or *any figure of the report* for the one over all of them.
 *
 * In `shared/` because the summary over the table and the table's rows both name a rule by it.
 */
export function useRuleName(): (input: { readonly rule: VerificationRule; readonly names: VocabularyNames }) => string {
  const t = useTranslations(VERIFICATION_MESSAGES);
  return ({ rule, names }) => {
    if (rule.kind === RULE_KIND.YEAR_OVER_YEAR) return t('anyFigure');
    const [first] = rule.questions;
    return first === undefined ? t('unnamed') : (names.questions.get(first.element)?.name ?? t('unknown'));
  };
}
