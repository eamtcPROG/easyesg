import type { RuleFamilySet, RulesVocabulary } from '@easyesg/contracts';
import { useMemo, type ComponentType } from 'react';
import type { SearchChange } from '~/shared/search-change';
import { RULES_VIEW, type RulesSearch, type RulesView } from '../../tools/address/rules-search';
import { vocabularyNames, type VocabularyNames } from '../../tools/editing/vocabulary-names';
import { FactorSet } from '../factors/board/factor-set';
import { ThresholdSet } from '../thresholds/board/threshold-set';
import { VerificationSet } from '../validation/board/verification-set';

interface SetEditorProps {
  readonly set: RuleFamilySet;
  readonly names: VocabularyNames;
  readonly search: RulesSearch;
  readonly onSearchChange: SearchChange<RulesSearch>;
}

const EDITOR: Readonly<Record<RulesView, ComponentType<SetEditorProps>>> = {
  [RULES_VIEW.FACTORS]: FactorSet,
  [RULES_VIEW.THRESHOLDS]: ThresholdSet,
  [RULES_VIEW.VALIDATION]: VerificationSet,
};

/**
 * The open view's sets, each its own editor (task 295) — one country's factors beside another's, which a second country
 * registered adds with no change here (AD-4). The words are put by their keys once, for every row of every table.
 */
export function RuleSets({
  view,
  sets,
  vocabulary,
  search,
  onSearchChange,
}: {
  readonly view: RulesView;
  readonly sets: readonly RuleFamilySet[];
  readonly vocabulary: RulesVocabulary;
  readonly search: RulesSearch;
  readonly onSearchChange: SearchChange<RulesSearch>;
}) {
  const names = useMemo(() => vocabularyNames(vocabulary), [vocabulary]);
  const Editor = EDITOR[view];
  return (
    <div className="flex flex-col gap-[var(--space-6)]">
      {sets.map((set) => (
        <Editor key={set.scope} set={set} names={names} search={search} onSearchChange={onSearchChange} />
      ))}
    </div>
  );
}
