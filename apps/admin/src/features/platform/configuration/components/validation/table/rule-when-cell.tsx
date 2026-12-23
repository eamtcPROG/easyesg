import { CONDITION_KIND } from '@easyesg/validation';
import { useTranslations } from 'use-intl';
import { memberName, type VocabularyNames } from '../../../tools/editing/vocabulary-names';
import type { RuleWhen } from '../../../tools/validation/verification-rules';
import { NAMED } from '../../shared/table/named-in-sentence';
import { VERIFICATION_MESSAGES } from '../shared/verification-messages';

/** When a rule applies, in the table (task 295.4; `A-05-validation`): always, or after another question's answer. */
export function RuleWhenCell({ when, names }: { readonly when: RuleWhen | null; readonly names: VocabularyNames }) {
  const t = useTranslations(`${VERIFICATION_MESSAGES}.when`);
  if (when === null) return <span className="block py-[6px] text-[var(--text-muted)] [font:400_14px/20px_var(--font-text)]">{t('always')}</span>;
  const question = names.questions.get(when.element);
  if (question === undefined) return <span className="block py-[6px] text-[var(--text-muted)] [font:400_14px/20px_var(--font-text)]">{t('unwritten')}</span>;
  const choice = memberName(names, { list: question.choices, key: when.member }) ?? t('unknown');
  return (
    <span className="block py-[6px] [font:400_14px/20px_var(--font-text)] text-[var(--text-body)]">
      {when.kind === CONDITION_KIND.HAS_MEMBER
        ? t.rich('hasMember', { ...NAMED, question: question.name, choice })
        : t.rich(when.kind === CONDITION_KIND.IS_TRUE ? 'isTrue' : 'answered', { ...NAMED, question: question.name })}
    </span>
  );
}
