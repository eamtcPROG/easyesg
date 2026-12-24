import type { RuleFamilySet } from '@easyesg/contracts';
import { useMemo } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import type { SearchChange } from '~/shared/search-change';
import { useRuleSet } from '../../../queries/use-rule-set';
import { withRulesShow, type RulesSearch } from '../../../tools/address/rules-search';
import { changedRows, editedRows, keptItems } from '../../../tools/editing/edited-rows';
import { inForceOf } from '../../../tools/editing/in-force';
import { SET_ACT, SET_ACT_EVENT } from '../../../tools/editing/set-acts';
import { SET_EVENT } from '../../../tools/editing/set-editor';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import { THRESHOLD_FIELD, thresholdFaults, thresholdFaultsInDraft } from '../../../tools/thresholds/threshold-faults';
import {
  NEW_THRESHOLD,
  openThresholds,
  readThresholds,
  sameThresholdRule,
  thresholdsPayload,
  type ThresholdRule,
} from '../../../tools/thresholds/threshold-rules';
import { THRESHOLD_SHOW, thresholdShowOf, type ThresholdShow } from '../../../tools/thresholds/threshold-table';
import { SetCard } from '../../shared/set/set-card';
import { useRowActs } from '../../shared/table/use-row-acts';
import { THRESHOLD_MESSAGES } from '../shared/threshold-messages';
import { ThresholdTable } from '../table/threshold-table';
import { ThresholdToolbar } from '../table/threshold-toolbar';
import { ThresholdSetFaults } from './threshold-set-faults';

/**
 * The applicability thresholds (task 295.3; `A-05-thresholds`; UC-81; FR-72): what each answer of a report has it asked
 * next, one sentence a rule. A reducer rather than the form library, for `FactorSet`'s reasons.
 */
export function ThresholdSet({
  set,
  names,
  search,
  onSearchChange,
}: {
  readonly set: RuleFamilySet;
  readonly names: VocabularyNames;
  readonly search: RulesSearch;
  readonly onSearchChange: SearchChange<RulesSearch>;
}) {
  const t = useTranslations(THRESHOLD_MESSAGES);
  const format = useFormatter();
  const editing = useRuleSet<ThresholdRule, null>({ set, open: (reading) => openThresholds({ set: reading, format }) });
  const { state, dispatch, acts, act, save, ask } = editing;
  const inForce = inForceOf(set);
  const base = useMemo(() => readThresholds({ payload: inForce?.payload ?? {}, format }), [inForce, format]);
  const rows = editedRows({
    base,
    items: state.working?.items ?? [],
    same: (a, b) => sameThresholdRule({ a, b, format }),
  });
  const kept = keptItems(rows);
  const faults = thresholdFaults({ rules: kept, format });
  const show = thresholdShowOf(search.show);
  const onShow = (next: ThresholdShow) => onSearchChange(withRulesShow(next));
  const showAll = () => {
    if (show !== THRESHOLD_SHOW.ALL) onShow(THRESHOLD_SHOW.ALL);
  };
  const rowActs = useRowActs({ dispatch, act });

  const submit = (sent: typeof SET_ACT.SAVE | typeof SET_ACT.PUBLISH) => {
    const lacking = sent === SET_ACT.SAVE ? thresholdFaultsInDraft(faults) : faults;
    if (lacking.length > 0) {
      const inside = lacking.flatMap(({ rule, field }) => (field === THRESHOLD_FIELD.THRESHOLD ? [] : [rule]));
      act({ type: SET_ACT_EVENT.HELD_BACK, act: sent, rows: inside });
      showAll();
      return;
    }
    if (state.working === null) return;
    const content = { payload: thresholdsPayload({ rules: kept, format }), validFrom: null, validTo: null };
    if (sent === SET_ACT.SAVE) save({ working: state.working, content });
    else ask({ act: sent, content });
  };

  const add = () => {
    const id = crypto.randomUUID();
    dispatch({ type: SET_EVENT.ROW_ADDED, item: { id, value: NEW_THRESHOLD } });
    act({ type: SET_ACT_EVENT.ROW_JOINED, id });
    showAll();
  };

  return (
    <SetCard
      set={set}
      title={t('title')}
      lede={t('lede')}
      consequence={t('consequence')}
      editing={editing}
      changed={changedRows(rows)}
      onSubmit={submit}
      table={
        <ThresholdTable
          revision={set.draft === null ? (inForce?.revision ?? 0) : set.nextRevision}
          rows={rows}
          names={names}
          show={show}
          search={acts.word}
          opened={acts.opened}
          asked={acts.heldBack === SET_ACT.PUBLISH}
          acts={rowActs}
        />
      }
    >
      <ThresholdSetFaults faults={faults} heldBack={acts.heldBack} rules={kept} names={names} />
      <ThresholdToolbar
        rows={rows}
        names={names}
        show={show}
        search={acts.word}
        onShow={onShow}
        onSearch={(word) => act({ type: SET_ACT_EVENT.SEARCHED, word })}
        onAdd={add}
      />
    </SetCard>
  );
}
