import type { RuleFamilySet, RuleRevision } from '@easyesg/contracts';
import { ConsequenceDialogue } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { SET_ACT, type AskedAct } from '../../../tools/editing/set-acts';
import { DraftedBy } from './drafted-by';
import { SET_MESSAGES } from './set-messages';

/**
 * What is asked before a draft is given up or a revision is taken back (task 295; UX-69, UX-70; `architecture.md`
 * §12.5.6's task-295 row (5)): the set by name, what stops, what does not, and — for a revision taken back — that
 * putting it in force again is a publication of its own.
 *
 * **A reversion says whom it reaches**, by family, since it reaches the same people its publication did.
 *
 * In `shared/` because the factor draft, a published factor revision and the other two sets' card all ask with it.
 */
export function SetConfirmation({
  asked,
  set: { family, scope, draft },
  revision,
  busy,
  onConfirm,
  onCancel,
}: {
  readonly asked: AskedAct | null;
  readonly set: RuleFamilySet;
  /** The revision in force a reversion takes back, or `null` where none is on offer. */
  readonly revision: RuleRevision | null;
  readonly busy: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}) {
  const t = useTranslations(SET_MESSAGES);
  if (asked === SET_ACT.DISCARD && draft !== null) {
    return (
      <ConsequenceDialogue
        open
        object={t('scope', { scope })}
        detail={<DraftedBy draft={draft} />}
        title={t('ask.discard.title')}
        consequence={t('ask.discard.consequence')}
        retained={t('ask.discard.retained')}
        confirmLabel={t('ask.discard.confirm')}
        cancelLabel={t('ask.discard.cancel')}
        busy={busy}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );
  }
  if (asked !== SET_ACT.REVERT || revision === null || revision.revertsTo === null) return null;
  const between = { from: revision.revision, to: revision.revertsTo };
  return (
    <ConsequenceDialogue
      open
      object={t('name', { scope, revision: revision.revision })}
      title={t('ask.revert.title', between)}
      consequence={t(`ask.revert.consequence.${family}`, between)}
      retained={`${t(`ask.revert.retained.${family}`)}${draft === null ? '' : ` ${t('ask.revert.draftKept')}`}`}
      undo={t('ask.revert.undo', between)}
      confirmLabel={t('ask.revert.confirm', between)}
      cancelLabel={t('ask.revert.cancel', between)}
      busy={busy}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
