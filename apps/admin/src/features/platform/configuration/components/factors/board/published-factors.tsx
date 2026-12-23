import type { RuleFamilySet, RuleRevision } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'use-intl';
import { ScreenCard, ScreenCardBody } from '~/shared/screen-card';
import type { RuleSetEditing } from '../../../queries/use-rule-set';
import { SET_ACT, SET_ACT_EVENT } from '../../../tools/editing/set-acts';
import { SET_MESSAGES } from '../../shared/set/set-messages';
import { ROW_CHANGE } from '../../../tools/editing/edited-rows';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import { nextFactors, openFactors, revisionsByStart, type FactorWorking } from '../../../tools/factors/factor-revision';
import type { FactorHeader, FactorSource } from '../../../tools/factors/factor-sources';
import { FACTOR_SHOW, type FactorShow } from '../../../tools/factors/factor-table';
import { SetConfirmation } from '../../shared/set/set-confirmation';
import { FACTOR_MESSAGES } from '../shared/factor-messages';
import { FactorToolbar } from '../table/factor-toolbar';
import { PublishedFactorTable } from '../table/published-factor-table';

/** A published revision has nothing changed in it to filter by. */
const SHOWS = [FACTOR_SHOW.ALL, FACTOR_SHOW.SCOPE_1, FACTOR_SHOW.SCOPE_2];

/**
 * A published revision, read (task 295.2; FR-71): its sources with no field among them, and what may follow from it —
 * a correction over its own periods, the revision after it, or the one before it put back in force.
 *
 * **One draft at a time**, the store's own rule: while there is one, neither is offered, and the operator is told where
 * it is. Taking a revision back waits for unsaved work, which the reading that follows would replace.
 */
export function PublishedFactors({
  set,
  revision,
  names,
  editing,
  show,
  onShow,
  onStart,
}: {
  readonly set: RuleFamilySet;
  readonly revision: RuleRevision;
  readonly names: VocabularyNames;
  readonly editing: RuleSetEditing<FactorSource, FactorHeader>;
  readonly show: FactorShow;
  readonly onShow: (show: FactorShow) => void;
  readonly onStart: (working: FactorWorking) => void;
}) {
  const t = useTranslations(FACTOR_MESSAGES);
  const tSet = useTranslations(SET_MESSAGES);
  const format = useFormatter();
  const { state, unsaved, acts, act, busy, send } = editing;
  const rows = openFactors({ from: revision, format }).items.map(({ id, value }) => ({
    id,
    base: value,
    value,
    change: ROW_CHANGE.NONE,
  }));
  const shown = SHOWS.find((each) => each === show) ?? FACTOR_SHOW.ALL;

  return (
    <ScreenCard
      id={`factors-${set.scope}`}
      title={t('title', { revision: revision.revision })}
      description={t('publishedLede')}
    >
      <ScreenCardBody>
        <FactorToolbar
          rows={rows}
          shows={SHOWS}
          show={shown}
          search={acts.word}
          onShow={onShow}
          onSearch={(word) => act({ type: SET_ACT_EVENT.SEARCHED, word })}
        />
      </ScreenCardBody>
      <PublishedFactorTable revision={revision.revision} scope={set.scope} rows={rows} names={names} show={shown} search={acts.word} />
      <div className="flex flex-wrap items-center justify-between gap-[var(--space-5)] border-t border-[var(--border-default)] p-[var(--console-card-inset)]">
        <p className="min-w-0 flex-[1_1_20rem] text-[var(--text-body)] [font:400_14px/21px_var(--font-text)] lg:max-w-[38rem]">
          {t(state.working === null ? 'published.start' : 'published.drafted', { revision: set.nextRevision })}
        </p>
        <div className="flex flex-wrap gap-[var(--space-3)]">
          {revision.revertsTo === null || unsaved ? null : (
            <Button
              type="button"
              variant={BUTTON_VARIANT.SECONDARY}
              disabled={busy}
              onClick={() => act({ type: SET_ACT_EVENT.ASKED, act: SET_ACT.REVERT })}
            >
              {tSet('acts.revert', { revision: revision.revertsTo })}
            </Button>
          )}
          {state.working !== null ? null : (
            <>
              <Button
                type="button"
                variant={BUTTON_VARIANT.SECONDARY}
                disabled={busy}
                onClick={() => onStart(openFactors({ from: revision, format }))}
              >
                {t('published.correct', { revision: revision.revision })}
              </Button>
              {revisionsByStart(set.revisions)[0] === revision ? (
                <Button type="button" disabled={busy} onClick={() => onStart(nextFactors({ from: revision, format }))}>
                  {t('published.next', { revision: set.nextRevision })}
                </Button>
              ) : null}
            </>
          )}
        </div>
      </div>
      <SetConfirmation
        asked={acts.asked}
        set={set}
        revision={revision}
        busy={busy}
        onConfirm={() => send({ act: SET_ACT.REVERT, revision: revision.revision })}
        onCancel={() => act({ type: SET_ACT_EVENT.WITHDRAWN })}
      />
    </ScreenCard>
  );
}
