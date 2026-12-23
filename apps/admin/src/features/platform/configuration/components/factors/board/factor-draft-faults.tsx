import type { RuleRevision } from '@easyesg/contracts';
import { useTranslations } from 'use-intl';
import { SET_ACT, type SetActsState } from '../../../tools/editing/set-acts';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import { factorFaultsInDraft, factorFieldId, type FactorFault } from '../../../tools/factors/factor-faults';
import { windowEffect } from '../../../tools/factors/factor-revision';
import type { FactorHeader } from '../../../tools/factors/factor-sources';
import { SetFaults } from '../../shared/set/set-faults';
import { FACTOR_MESSAGES } from '../shared/factor-messages';
import { useFactorFault } from '../shared/use-factor-fault';

/** What held the revision back, each line naming its source and leading to its field (UX-111; task 295.2). */
export function FactorDraftFaults({
  scope,
  revisions,
  header,
  faults,
  heldBack,
  names,
}: {
  readonly scope: string;
  readonly revisions: readonly RuleRevision[];
  readonly header: FactorHeader;
  readonly faults: readonly FactorFault[];
  readonly heldBack: SetActsState['heldBack'];
  readonly names: VocabularyNames;
}) {
  const t = useTranslations(FACTOR_MESSAGES);
  const word = useFactorFault();
  const effect = windowEffect({ revisions, window: header });
  const overlapped = 'revision' in effect ? effect.revision : undefined;
  const shown = heldBack === SET_ACT.SAVE ? factorFaultsInDraft(faults) : faults;

  return (
    <SetFaults
      heldBack={heldBack}
      items={shown.map((fault) => {
        const { source, field, unit } = fault;
        const message = word({ ...fault, overlapped });
        return {
          fieldId: factorFieldId({ scope, field, source, unit }),
          message: source === null ? message : t('faults.of', { source: names.sources.get(source) ?? t('unnamed'), message }),
        };
      })}
    />
  );
}
