import { useTranslations } from 'use-intl';
import type { Item } from '../../../tools/editing/edited-rows';
import { SET_ACT, type SetActsState } from '../../../tools/editing/set-acts';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import {
  verificationFaultsInDraft,
  verificationFieldId,
  type VerificationFault,
} from '../../../tools/validation/verification-faults';
import { NEW_VERIFICATION_RULE, type VerificationRule } from '../../../tools/validation/verification-rules';
import { SetFaults } from '../../shared/set/set-faults';
import { useRuleName } from '../shared/use-rule-name';
import { useVerificationFault } from '../shared/use-verification-fault';
import { VERIFICATION_MESSAGES } from '../shared/verification-messages';

/** What held the rules back, each line naming its rule and leading to its field (UX-111; task 295.4). */
export function VerificationSetFaults({
  faults,
  heldBack,
  rules,
  names,
}: {
  readonly faults: readonly VerificationFault[];
  readonly heldBack: SetActsState['heldBack'];
  readonly rules: readonly Item<VerificationRule>[];
  readonly names: VocabularyNames;
}) {
  const t = useTranslations(`${VERIFICATION_MESSAGES}.faults`);
  const word = useVerificationFault();
  const nameOf = useRuleName();
  const held = new Map(rules.map(({ id, value }) => [id, value]));
  const shown = heldBack === SET_ACT.SAVE ? verificationFaultsInDraft(faults) : faults;

  return (
    <SetFaults
      heldBack={heldBack}
      items={shown.map((fault) => ({
        fieldId: verificationFieldId(fault),
        message: t('of', {
          rule: nameOf({ rule: held.get(fault.rule) ?? NEW_VERIFICATION_RULE, names }),
          message: word(fault),
        }),
      }))}
    />
  );
}
