import type { RuleFamilySet, RuleRevision } from '@easyesg/contracts';
import { useState } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import { ScreenCard } from '~/shared/screen-card';
import { ScreenCardBody } from '~/shared/screen-card-body';
import type { RuleSetEditing } from '../../../queries/use-rule-set';
import { changedRows, keptItems, type EditedRow } from '../../../tools/editing/edited-rows';
import { SET_ACT, SET_ACT_EVENT } from '../../../tools/editing/set-acts';
import { SET_EVENT } from '../../../tools/editing/set-editor';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import { FACTOR_FIELD, factorFaults, factorFaultsInDraft } from '../../../tools/factors/factor-faults';
import { WINDOW_EFFECT, windowEffect, type FactorWorking } from '../../../tools/factors/factor-revision';
import {
  factorSetPayload,
  newFactorSource,
  type FactorHeader,
  type FactorSource,
} from '../../../tools/factors/factor-sources';
import { FACTOR_SHOW, type FactorShow } from '../../../tools/factors/factor-table';
import { SetConfirmation } from '../../shared/set/set-confirmation';
import { SetFooter } from '../../shared/set/set-footer';
import { useRowActs } from '../../shared/table/use-row-acts';
import { RevisionFields } from '../revisions/revision-fields';
import { FACTOR_MESSAGES } from '../shared/factor-messages';
import { FactorTable } from '../table/factor-table';
import { FactorToolbar } from '../table/factor-toolbar';
import { SourceAdder } from '../table/source-adder';
import { FactorDraftFaults } from './factor-draft-faults';
import { WindowEffectWords } from './window-effect-words';

/** The next revision being written (task 295.2; `A-05-rules`): its own fields, its sources, and its two ways out. */
export function FactorDraft({
  set,
  working,
  rows,
  compared,
  names,
  editing,
  show,
  onShow,
}: {
  readonly set: RuleFamilySet;
  readonly working: FactorWorking;
  readonly rows: readonly EditedRow<FactorSource>[];
  /** The revision in force its rows are set beside. */
  readonly compared: RuleRevision | null;
  readonly names: VocabularyNames;
  readonly editing: RuleSetEditing<FactorSource, FactorHeader>;
  readonly show: FactorShow;
  readonly onShow: (show: FactorShow) => void;
}) {
  const t = useTranslations(FACTOR_MESSAGES);
  const format = useFormatter();
  const [adding, setAdding] = useState(false);
  const { dispatch, unsaved, acts, act, busy, save, ask } = editing;
  const { header } = working;
  const kept = keptItems(rows);
  const faults = factorFaults({ header, sources: kept, revisions: set.revisions, format });
  const asked = acts.heldBack === SET_ACT.PUBLISH;
  const effect = windowEffect({ revisions: set.revisions, window: header });
  const replaced =
    effect.kind === WINDOW_EFFECT.REPLACES ? set.revisions.find(({ revision }) => revision === effect.revision) : undefined;

  const rowActs = useRowActs({ dispatch, act });

  const showAll = () => {
    if (show !== FACTOR_SHOW.ALL) onShow(FACTOR_SHOW.ALL);
  };

  const submit = (sent: typeof SET_ACT.SAVE | typeof SET_ACT.PUBLISH) => {
    const lacking = sent === SET_ACT.SAVE ? factorFaultsInDraft(faults) : faults;
    if (lacking.length > 0) {
      const inside = lacking.flatMap(({ source, field }) => (source === null || field === FACTOR_FIELD.FACTOR ? [] : [source]));
      act({ type: SET_ACT_EVENT.HELD_BACK, act: sent, rows: inside });
      showAll();
      return;
    }
    const content = {
      payload: factorSetPayload({ label: header.label, sources: kept, format }),
      validFrom: header.validFrom === '' ? null : header.validFrom,
      validTo: header.validTo === '' ? null : header.validTo,
    };
    if (sent === SET_ACT.SAVE) save({ working, content });
    else ask({ act: sent, content });
  };

  const add = (key: string) => {
    dispatch({ type: SET_EVENT.ROW_ADDED, item: { id: key, value: newFactorSource(key) } });
    act({ type: SET_ACT_EVENT.ROW_JOINED, id: key });
    showAll();
  };

  return (
    <ScreenCard
      id={`factors-${set.scope}`}
      title={t('title', { revision: set.nextRevision })}
      description={t('lede')}
    >
      <ScreenCardBody>
        <FactorDraftFaults scope={set.scope} revisions={set.revisions} header={header} faults={faults} heldBack={acts.heldBack} names={names} />
        <RevisionFields
          scope={set.scope}
          header={header}
          faults={faults}
          revisions={set.revisions}
          asked={asked}
          onChange={(next) => dispatch({ type: SET_EVENT.HEADER_CHANGED, header: next })}
        />
        <FactorToolbar
          rows={rows}
          show={show}
          search={acts.word}
          onShow={onShow}
          onSearch={(word) => act({ type: SET_ACT_EVENT.SEARCHED, word })}
          onAdd={() => setAdding(true)}
        />
        {adding ? <SourceAdder names={names} held={rows.map((row) => row.id)} onAdd={add} onClose={() => setAdding(false)} /> : null}
      </ScreenCardBody>
      <FactorTable
        revision={set.nextRevision}
        scope={set.scope}
        rows={rows}
        names={names}
        show={show}
        search={acts.word}
        opened={acts.opened}
        asked={asked}
        acts={rowActs}
      />
      <SetFooter
        changes={t('changes', { count: changedRows(rows), revision: compared?.revision ?? 0 })}
        consequence={
          <>
            {t('consequence')} <WindowEffectWords revisions={set.revisions} header={header} />
          </>
        }
        unsaved={unsaved}
        busy={busy}
        publishes={set.nextRevision}
        canPublish
        revertsTo={null}
        onUndo={() => dispatch({ type: SET_EVENT.UNDONE })}
        onAsk={() => {
          if (set.draft !== null) ask({ act: SET_ACT.DISCARD, draftedAt: set.draft.draftedAt });
        }}
        drafted={set.draft !== null}
        onSave={() => submit(SET_ACT.SAVE)}
        onPublish={() => submit(SET_ACT.PUBLISH)}
      />
      <SetConfirmation
        set={set}
        revision={replaced ?? null}
        effect={<WindowEffectWords revisions={set.revisions} header={header} />}
        editing={editing}
      />
    </ScreenCard>
  );
}
