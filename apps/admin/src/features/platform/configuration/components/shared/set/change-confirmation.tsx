import type { RuleFamilySet, RuleRevision } from '@easyesg/contracts';
import { ConsequenceDialogue } from '@easyesg/ui';
import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { REACH_STANDING, type ReachStanding } from '../../../tools/editing/rules-reach';
import { SET_ACT } from '../../../tools/editing/set-acts';
import { ReachUnknown } from './reach-unknown';
import { ReachWords } from './reach-words';
import { SET_MESSAGES } from './set-messages';

/**
 * A change to what is in force, before it is made (task 296; UX-123, UX-70; `architecture.md` §12.5.6's task-296 row (2)
 * … (4)): what changes, how many organizations and open reports it reaches, what does not change, and the way back.
 * A publication and a reversion are asked the same way, because they reach the same people.
 *
 * **It is confirmed over its number, and never held up for good**: not while the number is on its way, and by a button
 * that says it goes on without one where there is none.
 *
 * In `shared/` beside the confirmation that draws it.
 */
export function ChangeConfirmation({
  set: { family, scope, nextRevision, draft },
  act,
  revision,
  effect,
  reach,
  busy,
  onCountAgain,
  onConfirm,
  onCancel,
}: {
  readonly set: RuleFamilySet;
  readonly act: typeof SET_ACT.PUBLISH | typeof SET_ACT.REVERT;
  readonly revision: RuleRevision | null;
  readonly effect: ReactNode;
  readonly reach: ReachStanding;
  readonly busy: boolean;
  readonly onCountAgain: () => void;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}) {
  const t = useTranslations(SET_MESSAGES);
  const reverting = act === SET_ACT.REVERT;
  const to = reverting ? (revision?.revertsTo ?? null) : nextRevision;
  if (to === null) return null;
  const between = { from: revision?.revision ?? 0, to };
  const kept = t(`ask.retained.${family}`);
  const unknown = reach.kind === REACH_STANDING.UNKNOWN;

  return (
    <ConsequenceDialogue
      open
      object={t('name', { scope, revision: reverting ? between.from : to })}
      title={t(`ask.${act}.title`, between)}
      consequence={
        <>
          {t(`ask.${act}.consequence.${family}`, between)} {effect}
          <ReachWords reach={reach} />
        </>
      }
      retained={reverting && draft !== null ? `${kept} ${t('ask.revert.draftKept')}` : kept}
      undo={revision === null ? undefined : t(`ask.${act}.undo`, between)}
      confirmLabel={t(`ask.${act}.${unknown ? 'confirmUnknown' : 'confirm'}`, between)}
      cancelLabel={t(`ask.${act}.cancel`, between)}
      failure={unknown ? <ReachUnknown busy={busy} onCountAgain={onCountAgain} /> : undefined}
      busy={busy}
      confirmable={reach.kind !== REACH_STANDING.COUNTING}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
