'use client';

import { ACCOUNT_STATUS } from '@easyesg/contracts';
import { Button, Callout, CALLOUT_INTENT, ExpiringCallout, TextLink, useDismissible } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { useHydrated } from '@/client/hydration/use-hydrated';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { API_OUTCOME } from '@/lib/api-outcome';
import { Link, useRouter } from '@/i18n/navigation';
import { verifyEmailAction } from '../actions/actions';
import { forgetPendingVerification } from '../../shared/store/pending-verification-store';
import type { VerifyResult } from '../actions/action-results';
import styles from '../../shared/styles/identity-screens.module.css';
import { SignedInElsewhere } from '../../shared/components/signed-in-elsewhere';
import { ROUTES, signInRoute } from '@/lib/routes';
import { FocusCard } from '@/shared/focus-card';

/**
 * S-02 · the verification link's landing surface (UC-03) — `/verify?token=…`.
 *
 * The token is consumed by an explicit button, never on page load: the API sends it in a POST
 * body precisely so a mail scanner prefetching the URL cannot burn the single use (task 19's
 * controller states this), and a GET that mutated on render would re-introduce exactly that.
 * **It is disabled until hydrated**, as a credential form's submit is (task 153; §12.5.6): a press before the handler
 * exists would be heard by nobody and say nothing.
 *
 * **`returnTo` is the invitation detour** (26 Aug 2026 review): S-03 → registration with a stale
 * token → an ordinary challenge → here. Carrying it means the success state offers sign-in *back to
 * the invitation* rather than to a blank one, which is what stops the link being orphaned. Absent on
 * every other arrival, which is most of them.
 *
 * States (§8.1 subset): rest (explanation + one primary action) · confirming (pending-async) ·
 * success (account active, next step offered — never a bare toast for a consequential action) ·
 * error — recoverable (the problem's own three-part text as received, with the resend route as
 * the way out, per §8.4's finding-to-destination rule) · unreachable (bundled catalogue).
 *
 * **An account confirmed into setup does not reach the success state** (task 155): a provider
 * registration whose provider did not assert the address holds no password, so the confirmation
 * opens its password step — at `/register/password`, where the grant the action has just held is
 * waiting — rather than offering a sign-in it has no credential for.
 *
 * **A reader signed in as another account is offered to switch or to stay** (task 160): the sign-in this
 * success offers would be turned away by the gate, and so would the grant's password step, which sits
 * behind the same gate — so neither is offered, and signing in again as the confirmed account is the way
 * on for both.
 *
 * **The browser that registered does not reach the success state either** (task 308; `architecture.md` §12.5.6's
 * task-308 row): the action signs it in and redirects, to its first organization or back to its invitation. The success
 * and its sign-in are what every other browser is shown.
 */
export function ConfirmEmail({ token, returnTo }: { token: string; returnTo?: string }) {
  const t = useTranslations('identity.verify');
  const tCommon = useTranslations('identity');
  const tForms = useTranslations('forms');
  const router = useRouter();
  const hydrated = useHydrated();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<VerifyResult | null>(null);
  // A refusal leaves after a while, or when closed (design_spec.md §8.1, 28 Sep 2026); the next attempt's is a new
  // object and shows again. The success above replaces the form and stays.
  const [shownResult, dismissResult] = useDismissible(result);

  const confirm = () => {
    // The last refusal goes when the next attempt starts, so each answer's message is a fresh one with its own
    // dwell (design_spec.md §8.1, 28 Sep 2026) rather than inheriting the time the last one had left.
    setResult(null);
    startTransition(async () => {
      // An action that redirects rejects here, so nothing below runs: the address is confirmed and the reader is on
      // their way, and the pending screen's stored address goes with this page, as it does below.
      const outcome = await answerOrUnreachable(verifyEmailAction({ token, returnTo })).catch((redirected: unknown) => {
        forgetPendingVerification();
        throw redirected;
      });
      if (outcome.status === API_OUTCOME.Ok) {
        // The challenge is answered; the pending screen's stored address has no reader left.
        forgetPendingVerification();
        if (outcome.value.heldAccount === null && outcome.value.status === ACCOUNT_STATUS.AWAITING_SETUP) {
          router.push(ROUTES.REGISTER_PASSWORD);
          return;
        }
      }
      setResult(outcome);
    });
  };

  if (result?.status === API_OUTCOME.Ok) {
    const { email: confirmed, heldAccount } = result.value;
    if (heldAccount !== null) {
      return (
        <SignedInElsewhere
          heldAccount={heldAccount}
          title={t('successTitle')}
          body={t('otherAccountBody', { confirmed, current: heldAccount.email })}
          switchLabel={t('otherAccountAction', { confirmed })}
          returnTo={returnTo}
        />
      );
    }
    return (
      <Callout
        intent={CALLOUT_INTENT.SUCCESS}
        title={t('successTitle')}
        action={
          <TextLink asChild>
            <Link href={signInRoute(returnTo)}>{t('successAction')}</Link>
          </TextLink>
        }
      >
        {t('successBody')}
      </Callout>
    );
  }

  return (
    <div className={styles.stack}>
      {shownResult?.status === API_OUTCOME.Problem ? (
        <ExpiringCallout
          intent={CALLOUT_INTENT.ERROR}
          dismissLabel={tForms('closeMessage')}
          onDismiss={dismissResult}
          title={shownResult.problem.title ?? t('problemTitle')}
          action={
            <TextLink asChild>
              <Link href={ROUTES.VERIFY}>{t('problemAction')}</Link>
            </TextLink>
          }
        >
          {shownResult.problem.detail ?? t('problemBody')}
        </ExpiringCallout>
      ) : null}

      {shownResult?.status === API_OUTCOME.Unreachable ? (
        <ExpiringCallout
          intent={CALLOUT_INTENT.ERROR}
          dismissLabel={tForms('closeMessage')}
          onDismiss={dismissResult}
          title={tCommon('unreachable.title')}
          action={tCommon('unreachable.action')}
        >
          {tCommon('unreachable.body')}
        </ExpiringCallout>
      ) : null}

      <FocusCard>
        <p className={styles.bodyText}>{t('confirmIntro')}</p>
        <Button busy={pending} disabled={!hydrated} onClick={confirm}>
          {t('confirm')}
        </Button>
      </FocusCard>
    </div>
  );
}
