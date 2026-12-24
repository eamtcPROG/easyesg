import { useFormatter, useTranslations } from 'use-intl';
import { NUMBER_FAULT, unreadIn } from '../../../tools/editing/typed-decimal';
import { VERIFICATION_FIELD, verificationFieldId } from '../../../tools/validation/verification-faults';
import { DecimalField } from '../../shared/fields/decimal-field';
import { FieldGroup } from '../../shared/fields/field-group';
import { useVerificationFault } from '../shared/use-verification-fault';
import { VERIFICATION_MESSAGES } from '../shared/verification-messages';
import type { RulePart } from './rule-part';

const BOUNDS = [VERIFICATION_FIELD.MIN, VERIFICATION_FIELD.MAX] as const;

/** The least and the most a figure may be (task 295.4) — either of them, or both. */
export function RuleBounds({ id, rule, asked, onChange }: RulePart) {
  const t = useTranslations(`${VERIFICATION_MESSAGES}.details`);
  const format = useFormatter();
  const word = useVerificationFault();
  const neither = asked && rule.min.trim() === '' && rule.max.trim() === '';
  return (
    <FieldGroup legend={t('bounds')}>
      <div className="grid grid-cols-2 items-start gap-[var(--space-5)]">
        {BOUNDS.map((bound) => (
          <div key={bound} className="flex flex-col gap-[var(--space-2)]">
            <span aria-hidden="true" className="t-caption text-[var(--text-body)]">
              {t(bound)}
            </span>
            <DecimalField
              id={verificationFieldId({ rule: id, field: bound })}
              label={t(bound)}
              value={rule[bound]}
              fault={unreadIn({ text: rule[bound], format })}
              asked={asked}
              onChange={(text) => onChange({ ...rule, [bound]: text })}
            />
          </div>
        ))}
      </div>
      {neither ? (
        <p className="t-caption text-[var(--state-error)]">{word({ field: VERIFICATION_FIELD.MIN, fault: NUMBER_FAULT.MISSING })}</p>
      ) : null}
    </FieldGroup>
  );
}
