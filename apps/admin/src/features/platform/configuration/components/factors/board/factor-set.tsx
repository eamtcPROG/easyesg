import type { RuleFamilySet } from '@easyesg/contracts';
import { useMemo } from 'react';
import { useFormatter } from 'use-intl';
import type { SearchChange } from '~/shared/search-change';
import { useRuleSet } from '../../../queries/use-rule-set';
import { revisionAddress, withRevision, withRulesShow, type RulesSearch } from '../../../tools/address/rules-search';
import { changedRows, editedRows } from '../../../tools/editing/edited-rows';
import { SET_EVENT } from '../../../tools/editing/set-editor';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import { comparedRevision, openFactors, shownRevision, type FactorWorking } from '../../../tools/factors/factor-revision';
import { readFactorSources, sameFactorSource, type FactorHeader, type FactorSource } from '../../../tools/factors/factor-sources';
import { factorShowOf, type FactorShow } from '../../../tools/factors/factor-table';
import { SetLeaveGuard } from '../../shared/set/set-leave-guard';
import { SetNotice } from '../../shared/set/set-notice';
import { DRAFT_CARD, RevisionCards } from '../revisions/revision-cards';
import { FactorDraft } from './factor-draft';
import { PublishedFactors } from './published-factors';

/**
 * One country's emission factors (task 295.2; `A-05-rules`; UC-80; FR-71): its revisions as cards, and the one chosen —
 * the draft to edit, or a published one to read, correct or follow.
 *
 * **A reducer rather than the form library** (`apps/admin/CLAUDE.md`'s form rule, weighed as A-04's mapping editor did):
 * what is edited is a set of rows that join, leave and are put back, each compared with the one in force, and a screen
 * that must say how many changed after every key. A form of fields holds none of that, and would be a second copy of it.
 */
export function FactorSet({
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
  const format = useFormatter();
  const editing = useRuleSet<FactorSource, FactorHeader>({
    set,
    open: ({ draft }) => (draft === null ? null : openFactors({ from: draft, format })),
  });
  const { working } = editing.state;
  const compared =
    working === null ? null : comparedRevision({ revisions: set.revisions, validFrom: working.header.validFrom });
  // Kept between keys, so a row nobody is typing in is given the very value it had and is not drawn again.
  const base = useMemo(
    () => (compared === null ? [] : readFactorSources({ payload: compared.payload, format })),
    [compared, format],
  );
  const rows = editedRows({ base, items: working?.items ?? [], same: (a, b) => sameFactorSource({ a, b, format }) });
  const published = shownRevision({ set, address: search.revision, drafted: working !== null });
  const show = factorShowOf(search.show);
  const onShow = (next: FactorShow) => onSearchChange(withRulesShow(next));
  const start = (started: FactorWorking) => {
    editing.dispatch({ type: SET_EVENT.STARTED, working: started });
    onSearchChange(withRevision(null));
  };

  return (
    <>
      <SetNotice family={set.family} notice={editing.acts.notice} onDismiss={editing.dismiss} />
      <RevisionCards
        set={set}
        draft={
          working === null
            ? null
            : { header: working.header, changes: changedRows(rows), compared: compared?.revision ?? null }
        }
        chosen={published?.revision ?? DRAFT_CARD}
        onChoose={(chosen) =>
          onSearchChange(withRevision(chosen === DRAFT_CARD ? null : revisionAddress({ scope: set.scope, revision: chosen })))
        }
      />
      {published === null ? null : (
        <PublishedFactors
          set={set}
          revision={published}
          names={names}
          editing={editing}
          show={show}
          onShow={onShow}
          onStart={start}
        />
      )}
      {published !== null || working === null ? null : (
        <FactorDraft
          set={set}
          working={working}
          rows={rows}
          compared={compared}
          names={names}
          editing={editing}
          show={show}
          onShow={onShow}
        />
      )}
      <SetLeaveGuard unsaved={editing.unsaved} scope={set.scope} />
    </>
  );
}
