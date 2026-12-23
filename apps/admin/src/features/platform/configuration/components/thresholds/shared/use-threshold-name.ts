import { useTranslations } from 'use-intl';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import type { ThresholdRule } from '../../../tools/thresholds/threshold-rules';
import { THRESHOLD_MESSAGES } from './threshold-messages';

/**
 * What a threshold is called: the first question it asks for, a rule having no name of its own.
 *
 * In `shared/` because the summary over the table and the table's rows both name a rule by it.
 */
export function useThresholdName(): (input: { readonly rule: ThresholdRule; readonly names: VocabularyNames }) => string {
  const t = useTranslations(THRESHOLD_MESSAGES);
  return ({ rule, names }) => {
    const [first] = rule.elements;
    return first === undefined ? t('unnamed') : (names.questions.get(first)?.name ?? t('unknown'));
  };
}
