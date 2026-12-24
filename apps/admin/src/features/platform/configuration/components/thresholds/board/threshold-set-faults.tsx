import { useTranslations } from 'use-intl';
import type { Item } from '../../../tools/editing/edited-rows';
import { SET_ACT, type SetActsState } from '../../../tools/editing/set-acts';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import { thresholdFaultsInDraft, thresholdFieldId, type ThresholdFault } from '../../../tools/thresholds/threshold-faults';
import { NEW_THRESHOLD, type ThresholdRule } from '../../../tools/thresholds/threshold-rules';
import { SetFaults } from '../../shared/set/set-faults';
import { THRESHOLD_MESSAGES } from '../shared/threshold-messages';
import { useThresholdFault } from '../shared/use-threshold-fault';
import { useThresholdName } from '../shared/use-threshold-name';

/** What held the thresholds back, each line naming its rule and leading to its field (UX-111; task 295.3). */
export function ThresholdSetFaults({
  faults,
  heldBack,
  rules,
  names,
}: {
  readonly faults: readonly ThresholdFault[];
  readonly heldBack: SetActsState['heldBack'];
  readonly rules: readonly Item<ThresholdRule>[];
  readonly names: VocabularyNames;
}) {
  const t = useTranslations(`${THRESHOLD_MESSAGES}.faults`);
  const word = useThresholdFault();
  const nameOf = useThresholdName();
  const held = new Map(rules.map(({ id, value }) => [id, value]));
  const shown = heldBack === SET_ACT.SAVE ? thresholdFaultsInDraft(faults) : faults;

  return (
    <SetFaults
      heldBack={heldBack}
      items={shown.map((fault) => ({
        fieldId: thresholdFieldId(fault),
        message: t('of', { rule: nameOf({ rule: held.get(fault.rule) ?? NEW_THRESHOLD, names }), message: word(fault) }),
      }))}
    />
  );
}
