'use client';

import { useReturnFocus } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Dialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { PART_STANDING, onDemandPart } from '@/client/on-demand/on-demand-part';
import { useFetchedAhead } from '@/client/on-demand/use-fetched-ahead';
import { useOnDemandPart } from '@/client/on-demand/use-on-demand-part';
import { FormOnDemand } from '@/shared/form-on-demand';
import type { ReauthenticatingAccount } from '../tools/reauthentication-command';
import { SignOutLater } from './sign-out-later';
import styles from './reauthentication.module.css';

/** The password and code stages, with the form library they are written on — out of every step's first load (task 276.1). */
const reauthenticationBody = onDemandPart(() => import('./reauthentication-body'));

/**
 * UX-38's re-authentication, inline over the preserved context (task 92; UC-07, FR-5) — the Identity
 * artboard's *Re-authenticate, in place*.
 *
 * **It interrupts, and it cannot be dismissed.** Escape, a press on the scrim and focus leaving are all
 * refused: nothing on the screen behind can be sent until someone signs in again, so a dismissed dialogue
 * would leave a reader typing answers that go nowhere. The ways out are the artboard's two — continue, or
 * sign out and finish later — and closing the tab, which UX-37's unload guard already warns about while
 * anything is unsent.
 *
 * **Radix `Dialog`, not `AlertDialog`.** `ConsequenceDialogue` confirms an action and so focuses Cancel;
 * this one asks for a credential, so focus goes to the first field — the password, where the artboard puts
 * it and where a person arriving with a password manager needs it. It sits in the one stacking world §11.5
 * chose for every floating surface.
 *
 * **The body mounts with the content**, so each ending of the session starts the dialogue at the password
 * with nothing refused; a reducer kept above the portal would reopen at the last stage it reached.
 *
 * **The body is fetched, and ahead of need** (task 276.1; `architecture.md` §12.5.6's task-276 rows (2), (3)): no step
 * loads the form library for a session that may never end, but the dialogue is wanted exactly when the page has been
 * open a long time — perhaps over a release that replaced its files, with answers on it no server holds — so the browser
 * fetches it once it is first idle. **It opens once the form is here**, so focus lands in the password, or once it could
 * not be had: then on what happened, another try, and *sign out and finish later*, which needs nothing fetched.
 *
 * **`explanation` is the caller's words**: which screen was open and what it is holding is that screen's to
 * say (per-caller wording, `apps/web/CLAUDE.md`). The title and the ways out are this dialogue's own.
 *
 * States (§8.1's applicable subset): rest · submitting · invalid (inline, and the one-field summary) ·
 * error — recoverable (the api's refusal as received, or no answer) · the lockout, whose remedy is the reset
 * link · expired (a code after its challenge lapsed, back at the password) · another account holding the
 * browser · its form not to be had.
 */
export function ReauthenticationDialogue({
  open,
  account,
  organizationId,
  explanation,
  returnTo,
  onResumed,
}: {
  readonly open: boolean;
  readonly account: ReauthenticatingAccount;
  /** The organization the screen was read under, restored on the new session. */
  readonly organizationId: string | null;
  readonly explanation: ReactNode;
  /** Where signing in again lands after *sign out and finish later* — the screen, with its locale. */
  readonly returnTo: string;
  /** A session is held again for this account: the screen may send what it holds. */
  readonly onResumed: () => void;
}) {
  const t = useTranslations('identity.reauthenticate');
  const refuse = (event: Event) => event.preventDefault();
  // Opened from state, with no `Dialog.Trigger`, so Radix hands focus to nothing on close: the field the reader was in
  // when the session ended is where focus returns once they are signed in again (task 207's hook, UX-113).
  const returnFocus = useReturnFocus({});
  useFetchedAhead(reauthenticationBody);
  const body = useOnDemandPart({ part: reauthenticationBody, wanted: open });
  const toShow = body.standing === PART_STANDING.HELD || body.standing === PART_STANDING.FAILED;

  return (
    <Dialog.Root open={open && toShow}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content
          className={styles.dialogue}
          onEscapeKeyDown={refuse}
          onInteractOutside={refuse}
          onOpenAutoFocus={returnFocus.onOpenAutoFocus}
          onCloseAutoFocus={returnFocus.onCloseAutoFocus}
        >
          <Dialog.Title className={`t-heading-3 ${styles.title}`}>{t('title')}</Dialog.Title>
          <Dialog.Description className={`t-body ${styles.explanation}`}>{explanation}</Dialog.Description>
          <div className={styles.body}>
            <FormOnDemand part={reauthenticationBody} whereUnavailable={<SignOutLater returnTo={returnTo} />}>
              {({ ReauthenticationBody }) => (
                <ReauthenticationBody
                  account={account}
                  organizationId={organizationId}
                  returnTo={returnTo}
                  onResumed={onResumed}
                />
              )}
            </FormOnDemand>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
