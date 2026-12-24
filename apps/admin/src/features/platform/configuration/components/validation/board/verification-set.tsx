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
import {
  verificationFaults,
  verificationFaultsInDraft,
} from '../../../tools/validation/verification-faults';
import {
  NEW_VERIFICATION_RULE,
  openVerifications,
  readVerificationRules,
  sameVerificationRule,
  verificationPayload,
  type VerificationRule,
} from '../../../tools/validation/verification-rules';
import { VERIFICATION_SHOW, verificationShowOf, type VerificationShow } from '../../../tools/validation/verification-table';
import { SetCard } from '../../shared/set/set-card';
import { useRowActs } from '../../shared/table/use-row-acts';
import { VERIFICATION_MESSAGES } from '../shared/verification-messages';
import { VerificationTable } from '../table/verification-table';
import { VerificationToolbar } from '../table/verification-toolbar';
import { VerificationSetFaults } from './verification-set-faults';

/**
 * The verification rules (task 295.4; `A-05-validation`; UC-82; FR-73, FR-74): what the platform checks before a report
 * is complete. A reducer rather than the form library, for `FactorSet`'s reasons.
 */
export function VerificationSet({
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
  const t = useTranslations(VERIFICATION_MESSAGES);
  const format = useFormatter();
  const editing = useRuleSet<VerificationRule, null>({ set, open: (reading) => openVerifications({ set: reading, format }) });
  const { state, dispatch, acts, act, save, ask } = editing;
  const inForce = inForceOf(set);
  const base = useMemo(() => readVerificationRules({ payload: inForce?.payload ?? {}, format }), [inForce, format]);
  const rows = editedRows({
    base,
    items: state.working?.items ?? [],
    same: (a, b) => sameVerificationRule({ a, b, format }),
  });
  const kept = keptItems(rows);
  const faults = verificationFaults({ rules: kept, messages: names.messages, format });
  const show = verificationShowOf(search.show);
  const onShow = (next: VerificationShow) => onSearchChange(withRulesShow(next));
  const showAll = () => {
    if (show !== VERIFICATION_SHOW.ALL) onShow(VERIFICATION_SHOW.ALL);
  };
  const rowActs = useRowActs({ dispatch, act });

  const submit = (sent: typeof SET_ACT.SAVE | typeof SET_ACT.PUBLISH) => {
    const lacking = sent === SET_ACT.SAVE ? verificationFaultsInDraft(faults) : faults;
    if (lacking.length > 0) {
      // A rule standing open opens its module with it.
      const inside = lacking.map(({ rule }) => rule);
      act({ type: SET_ACT_EVENT.HELD_BACK, act: sent, rows: inside });
      showAll();
      return;
    }
    if (state.working === null) return;
    const content = { payload: verificationPayload({ rules: kept, format }), validFrom: null, validTo: null };
    if (sent === SET_ACT.SAVE) save({ working: state.working, content });
    else ask({ act: sent, content });
  };

  const add = () => {
    const id = crypto.randomUUID();
    dispatch({ type: SET_EVENT.ROW_ADDED, item: { id, value: NEW_VERIFICATION_RULE } });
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
        <VerificationTable
          revision={set.draft === null ? (inForce?.revision ?? 0) : set.nextRevision}
          rows={rows}
          names={names}
          show={show}
          search={acts.word}
          opened={acts.opened}
          folds={acts.folds}
          asked={acts.heldBack === SET_ACT.PUBLISH}
          acts={rowActs}
          onTurn={(group) => act({ type: SET_ACT_EVENT.GROUP_TURNED, ...group })}
        />
      }
    >
      <VerificationSetFaults faults={faults} heldBack={acts.heldBack} rules={kept} names={names} />
      <VerificationToolbar
        rows={rows}
        show={show}
        search={acts.word}
        onShow={onShow}
        onSearch={(word) => act({ type: SET_ACT_EVENT.SEARCHED, word })}
        onAdd={add}
      />
    </SetCard>
  );
}
