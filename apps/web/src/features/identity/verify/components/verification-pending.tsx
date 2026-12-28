'use client';

import {
  Button,
  BUTTON_VARIANT,
  Callout,
  CALLOUT_INTENT,
  ExpiringCallout,
  TextField,
  TextLink,
  useDismissible,
} from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useState, useSyncExternalStore, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { watchRegistration } from '@/client/session/registration-watch';
import { API_OUTCOME } from '@/lib/api-outcome';
import { Link, useRouter } from '@/i18n/navigation';
import { resendVerificationAction } from '../actions/actions';
import {
  forgetPendingVerification,
  getPendingEmail,
  getResendCooldownRemaining,
  getServerPendingEmail,
  getServerResendCooldownRemaining,
  rememberPendingVerification,
  subscribePendingVerification,
  subscribeResendCooldown,
} from '../../shared/store/pending-verification-store';
import styles from '../../shared/styles/identity-screens.module.css';
import { ROUTES } from '@/lib/routes';
import { FocusCard } from '@/shared/focus-card';

/**
 * S-02 · the verification challenge, waiting side — entered from S-01 after registration (the
 * address rides session storage through `pending-verification-store`), or directly at
 * `/verify` with nothing (an expired link, a cleared session), where it degrades to the
 * resend form.
 *
 * States (§8.1 subset): waiting (address known) · resend form (address unknown) ·
 * sending (pending-async) · sent (uniform confirmation — the response is identical whether or
 * not the address is registered, OQ-55, and the wording here is invariant for the same
 * reason) · error — recoverable (unreachable, from the bundled catalogue).
 *
 * **It goes on by itself** (task 308; `architecture.md` §12.5.6's task-308 row): while an address is waited for, the page
 * asks whether it has been confirmed — here in another tab, or on the reader's phone — and once this browser is signed in
 * it says so and moves to the reader's next step. Where nothing in this browser can be signed in, the asking stops and
 * the page is what it always was. Kept in an effect because the thing it follows is outside React: a tab's visibility
 * and a clock.
 *
 * The resend cooldown is client-side pacing only (constants.ts records the assumption); the
 * countdown subscription notifies once a second, which is exactly as often as the state it
 * reflects changes (UX-116).
 */
/**
 * What the last resend did — **one value, because the two cannot both be true.**
 *
 * They were `sentConfirmed` and `unreachable`, two booleans set in the same handler, which made
 * "sent AND unreachable" representable and left the clearing of one to be remembered when the
 * other was set (root `CLAUDE.md`, "Values that change together"). Three states, one of which is
 * "nothing has been tried yet" — which is what `null` says and a false boolean does not.
 *
 * **Held as an object per send, not as the bare word** (28 Sep 2026): the message leaves after a while, or when closed
 * (`design_spec.md` §8.1), and `useDismissible` knows the one that left by its identity. Two sends answered alike are
 * the same string, so the second's message would have stayed hidden; they are two objects.
 */
const RESEND_OUTCOME = { SENT: 'sent', UNREACHABLE: 'unreachable' } as const;

type ResendOutcome = (typeof RESEND_OUTCOME)[keyof typeof RESEND_OUTCOME];

export function VerificationPending() {
  const t = useTranslations('identity.verify');
  const tCommon = useTranslations('identity');
  const tForms = useTranslations('forms');
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [signedIn, setSignedIn] = useState(false);

  const email = useSyncExternalStore(
    subscribePendingVerification,
    getPendingEmail,
    getServerPendingEmail,
  );
  const remaining = useSyncExternalStore(
    subscribeResendCooldown,
    getResendCooldownRemaining,
    getServerResendCooldownRemaining,
  );

  useEffect(() => {
    if (email === null) return undefined;
    return watchRegistration({
      email,
      onSignedIn: ({ href, locale }) => {
        setSignedIn(true);
        forgetPendingVerification();
        router.replace(href, { locale });
      },
    });
  }, [email, router]);

  const [outcome, setOutcome] = useState<{ readonly kind: ResendOutcome } | null>(null);
  const [shown, dismiss] = useDismissible(outcome);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ email: string }>({ mode: 'onTouched' });

  const send = (address: string) => {
    setOutcome(null);
    startTransition(async () => {
      const result = await answerOrUnreachable(resendVerificationAction({ email: address }));
      if (result.status === API_OUTCOME.Unreachable) {
        setOutcome({ kind: RESEND_OUTCOME.UNREACHABLE });
        return;
      }
      // Problems and the 202 read the same to the user: the screen may not reveal more than
      // the uniform response does (OQ-55). A malformed address is the one 400 this route
      // emits, and the form's own validation already covers it.
      rememberPendingVerification(address);
      setOutcome({ kind: RESEND_OUTCOME.SENT });
    });
  };

  const submitNewAddress = handleSubmit(({ email: address }) => send(address));

  if (signedIn) {
    return (
      <Callout intent={CALLOUT_INTENT.SUCCESS} title={t('successTitle')} action={null}>
        {t('continuing')}
      </Callout>
    );
  }

  return (
    <div className={styles.stack}>
      {shown?.kind === RESEND_OUTCOME.UNREACHABLE ? (
        <ExpiringCallout
          intent={CALLOUT_INTENT.ERROR}
          title={tCommon('unreachable.title')}
          action={tCommon('unreachable.action')}
          dismissLabel={tForms('closeMessage')}
          onDismiss={dismiss}
        >
          {tCommon('unreachable.body')}
        </ExpiringCallout>
      ) : null}

      {shown?.kind === RESEND_OUTCOME.SENT ? (
        <ExpiringCallout
          intent={CALLOUT_INTENT.INFO}
          title={t('sentTitle')}
          action={t('sentAction')}
          dismissLabel={tForms('closeMessage')}
          onDismiss={dismiss}
        >
          {t('sentBody')}
        </ExpiringCallout>
      ) : null}

      {email ? (
        <FocusCard>
          <p className={styles.bodyText}>{t('sentIntro')}</p>
          <p className={styles.address}>{email}</p>
          <p className={styles.bodyText}>{t('instructions')}</p>
          <Button
            variant={BUTTON_VARIANT.SECONDARY}
            busy={pending}
            disabled={remaining > 0}
            onClick={() => send(email)}
          >
            {t('resend')}
          </Button>
          {remaining > 0 ? (
            <p className={styles.cooldown}>{t('cooldown', { seconds: remaining })}</p>
          ) : null}
          <p className={styles.divided}>
            {t('wrongAddress')}{' '}
            <TextLink asChild>
              <Link href={ROUTES.REGISTER}>{t('changeIt')}</Link>
            </TextLink>
          </p>
        </FocusCard>
      ) : (
        <form method="post" onSubmit={(event) => void submitNewAddress(event)} noValidate>
          <FocusCard>
            <p className={styles.bodyText}>{t('enterEmailIntro')}</p>
            <TextField
              id="verify-email"
              label={t('emailLabel')}
              type="email"
              autoComplete="email"
              inputMode="email"
              error={errors.email?.message}
              {...register('email', {
                required: t('emailMissing'),
                pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: t('emailInvalid') },
              })}
            />
            <Button type="submit" busy={pending} disabled={remaining > 0}>
              {t('send')}
            </Button>
            {remaining > 0 ? (
              <p className={styles.cooldown}>{t('cooldown', { seconds: remaining })}</p>
            ) : null}
          </FocusCard>
        </form>
      )}
    </div>
  );
}
