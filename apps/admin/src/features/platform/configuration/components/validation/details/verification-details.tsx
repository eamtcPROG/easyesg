import { Select } from '@easyesg/ui';
import { RULE_KIND, isRuleKind, takesCondition } from '@easyesg/validation';
import { useTranslations } from 'use-intl';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import { verdictsOf, withKind, type VerificationRule } from '../../../tools/validation/verification-rules';
import { VERIFICATION_MESSAGES } from '../shared/verification-messages';
import { RuleBounds } from './rule-bounds';
import { RuleMessageField } from './rule-message-field';
import { RuleQuestions } from './rule-questions';
import { RuleTotal } from './rule-total';
import { RuleWhenFields } from './rule-when-fields';

/**
 * A rule opened (task 295.4; `A-05-validation`): what it checks and what that results in, the questions it is about and
 * when — beside the message the organization reads. **Which fields there are follows from the check**, so nothing is
 * asked for that the check would not use.
 */
export function VerificationDetails({
  id,
  rule,
  names,
  asked,
  onChange,
}: {
  readonly id: string;
  readonly rule: VerificationRule;
  readonly names: VocabularyNames;
  readonly asked: boolean;
  readonly onChange: (rule: VerificationRule) => void;
}) {
  const t = useTranslations(`${VERIFICATION_MESSAGES}.details`);
  const tKinds = useTranslations(`${VERIFICATION_MESSAGES}.kinds`);
  const tVerdicts = useTranslations(`${VERIFICATION_MESSAGES}.verdicts`);
  const parts = { id, rule, names, asked, onChange };

  return (
    <div className="grid grid-cols-1 items-start gap-[var(--space-6)] lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-[var(--space-5)]">
        <div className="grid grid-cols-1 items-start gap-[var(--space-5)] sm:grid-cols-2">
          <Select
            label={t('kind')}
            value={rule.kind}
            options={Object.values(RULE_KIND).map((kind) => ({ value: kind, label: tKinds(kind) }))}
            onValueChange={(kind) => {
              if (isRuleKind(kind) && kind !== rule.kind) onChange(withKind({ rule, kind, messages: names.messages }));
            }}
          />
          <Select
            label={t('verdict')}
            help={t('verdictHelp')}
            value={rule.verdict}
            options={verdictsOf(rule.kind).map((verdict) => ({ value: verdict, label: tVerdicts(verdict) }))}
            onValueChange={(chosen) => {
              const verdict = verdictsOf(rule.kind).find((each) => each === chosen);
              if (verdict !== undefined) onChange({ ...rule, verdict });
            }}
          />
        </div>
        {rule.kind === RULE_KIND.YEAR_OVER_YEAR ? (
          <p className="t-body text-[var(--text-body)]">{t('everyFigure')}</p>
        ) : (
          <RuleQuestions {...parts} />
        )}
        {rule.kind === RULE_KIND.SUM ? <RuleTotal {...parts} /> : null}
        {rule.kind === RULE_KIND.RANGE ? <RuleBounds {...parts} /> : null}
        {takesCondition(rule.kind) ? <RuleWhenFields {...parts} /> : null}
      </div>
      <RuleMessageField {...parts} />
    </div>
  );
}
