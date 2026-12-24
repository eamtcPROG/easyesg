import { Select } from '@easyesg/ui';
import { fillsMessage } from '@easyesg/validation';
import { useTranslations } from 'use-intl';
import { NUMBER_FAULT } from '../../../tools/editing/typed-decimal';
import { VERIFICATION_FAULT, VERIFICATION_FIELD, verificationFieldId } from '../../../tools/validation/verification-faults';
import { mayCarry } from '../../../tools/validation/verification-rules';
import { useVerificationFault } from '../shared/use-verification-fault';
import { VERIFICATION_MESSAGES } from '../shared/verification-messages';
import { MessageWhole } from './message-whole';
import type { RulePart } from './rule-part';

/**
 * The message an organization reads when a rule finds something (task 295.4; FR-73 item 3; NFR-79) — chosen among those
 * the release holds that fit the check, and shown whole beneath. Its words are the release's to change (OQ-43), so this
 * chooses and never writes.
 */
export function RuleMessageField({ id, rule, names, asked, onChange }: RulePart) {
  const t = useTranslations(`${VERIFICATION_MESSAGES}.message`);
  const word = useVerificationFault();
  const field = VERIFICATION_FIELD.MESSAGE;
  const message = names.messages.get(rule.message);
  const fit = names.vocabulary.messages.filter(({ quotes }) => fillsMessage({ kind: rule.kind, quotes }));
  const unfit = message !== undefined && !mayCarry({ kind: rule.kind, message });

  return (
    <div className="flex min-w-0 flex-col gap-[var(--space-3)]">
      <Select
        id={verificationFieldId({ rule: id, field })}
        label={t('label')}
        help={t('help')}
        placeholder={t('choose')}
        value={rule.message}
        options={fit.map(({ key, happened }) => ({ value: key, label: happened }))}
        error={
          unfit || (asked && message === undefined)
            ? word({ field, fault: unfit ? VERIFICATION_FAULT.UNFIT : NUMBER_FAULT.MISSING })
            : undefined
        }
        onValueChange={(key) => {
          if (key !== '') onChange({ ...rule, message: key });
        }}
      />
      {message === undefined ? null : <MessageWhole message={message} />}
    </div>
  );
}
