import { BUTTON_VARIANT, Button, keepFocus } from '@easyesg/ui';
import { Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import type { AskedAct } from '../../../tools/editing/set-acts';
import { SET_MESSAGES } from './set-messages';
import { WaysBack } from './ways-back';

/**
 * The foot of a set being edited (task 295; `A-05-rules`): how much of it changed and what publishing that means, beside
 * the acts — so what a press will do is read where it is pressed (`design_spec.md` §5.2 A-05's validation behaviour).
 *
 * **What was typed is undone before anything else is taken back**: the two acts that ask first read the set again, which
 * would replace unsaved work.
 *
 * **In `shared/` on that folder's admission test**: a factor revision's draft and the two sets with no windows end in it.
 */
export function SetFooter({
  changes,
  consequence,
  unsaved,
  busy,
  publishes,
  canPublish,
  drafted,
  revertsTo,
  onUndo,
  onAsk,
  onSave,
  onPublish,
}: {
  /** How many rows changed and since when, in words. */
  readonly changes: string;
  readonly consequence: ReactNode;
  readonly unsaved: boolean;
  readonly busy: boolean;
  /** The number the publication will have. */
  readonly publishes: number;
  readonly canPublish: boolean;
  /** Whether a draft is saved, and so can be given up. */
  readonly drafted: boolean;
  /** The revision the one in force would give way to, or `null` where there is none before it or it is taken back elsewhere. */
  readonly revertsTo: number | null;
  readonly onUndo: () => void;
  /** Asks before the two acts that cannot be taken back by typing. */
  readonly onAsk: (act: AskedAct) => void;
  readonly onSave: () => void;
  readonly onPublish: () => void;
}) {
  const t = useTranslations(SET_MESSAGES);
  return (
    <div className="flex flex-wrap items-center justify-between gap-[var(--space-5)] border-t border-[var(--border-default)] p-[var(--console-card-inset)]">
      <p className="flex min-w-0 flex-[1_1_20rem] gap-[10px] text-[var(--text-body)] [font:400_14px/21px_var(--font-text)] lg:max-w-[38rem]">
        <Info aria-hidden="true" className="mt-[2px] size-[18px] shrink-0 text-[var(--accent)]" />
        <span>
          <strong className="font-semibold text-[var(--text-default)]">{changes}</strong> {consequence}
        </span>
      </p>
      <div className="flex flex-wrap gap-[var(--space-3)]">
        {unsaved ? (
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} disabled={busy} onMouseDown={keepFocus} onClick={onUndo}>
            {t('acts.undo')}
          </Button>
        ) : (
          <WaysBack busy={busy} drafted={drafted} revertsTo={revertsTo} onAsk={onAsk} />
        )}
        {unsaved ? (
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} disabled={busy} onMouseDown={keepFocus} onClick={onSave}>
            {t('acts.save')}
          </Button>
        ) : null}
        <Button type="button" disabled={!canPublish || busy} onMouseDown={keepFocus} onClick={onPublish}>
          {t('acts.publish', { revision: publishes })}
        </Button>
      </div>
    </div>
  );
}
