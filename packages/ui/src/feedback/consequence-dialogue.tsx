'use client';

import { Check, RotateCcw, TriangleAlert } from 'lucide-react';
import { AlertDialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { Button } from '../primitives/button';
import { BUTTON_VARIANT } from '../primitives/button-vocabulary';
import styles from './consequence-dialogue.module.css';
import { useReturnFocus } from './use-return-focus';

/**
 * Consequence dialogue — §11.5's Feedback entry and §6.14's instrument.
 *
 * **UX-70 is the whole API: "explicit confirmation that names the specific object and the specific
 * consequence. Generic 'Are you sure?' is prohibited."** So `object` and `consequence` are required
 * props, not optional decoration on a confirm box — a dialogue that could be rendered without them
 * would be exactly the generic prompt the requirement forbids, and the type is what makes that
 * unrepresentable rather than a review comment.
 *
 * **`retained` is UX-69's slot**, separate from `consequence` because they are opposite facts and a
 * reader needs both: what stops (their access) and what does not (their attributed history). S-16
 * is the case the requirement names — *"the interface shall state at the point of removal that
 * their historical contributions remain attributed in the change history"* — and a dialogue that
 * left it to the caller's `consequence` prose would make it optional in practice.
 *
 * **`undo` is UX-71's**: how the action is taken back, where it can be. Each fact is a point with a mark of its own (task
 * 288, as the review's board draws them) — what stops, what stays, the way back — so a reader who reads only the first
 * words of each still knows which is which. The marks are decorative; the sentences say it.
 *
 * **Radix AlertDialog, not a native `<dialog>` — corrected 26 Aug 2026** (project owner, task 26.4's
 * component review), under §11.5's fifth recorded addition. The native modal is better tech taken
 * alone: `showModal()` gives the browser's own top layer, focus containment, an inert background,
 * Escape and `::backdrop`, none of it reimplemented. It was given up because **every floating
 * surface must live in one stacking world**. A Radix menu portals to `document.body`, the top layer
 * sits above `body` entirely, so a `Select` opened inside a native dialogue would render behind its
 * own backdrop — invisible until the two are composed, which UX-47's export dialogue (format and
 * language, both chosen inside a dialogue) is the first screen to do.
 *
 * `AlertDialog` rather than `Dialog` is the semantic choice, and it earns two behaviours worth
 * knowing: an outside click does **not** dismiss it (a consequential decision interrupts, and is
 * not dismissed by a stray click), and initial focus goes to **Cancel** rather than to the
 * destructive action. Both are pinned in the spec beside this file.
 *
 * Distinguished from an ordinary confirmation by the destructive button variant and by naming the
 * object in the heading (UX-71's principle, applied to the reversible-but-consequential case).
 *
 * States (§8.1, the applicable subset): rest · confirming (pending-async on the primary action) · not yet confirmable,
 * while part of what the reader decides on is still being found out (task 296) — the act alone is held, never the way out.
 * There is no error state — a failed confirmation is the *screen's* to report, beside the thing
 * that failed, because the dialogue is gone by then.
 */
export interface ConsequenceDialogueProps {
  readonly open: boolean;
  /** What is being acted on, by name. UX-70: never a category, always the specific object. */
  readonly object: ReactNode;
  /** Which one of it, on a second line — a period's year and days beneath its company. */
  readonly detail?: ReactNode;
  /** The heading. Localized by the caller, and it should name the action. */
  readonly title: ReactNode;
  /** What will stop, change or be lost. Specific to this object. */
  readonly consequence: ReactNode;
  /** What will NOT change — UX-69's reassurance. Omitted where nothing survives the action. */
  readonly retained?: ReactNode;
  /** How the action is taken back, and at what cost. Omitted where it cannot be, which `consequence` then says. */
  readonly undo?: ReactNode;
  readonly confirmLabel: ReactNode;
  readonly cancelLabel: ReactNode;
  /**
   * Why the last confirmation did not go through — the caller's `Callout`, drawn above the two buttons — where the
   * dialogue stays open after its action was refused or could not be sent (task 192). The reader is looking here, and a
   * screen with no notice region near the control that opened it would otherwise have nowhere to say so.
   */
  readonly failure?: ReactNode;
  readonly busy?: boolean;
  /**
   * False while the facts above are not all in — a count still running (task 296). The confirming button is drawn and
   * cannot be pressed; the caller's `consequence` says what is awaited. Not `busy`, which also holds the reader in:
   * nothing has been asked for yet, so leaving is still theirs.
   */
  readonly confirmable?: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

export function ConsequenceDialogue({
  open,
  object,
  detail,
  title,
  consequence,
  retained,
  undo,
  confirmLabel,
  cancelLabel,
  failure,
  busy = false,
  confirmable = true,
  onConfirm,
  onCancel,
}: ConsequenceDialogueProps) {
  const returnFocus = useReturnFocus({});
  return (
    <AlertDialog.Root
      open={open}
      // Escape and the Cancel button arrive here alike, which is why the caller has one `onCancel`
      // rather than two handlers that must agree. **While `busy`, a close request is dropped**: an
      // in-flight destructive operation cannot be un-asked, and letting Escape report "cancelled"
      // to the screen while the request is still running is how a list ends up disagreeing with the
      // database.
      onOpenChange={(next) => {
        if (!next && !busy) onCancel();
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={styles.overlay} />
        {/* Opened from state, not a Radix `Trigger`, so Radix would hand focus to nothing on close (task 207). */}
        <AlertDialog.Content
          className={styles.dialogue}
          onOpenAutoFocus={returnFocus.onOpenAutoFocus}
          onCloseAutoFocus={returnFocus.onCloseAutoFocus}
        >
          <AlertDialog.Title className={`t-heading-3 ${styles.title}`}>{title}</AlertDialog.Title>

          {/* One Description spanning every fact, so assistive technology is given the whole
              case rather than the middle sentence of it. `asChild` because Description renders a
              `<p>` by default and these are several paragraphs. */}
          <AlertDialog.Description asChild>
            <div className={styles.facts}>
              {/* The object gets its own box rather than being folded into the prose: UX-70 asks
                  for it to be named, and a name inside a sentence is one a reader skims past. */}
              <div className={styles.object}>
                <p className={styles.objectName}>{object}</p>
                {detail ? <p className={styles.objectDetail}>{detail}</p> : null}
              </div>
              <p className={styles.point}>
                <TriangleAlert aria-hidden="true" className={`${styles.mark} ${styles.stops}`} />
                <span>{consequence}</span>
              </p>
              {retained ? (
                <p className={styles.point}>
                  <Check aria-hidden="true" className={`${styles.mark} ${styles.stays}`} />
                  <span>{retained}</span>
                </p>
              ) : null}
              {undo ? (
                <p className={styles.point}>
                  <RotateCcw aria-hidden="true" className={styles.mark} />
                  <span>{undo}</span>
                </p>
              ) : null}
            </div>
          </AlertDialog.Description>

          {failure ? <div className={styles.failure}>{failure}</div> : null}

          <div className={styles.actions}>
            {/* `Cancel` is a Radix part because it is what takes initial focus — the safe choice
                under the pointer, on a dialogue whose other button is destructive. Closing is left
                to `onOpenChange` above. */}
            <AlertDialog.Cancel asChild>
              <Button variant={BUTTON_VARIANT.SECONDARY} disabled={busy}>
                {cancelLabel}
              </Button>
            </AlertDialog.Cancel>
            {/* Deliberately NOT `AlertDialog.Action`: that part closes the dialogue itself, which
                fires `onOpenChange(false)` while `busy` is still false — so a confirmation would
                report a cancellation on its way out. The caller closes by setting `open`. */}
            <Button variant={BUTTON_VARIANT.DESTRUCTIVE} busy={busy} disabled={!confirmable} onClick={onConfirm}>
              {confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
