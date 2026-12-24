import type { RuleFamilySet, RuleRevision } from '@easyesg/contracts';
import { ConsequenceDialogue } from '@easyesg/ui';
import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import type { RuleSetEditing } from '../../../queries/use-rule-set';
import { SET_ACT } from '../../../tools/editing/set-acts';
import { ChangeConfirmation } from './change-confirmation';
import { DraftedBy } from './drafted-by';
import { SET_MESSAGES } from './set-messages';

/**
 * What is asked before an act on a set (task 295; UX-69, UX-70; `architecture.md` §12.5.6's task-295 row (5)): a draft
 * given up here, whose changes are lost to everybody who could have continued it; and a change to what is in force, which
 * says how many it reaches, in `ChangeConfirmation`.
 *
 * In `shared/` because the factor draft, a published factor revision and the other two sets' card all ask with it.
 */
export function SetConfirmation<T, H>({
  set,
  revision,
  effect,
  editing,
}: {
  readonly set: RuleFamilySet;
  /** The revision in force the act is about — the one a publication replaces or a reversion takes back — or `null`. */
  readonly revision: RuleRevision | null;
  /** What a publication does to the revisions beside it, where a family's have windows. */
  readonly effect?: ReactNode;
  readonly editing: RuleSetEditing<T, H>;
}) {
  const t = useTranslations(SET_MESSAGES);
  const { asked } = editing.acts;
  if (asked === null) return null;
  if (asked.act !== SET_ACT.DISCARD) {
    return (
      <ChangeConfirmation
        set={set}
        act={asked.act}
        revision={revision}
        effect={effect}
        reach={editing.reach}
        busy={editing.busy}
        onCountAgain={() => editing.ask(asked)}
        onConfirm={editing.confirm}
        onCancel={editing.withdraw}
      />
    );
  }
  if (set.draft === null) return null;
  return (
    <ConsequenceDialogue
      open
      object={t('scope', { scope: set.scope })}
      detail={<DraftedBy draft={set.draft} />}
      title={t('ask.discard.title')}
      consequence={t('ask.discard.consequence')}
      retained={t('ask.discard.retained')}
      confirmLabel={t('ask.discard.confirm')}
      cancelLabel={t('ask.discard.cancel')}
      busy={editing.busy}
      onConfirm={editing.confirm}
      onCancel={editing.withdraw}
    />
  );
}
