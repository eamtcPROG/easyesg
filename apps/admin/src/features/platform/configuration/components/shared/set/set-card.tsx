import type { RuleFamilySet } from '@easyesg/contracts';
import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { ScreenCard, ScreenCardBody } from '~/shared/screen-card';
import type { RuleSetEditing } from '../../../queries/use-rule-set';
import { inForceOf } from '../../../tools/editing/in-force';
import { SET_ACT, SET_ACT_EVENT } from '../../../tools/editing/set-acts';
import { SET_EVENT } from '../../../tools/editing/set-editor';
import { SetConfirmation } from './set-confirmation';
import { SetFooter } from './set-footer';
import { SetLeaveGuard } from './set-leave-guard';
import { SetNotice } from './set-notice';
import { SET_MESSAGES } from './set-messages';
import { SetStanding } from './set-standing';

/**
 * A set with no windows as its card (task 295; `A-05-thresholds`, `A-05-validation`): which revision it is in the
 * heading, its table, and its foot — with the question before an act and the notice after it. What the rows are is its
 * caller's; every one of these is the same whatever they are.
 *
 * **In `shared/` on that folder's admission test**: the thresholds and the verification rules are both edited in it. The
 * factors are not — their revisions have windows, so more than one is in force and each is a card of its own.
 */
export function SetCard<T>({
  set,
  title,
  lede,
  consequence,
  editing,
  changed,
  onSubmit,
  table,
  children,
}: {
  readonly set: RuleFamilySet;
  readonly title: string;
  readonly lede: string;
  /** What publishing it means, beside the button that does. */
  readonly consequence: string;
  readonly editing: RuleSetEditing<T, null>;
  /** How many of its rows are not as they are in force. */
  readonly changed: number;
  readonly onSubmit: (act: typeof SET_ACT.SAVE | typeof SET_ACT.PUBLISH) => void;
  readonly table: ReactNode;
  /** What stands over the table: what held an act back, and its toolbar. */
  readonly children: ReactNode;
}) {
  const t = useTranslations(SET_MESSAGES);
  const { dispatch, unsaved, acts, act, busy, send } = editing;
  const inForce = inForceOf(set);
  const revision = inForce?.revision ?? 0;

  return (
    <>
      <SetNotice family={set.family} notice={acts.notice} onDismiss={editing.dismiss} />
      <ScreenCard
        id={`rules-${set.family}-${set.scope}`}
        title={title}
        description={lede}
        action={<SetStanding scope={set.scope} revision={revision} nextRevision={set.nextRevision} draft={set.draft} />}
      >
        <ScreenCardBody>{children}</ScreenCardBody>
        {table}
        <SetFooter
          changes={t('changes', { count: changed, revision })}
          consequence={consequence}
          unsaved={unsaved}
          busy={busy}
          publishes={set.nextRevision}
          canPublish={changed > 0}
          drafted={set.draft !== null}
          revertsTo={inForce?.revertsTo ?? null}
          onUndo={() => dispatch({ type: SET_EVENT.UNDONE })}
          onAsk={(question) => act({ type: SET_ACT_EVENT.ASKED, act: question })}
          onSave={() => onSubmit(SET_ACT.SAVE)}
          onPublish={() => onSubmit(SET_ACT.PUBLISH)}
        />
        <SetConfirmation
          asked={acts.asked}
          set={set}
          revision={inForce}
          busy={busy}
          onConfirm={() => {
            if (acts.asked === SET_ACT.DISCARD && set.draft !== null) {
              send({ act: SET_ACT.DISCARD, draftedAt: set.draft.draftedAt });
            }
            if (acts.asked === SET_ACT.REVERT && inForce !== null) send({ act: SET_ACT.REVERT, revision: inForce.revision });
          }}
          onCancel={() => act({ type: SET_ACT_EVENT.WITHDRAWN })}
        />
      </ScreenCard>
      <SetLeaveGuard unsaved={unsaved} scope={set.scope} />
    </>
  );
}
